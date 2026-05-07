
-- 1. TRIGGER: Force server-generated tokens on agendamentos INSERT (strip client-supplied tokens)
CREATE OR REPLACE FUNCTION public.enforce_server_tokens()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  -- Always regenerate tokens server-side regardless of what was supplied
  NEW.token_cancelamento := gen_random_uuid();
  NEW.token_avaliacao := gen_random_uuid();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_enforce_server_tokens
BEFORE INSERT ON public.agendamentos
FOR EACH ROW
EXECUTE FUNCTION public.enforce_server_tokens();

-- 2. FIX sync_loja_publica: exclude sensitive fields from prestador_info, keep agendamentos as empty array
CREATE OR REPLACE FUNCTION public.sync_loja_publica(p_prestador_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  v_profile jsonb;
  v_servicos jsonb;
  v_profissionais jsonb;
  v_horarios text;
  v_bloqueios jsonb;
BEGIN
  -- Only select public-safe fields from profiles (exclude bloqueado, motivo_bloqueio, etc.)
  SELECT jsonb_build_object(
    'id', p.id,
    'nome_negocio', p.nome_negocio,
    'descricao_negocio', p.descricao_negocio,
    'logo_url', p.logo_url,
    'banner_url', p.banner_url,
    'email', p.email,
    'telefone', p.telefone,
    'endereco', p.endereco,
    'whatsapp', p.whatsapp,
    'instagram', p.instagram,
    'facebook', p.facebook,
    'cor_primaria', p.cor_primaria,
    'cor_secundaria', p.cor_secundaria,
    'cor_fundo', p.cor_fundo,
    'politica_cancelamento', p.politica_cancelamento,
    'politica_privacidade', p.politica_privacidade,
    'termos_uso', p.termos_uso,
    'full_name', p.full_name
  ) INTO v_profile FROM profiles p WHERE p.id = p_prestador_id;

  IF v_profile IS NULL THEN RETURN; END IF;

  -- Check if account is blocked - if so, mark store inactive
  IF EXISTS (SELECT 1 FROM profiles WHERE id = p_prestador_id AND bloqueado = true) THEN
    UPDATE loja_publica SET ativa = false, updated_at = now() WHERE prestador_id = p_prestador_id;
    RETURN;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(s.*)), '[]'::jsonb) INTO v_servicos
  FROM servicos s WHERE s.prestador_id = p_prestador_id AND s.ativo = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(pr.*)), '[]'::jsonb) INTO v_profissionais
  FROM profissionais pr WHERE pr.owner_id = p_prestador_id AND pr.ativo = true;

  SELECT COALESCE(json_agg(to_json(ch.*))::text, '[]') INTO v_horarios
  FROM configuracao_horario ch WHERE ch.prestador_id = p_prestador_id;

  -- Only include date range and profissional_id for bloqueios (no motivo)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', bh.id,
    'prestador_id', bh.prestador_id,
    'profissional_id', bh.profissional_id,
    'data_inicio', bh.data_inicio,
    'data_fim', bh.data_fim,
    'tipo', bh.tipo,
    'ativo', bh.ativo
  )), '[]'::jsonb) INTO v_bloqueios
  FROM bloqueio_horario bh WHERE bh.prestador_id = p_prestador_id AND bh.ativo = true;

  INSERT INTO loja_publica (prestador_id, prestador_info, servicos, profissionais, configuracoes_horario_json, bloqueios_horario, agendamentos, ativa, updated_at)
  VALUES (p_prestador_id, v_profile, v_servicos, v_profissionais, v_horarios, v_bloqueios, '[]'::jsonb, true, now())
  ON CONFLICT (prestador_id) DO UPDATE SET
    prestador_info = EXCLUDED.prestador_info,
    servicos = EXCLUDED.servicos,
    profissionais = EXCLUDED.profissionais,
    configuracoes_horario_json = EXCLUDED.configuracoes_horario_json,
    bloqueios_horario = EXCLUDED.bloqueios_horario,
    agendamentos = '[]'::jsonb,
    ativa = EXCLUDED.ativa,
    updated_at = now();
END;
$$;

-- 3. RESTRICT bloqueio_horario public read: only expose scheduling-relevant columns via RPC
-- Drop the overly permissive public SELECT policy
DROP POLICY IF EXISTS "Public can read bloqueios for booking" ON public.bloqueio_horario;

-- Create a secure RPC that only returns what's needed for booking availability
CREATE OR REPLACE FUNCTION public.get_public_bloqueios(p_prestador_id uuid)
RETURNS TABLE(id uuid, prestador_id uuid, profissional_id uuid, data_inicio timestamptz, data_fim timestamptz, tipo tipo_bloqueio, ativo boolean)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT bh.id, bh.prestador_id, bh.profissional_id, bh.data_inicio, bh.data_fim, bh.tipo, bh.ativo
  FROM public.bloqueio_horario bh
  WHERE bh.prestador_id = p_prestador_id AND bh.ativo = true;
$$;

-- 4. REVOKE anon from increment_cupom_uso to prevent unauthenticated abuse
REVOKE EXECUTE ON FUNCTION public.increment_cupom_uso(uuid) FROM anon;

-- 5. ADD explicit restrictive policies on user_roles for non-admin writes
-- Non-admin users must not be able to insert or update roles
CREATE POLICY "Non-admins cannot insert roles"
ON public.user_roles
AS RESTRICTIVE
FOR INSERT
TO authenticated
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Non-admins cannot update roles"
ON public.user_roles
AS RESTRICTIVE
FOR UPDATE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Non-admins cannot delete roles"
ON public.user_roles
AS RESTRICTIVE
FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- 6. Make whatsapp-media bucket private
UPDATE storage.buckets SET public = false WHERE id = 'whatsapp-media';

-- Drop existing overly permissive SELECT policy on whatsapp-media objects
DROP POLICY IF EXISTS "WhatsApp media is publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read whatsapp media" ON storage.objects;
DROP POLICY IF EXISTS "Public can read whatsapp media" ON storage.objects;

-- Add owner-scoped policies: files stored under user_id/ folder
CREATE POLICY "Users can read own whatsapp media"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'whatsapp-media'
  AND auth.uid()::text = (storage.foldername(name))[1]
);
