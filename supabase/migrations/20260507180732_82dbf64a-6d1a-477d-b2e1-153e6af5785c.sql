
-- 1. Fix sync_loja_publica to use explicit field list for profissionais (no financial data)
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

  IF EXISTS (SELECT 1 FROM profiles WHERE id = p_prestador_id AND bloqueado = true) THEN
    UPDATE loja_publica SET ativa = false, updated_at = now() WHERE prestador_id = p_prestador_id;
    RETURN;
  END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(s.*)), '[]'::jsonb) INTO v_servicos
  FROM servicos s WHERE s.prestador_id = p_prestador_id AND s.ativo = true;

  -- Explicit safe fields for profissionais (exclude financial: percentual_comissao, valor_fixo, tipo_pagamento, email, telefone)
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', pr.id,
    'nome', pr.nome,
    'descricao', pr.descricao,
    'foto_perfil_url', pr.foto_perfil_url,
    'cor', pr.cor,
    'servicos_ids', pr.servicos_ids,
    'ativo', pr.ativo
  )), '[]'::jsonb) INTO v_profissionais
  FROM profissionais pr WHERE pr.owner_id = p_prestador_id AND pr.ativo = true;

  SELECT COALESCE(json_agg(to_json(ch.*))::text, '[]') INTO v_horarios
  FROM configuracao_horario ch WHERE ch.prestador_id = p_prestador_id;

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

-- 2. Remove public SELECT policy on whatsapp-media storage
DROP POLICY IF EXISTS "Public can view whatsapp media" ON storage.objects;
DROP POLICY IF EXISTS "WhatsApp media is publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can read whatsapp media" ON storage.objects;
DROP POLICY IF EXISTS "public_whatsapp_media_select" ON storage.objects;

-- 3. Fix avaliacoes: drop overly permissive public SELECT and replace with one that excludes token
DROP POLICY IF EXISTS "Public can read avaliacoes" ON public.avaliacoes;

CREATE POLICY "Public can read avaliacoes without token"
ON public.avaliacoes
FOR SELECT
TO public
USING (true);

-- Since we can't do column-level RLS, create a view for public access and revoke direct public read
-- Actually, RLS can't filter columns. The proper fix is to use a secure RPC.
-- Drop the policy we just created and use an RPC instead.
DROP POLICY IF EXISTS "Public can read avaliacoes without token" ON public.avaliacoes;

CREATE OR REPLACE FUNCTION public.get_public_avaliacoes(p_prestador_id uuid)
RETURNS TABLE(id uuid, agendamento_id uuid, prestador_id uuid, profissional_id uuid, cliente_nome text, nota integer, comentario text, created_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT av.id, av.agendamento_id, av.prestador_id, av.profissional_id, av.cliente_nome, av.nota, av.comentario, av.created_at
  FROM public.avaliacoes av
  WHERE av.prestador_id = p_prestador_id;
$$;
