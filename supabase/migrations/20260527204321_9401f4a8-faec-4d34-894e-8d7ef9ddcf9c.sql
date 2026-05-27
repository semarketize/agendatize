-- Abuse protection primitives for public booking flows
CREATE TABLE public.abuse_rate_limit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  identifier_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

GRANT ALL ON public.abuse_rate_limit_events TO service_role;

ALTER TABLE public.abuse_rate_limit_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_abuse_rate_limit_events_lookup
  ON public.abuse_rate_limit_events (scope, identifier_hash, created_at DESC);

CREATE OR REPLACE FUNCTION public.enforce_abuse_rate_limit(
  p_scope text,
  p_identifier text,
  p_max_attempts integer,
  p_window interval,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_identifier text;
  v_identifier_hash text;
  v_attempts integer;
BEGIN
  IF p_scope IS NULL OR btrim(p_scope) = '' THEN
    RAISE EXCEPTION 'rate_limit_exceeded';
  END IF;

  v_identifier := NULLIF(btrim(COALESCE(p_identifier, '')), '');
  IF v_identifier IS NULL THEN
    RAISE EXCEPTION 'rate_limit_exceeded';
  END IF;

  IF p_max_attempts IS NULL OR p_max_attempts < 1 OR p_window IS NULL OR p_window <= interval '0 seconds' THEN
    RAISE EXCEPTION 'rate_limit_exceeded';
  END IF;

  v_identifier_hash := encode(digest(p_scope || ':' || v_identifier, 'sha256'), 'hex');

  PERFORM pg_advisory_xact_lock(hashtextextended(p_scope || ':' || v_identifier_hash, 0));

  DELETE FROM public.abuse_rate_limit_events
  WHERE created_at < now() - interval '7 days';

  SELECT count(*) INTO v_attempts
  FROM public.abuse_rate_limit_events
  WHERE scope = p_scope
    AND identifier_hash = v_identifier_hash
    AND created_at > now() - p_window;

  IF v_attempts >= p_max_attempts THEN
    RAISE EXCEPTION 'rate_limit_exceeded';
  END IF;

  INSERT INTO public.abuse_rate_limit_events (scope, identifier_hash, metadata)
  VALUES (p_scope, v_identifier_hash, COALESCE(p_metadata, '{}'::jsonb));
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_abuse_rate_limit(text, text, integer, interval, jsonb) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.create_public_agendamento(
  p_prestador_id uuid,
  p_servico_id uuid,
  p_profissional_id uuid,
  p_data_hora timestamptz,
  p_cliente_nome text,
  p_cliente_telefone text,
  p_cliente_email text DEFAULT NULL,
  p_observacoes text DEFAULT NULL,
  p_cupom_codigo text DEFAULT NULL,
  p_aceite_termos boolean DEFAULT false
)
RETURNS TABLE(id uuid, token_cancelamento uuid, token_avaliacao uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_servico record;
  v_cupom record;
  v_prestador_blocked boolean;
  v_data_fim timestamptz;
  v_valor_original numeric;
  v_valor_desconto numeric := 0;
  v_valor_final numeric;
  v_cupom_codigo text;
  v_dup_count int;
  v_id uuid;
  v_tok_c uuid;
  v_tok_a uuid;
  v_nome text;
  v_tel text;
  v_tel_digits text;
  v_email text;
  v_obs text;
BEGIN
  IF p_prestador_id IS NULL OR p_servico_id IS NULL OR p_data_hora IS NULL THEN
    RAISE EXCEPTION 'Missing required fields';
  END IF;
  IF p_aceite_termos IS NOT TRUE THEN
    RAISE EXCEPTION 'Terms acceptance required';
  END IF;

  v_nome  := NULLIF(btrim(COALESCE(p_cliente_nome, '')), '');
  v_tel   := NULLIF(btrim(COALESCE(p_cliente_telefone, '')), '');
  v_tel_digits := regexp_replace(COALESCE(v_tel, ''), '\D', '', 'g');
  v_email := NULLIF(btrim(COALESCE(p_cliente_email, '')), '');
  v_obs   := NULLIF(btrim(COALESCE(p_observacoes, '')), '');
  IF v_nome IS NULL OR length(v_nome) > 120 THEN RAISE EXCEPTION 'Invalid name'; END IF;
  IF v_tel IS NULL OR length(v_tel) > 30 OR length(v_tel_digits) NOT BETWEEN 10 AND 13 THEN RAISE EXCEPTION 'Invalid phone'; END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 160 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;
  IF v_obs IS NOT NULL AND length(v_obs) > 1000 THEN RAISE EXCEPTION 'Observations too long'; END IF;

  PERFORM public.enforce_abuse_rate_limit(
    'booking_phone_5min',
    p_prestador_id::text || ':' || right(v_tel_digits, 11),
    3,
    interval '5 minutes',
    jsonb_build_object('prestador_id', p_prestador_id)
  );
  PERFORM public.enforce_abuse_rate_limit(
    'booking_phone_day',
    p_prestador_id::text || ':' || right(v_tel_digits, 11),
    12,
    interval '24 hours',
    jsonb_build_object('prestador_id', p_prestador_id)
  );
  PERFORM public.enforce_abuse_rate_limit(
    'booking_store_1min',
    p_prestador_id::text,
    30,
    interval '1 minute',
    jsonb_build_object('prestador_id', p_prestador_id)
  );

  IF p_data_hora < (now() - interval '5 minutes') THEN
    RAISE EXCEPTION 'Cannot book in the past';
  END IF;
  IF p_data_hora > (now() + interval '365 days') THEN
    RAISE EXCEPTION 'Date too far in future';
  END IF;

  SELECT bloqueado INTO v_prestador_blocked FROM profiles WHERE id = p_prestador_id;
  IF v_prestador_blocked IS NULL THEN RAISE EXCEPTION 'Provider not found'; END IF;
  IF v_prestador_blocked THEN RAISE EXCEPTION 'Provider unavailable'; END IF;

  SELECT s.id, s.preco, s.duracao, s.ativo
    INTO v_servico
  FROM servicos s
  WHERE s.id = p_servico_id AND s.prestador_id = p_prestador_id;
  IF NOT FOUND OR NOT v_servico.ativo THEN
    RAISE EXCEPTION 'Service unavailable';
  END IF;

  IF p_profissional_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM profissionais pr
      WHERE pr.id = p_profissional_id AND pr.owner_id = p_prestador_id AND pr.ativo = true
    ) THEN
      RAISE EXCEPTION 'Professional unavailable';
    END IF;
  END IF;

  v_valor_original := COALESCE(v_servico.preco, 0);
  v_data_fim := p_data_hora + (COALESCE(v_servico.duracao, 30) || ' minutes')::interval;

  IF EXISTS (
    SELECT 1 FROM bloqueio_horario bh
    WHERE bh.prestador_id = p_prestador_id
      AND bh.ativo = true
      AND (bh.profissional_id IS NULL OR bh.profissional_id = p_profissional_id)
      AND tstzrange(bh.data_inicio, bh.data_fim, '[)') && tstzrange(p_data_hora, v_data_fim, '[)')
  ) THEN
    RAISE EXCEPTION 'Time slot blocked';
  END IF;

  IF p_profissional_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM agendamentos a
    WHERE a.prestador_id = p_prestador_id
      AND a.profissional_id = p_profissional_id
      AND a.status IS DISTINCT FROM 'cancelado'::status_agendamento
      AND tstzrange(a.data_hora, a.data_fim, '[)') && tstzrange(p_data_hora, v_data_fim, '[)')
  ) THEN
    RAISE EXCEPTION 'Time slot already booked';
  END IF;

  SELECT count(*) INTO v_dup_count
  FROM agendamentos a
  WHERE a.prestador_id = p_prestador_id
    AND regexp_replace(a.cliente_telefone, '\D', '', 'g') = v_tel_digits
    AND a.created_at > now() - interval '5 minutes';
  IF v_dup_count >= 3 THEN
    RAISE EXCEPTION 'Too many recent bookings';
  END IF;

  v_cupom_codigo := NULL;
  IF p_cupom_codigo IS NOT NULL AND btrim(p_cupom_codigo) <> '' THEN
    SELECT c.* INTO v_cupom
    FROM cupons c
    WHERE c.prestador_id = p_prestador_id
      AND c.codigo = upper(btrim(p_cupom_codigo))
      AND c.ativo = true
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid coupon';
    END IF;
    IF v_cupom.data_validade IS NOT NULL AND v_cupom.data_validade < now() THEN
      RAISE EXCEPTION 'Coupon expired';
    END IF;
    IF v_cupom.usos_maximos IS NOT NULL AND v_cupom.usos_maximos > 0
       AND COALESCE(v_cupom.usos_atuais, 0) >= v_cupom.usos_maximos THEN
      RAISE EXCEPTION 'Coupon exhausted';
    END IF;
    IF v_cupom.tipo_desconto = 'percentual'::tipo_desconto THEN
      v_valor_desconto := round(v_valor_original * (v_cupom.valor_desconto / 100.0), 2);
    ELSE
      v_valor_desconto := v_cupom.valor_desconto;
    END IF;
    IF v_valor_desconto < 0 THEN v_valor_desconto := 0; END IF;
    IF v_valor_desconto > v_valor_original THEN v_valor_desconto := v_valor_original; END IF;
    v_cupom_codigo := v_cupom.codigo;
    UPDATE cupons SET usos_atuais = COALESCE(usos_atuais, 0) + 1 WHERE id = v_cupom.id;
  END IF;

  v_valor_final := GREATEST(0, v_valor_original - v_valor_desconto);

  INSERT INTO agendamentos (
    prestador_id, servico_id, profissional_id,
    data_hora, data_fim,
    cliente_nome, cliente_telefone, cliente_email,
    observacoes, valor_final, valor_desconto, cupom_aplicado,
    aceite_termos, status
  ) VALUES (
    p_prestador_id, p_servico_id, p_profissional_id,
    p_data_hora, v_data_fim,
    v_nome, v_tel, v_email,
    v_obs, v_valor_final, v_valor_desconto, v_cupom_codigo,
    true, 'agendado'::status_agendamento
  )
  RETURNING agendamentos.id, agendamentos.token_cancelamento, agendamentos.token_avaliacao
  INTO v_id, v_tok_c, v_tok_a;

  RETURN QUERY SELECT v_id, v_tok_c, v_tok_a;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_public_agendamento(uuid, uuid, uuid, timestamptz, text, text, text, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_public_agendamento(uuid, uuid, uuid, timestamptz, text, text, text, text, text, boolean) TO anon, authenticated;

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
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.enforce_abuse_rate_limit('cancel_lookup_token_10min', p_token::text, 20, interval '10 minutes');

  RETURN QUERY
  SELECT a.id, a.prestador_id, a.servico_id, a.profissional_id,
         a.data_hora, a.data_fim, a.status,
         a.cliente_nome, a.cliente_telefone, a.cliente_email,
         a.valor_final, a.observacoes
  FROM public.agendamentos a
  WHERE a.token_cancelamento = p_token
  LIMIT 1;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'rate_limit_exceeded';
END;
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
  PERFORM public.enforce_abuse_rate_limit('cancel_submit_token_10min', p_token::text, 5, interval '10 minutes');

  UPDATE public.agendamentos
  SET status = 'cancelado'::public.status_agendamento,
      updated_at = now()
  WHERE token_cancelamento = p_token
    AND status IS DISTINCT FROM 'cancelado'::public.status_agendamento;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'rate_limit_exceeded';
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
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.enforce_abuse_rate_limit('eval_lookup_token_10min', p_token::text, 20, interval '10 minutes');

  RETURN QUERY
  SELECT a.id, a.prestador_id, a.servico_id, a.profissional_id, a.data_hora, a.status
  FROM public.agendamentos a
  WHERE a.token_avaliacao = p_token
  LIMIT 1;
EXCEPTION WHEN OTHERS THEN
  RAISE EXCEPTION 'rate_limit_exceeded';
END;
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
  v_comentario text;
BEGIN
  PERFORM public.enforce_abuse_rate_limit('eval_submit_token_10min', p_token::text, 5, interval '10 minutes');

  IF p_nota < 1 OR p_nota > 5 THEN
    RAISE EXCEPTION 'nota must be between 1 and 5';
  END IF;

  v_comentario := NULLIF(trim(COALESCE(p_comentario, '')), '');
  IF v_comentario IS NOT NULL AND length(v_comentario) > 1000 THEN
    RAISE EXCEPTION 'comment too long';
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
    v_comentario,
    p_token
  );

  UPDATE public.agendamentos
  SET token_avaliacao = NULL,
      updated_at = now()
  WHERE id = v_ag.id;

  RETURN true;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'Review already submitted for this appointment';
  WHEN OTHERS THEN
    RAISE;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_agendamento_by_cancel_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_by_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_agendamento_by_eval_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_review(uuid, integer, text) TO anon, authenticated;