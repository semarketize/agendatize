DROP POLICY IF EXISTS "Public can read agendamentos for slot check" ON public.agendamentos;
DROP POLICY IF EXISTS "Public can cancel via token" ON public.agendamentos;
DROP POLICY IF EXISTS "Public can insert avaliacoes" ON public.avaliacoes;

CREATE OR REPLACE FUNCTION public.get_slots_for_date(
  p_prestador_id uuid,
  p_date_start timestamptz,
  p_date_end timestamptz
)
RETURNS TABLE (
  data_hora timestamptz,
  data_fim timestamptz,
  profissional_id uuid,
  status public.status_agendamento
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.data_hora, a.data_fim, a.profissional_id, a.status
  FROM public.agendamentos a
  WHERE a.prestador_id = p_prestador_id
    AND a.data_hora >= p_date_start
    AND a.data_hora <= p_date_end
    AND a.status IS DISTINCT FROM 'cancelado'::public.status_agendamento
$$;

CREATE OR REPLACE FUNCTION public.get_agendamento_by_cancel_token(p_token uuid)
RETURNS TABLE (
  id uuid,
  prestador_id uuid,
  servico_id uuid,
  profissional_id uuid,
  data_hora timestamptz,
  data_fim timestamptz,
  status public.status_agendamento,
  cliente_nome text,
  cliente_telefone text,
  cliente_email text,
  valor_final numeric,
  observacoes text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.prestador_id, a.servico_id, a.profissional_id,
         a.data_hora, a.data_fim, a.status,
         a.cliente_nome, a.cliente_telefone, a.cliente_email,
         a.valor_final, a.observacoes
  FROM public.agendamentos a
  WHERE a.token_cancelamento = p_token
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.cancel_by_token(p_token uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_rows integer := 0;
BEGIN
  UPDATE public.agendamentos
  SET status = 'cancelado'::public.status_agendamento,
      updated_at = now()
  WHERE token_cancelamento = p_token
    AND status IS DISTINCT FROM 'cancelado'::public.status_agendamento;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_agendamento_by_eval_token(p_token uuid)
RETURNS TABLE (
  id uuid,
  prestador_id uuid,
  servico_id uuid,
  profissional_id uuid,
  data_hora timestamptz,
  status public.status_agendamento
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT a.id, a.prestador_id, a.servico_id, a.profissional_id, a.data_hora, a.status
  FROM public.agendamentos a
  WHERE a.token_avaliacao = p_token
  LIMIT 1
$$;

CREATE OR REPLACE FUNCTION public.submit_review(
  p_token uuid,
  p_nota integer,
  p_comentario text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ag record;
BEGIN
  IF p_nota < 1 OR p_nota > 5 THEN
    RAISE EXCEPTION 'nota must be between 1 and 5';
  END IF;

  SELECT a.id, a.prestador_id, a.profissional_id, a.cliente_nome
  INTO v_ag
  FROM public.agendamentos a
  WHERE a.token_avaliacao = p_token
  LIMIT 1;

  IF v_ag IS NULL THEN
    RAISE EXCEPTION 'Invalid or expired evaluation token';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.avaliacoes av
    WHERE av.agendamento_id = v_ag.id
  ) THEN
    RAISE EXCEPTION 'Review already submitted for this appointment';
  END IF;

  INSERT INTO public.avaliacoes (
    agendamento_id,
    prestador_id,
    profissional_id,
    cliente_nome,
    nota,
    comentario,
    token
  ) VALUES (
    v_ag.id,
    v_ag.prestador_id,
    v_ag.profissional_id,
    v_ag.cliente_nome,
    p_nota,
    NULLIF(trim(COALESCE(p_comentario, '')), ''),
    p_token
  );

  UPDATE public.agendamentos
  SET token_avaliacao = NULL,
      updated_at = now()
  WHERE id = v_ag.id;

  RETURN true;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_agendamentos_token_cancelamento_unique
  ON public.agendamentos (token_cancelamento)
  WHERE token_cancelamento IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_agendamentos_token_avaliacao_unique
  ON public.agendamentos (token_avaliacao)
  WHERE token_avaliacao IS NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'avaliacoes_agendamento_id_unique'
  ) THEN
    ALTER TABLE public.avaliacoes
      ADD CONSTRAINT avaliacoes_agendamento_id_unique UNIQUE (agendamento_id);
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.sync_loja_publica(p_prestador_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_profile jsonb;
  v_servicos jsonb;
  v_profissionais jsonb;
  v_horarios text;
  v_bloqueios jsonb;
  v_agendamentos jsonb := '[]'::jsonb;
BEGIN
  SELECT to_jsonb(p.*) INTO v_profile FROM profiles p WHERE p.id = p_prestador_id;
  IF v_profile IS NULL THEN RETURN; END IF;

  SELECT COALESCE(jsonb_agg(to_jsonb(s.*)), '[]'::jsonb) INTO v_servicos
  FROM servicos s WHERE s.prestador_id = p_prestador_id AND s.ativo = true;

  SELECT COALESCE(jsonb_agg(to_jsonb(pr.*)), '[]'::jsonb) INTO v_profissionais
  FROM profissionais pr WHERE pr.owner_id = p_prestador_id AND pr.ativo = true;

  SELECT COALESCE(json_agg(to_json(ch.*))::text, '[]') INTO v_horarios
  FROM configuracao_horario ch WHERE ch.prestador_id = p_prestador_id;

  SELECT COALESCE(jsonb_agg(to_jsonb(bh.*)), '[]'::jsonb) INTO v_bloqueios
  FROM bloqueio_horario bh WHERE bh.prestador_id = p_prestador_id AND bh.ativo = true;

  INSERT INTO loja_publica (prestador_id, prestador_info, servicos, profissionais, configuracoes_horario_json, bloqueios_horario, agendamentos, ativa, updated_at)
  VALUES (p_prestador_id, v_profile, v_servicos, v_profissionais, v_horarios, v_bloqueios, v_agendamentos, true, now())
  ON CONFLICT (prestador_id) DO UPDATE SET
    prestador_info = EXCLUDED.prestador_info,
    servicos = EXCLUDED.servicos,
    profissionais = EXCLUDED.profissionais,
    configuracoes_horario_json = EXCLUDED.configuracoes_horario_json,
    bloqueios_horario = EXCLUDED.bloqueios_horario,
    agendamentos = EXCLUDED.agendamentos,
    updated_at = now();
END;
$function$;

GRANT EXECUTE ON FUNCTION public.get_slots_for_date(uuid, timestamptz, timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_agendamento_by_cancel_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_by_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_agendamento_by_eval_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_review(uuid, integer, text) TO anon, authenticated;