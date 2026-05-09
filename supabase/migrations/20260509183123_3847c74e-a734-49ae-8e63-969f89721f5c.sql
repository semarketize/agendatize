
-- 1. Server-side public booking RPC: prices, duration, discount and cupom validated/computed in DB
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
  v_email text;
  v_obs text;
BEGIN
  -- Required fields
  IF p_prestador_id IS NULL OR p_servico_id IS NULL OR p_data_hora IS NULL THEN
    RAISE EXCEPTION 'Missing required fields';
  END IF;
  IF p_aceite_termos IS NOT TRUE THEN
    RAISE EXCEPTION 'Terms acceptance required';
  END IF;

  -- Sanitize and bound input lengths (DoS / payload abuse prevention)
  v_nome  := NULLIF(btrim(COALESCE(p_cliente_nome, '')), '');
  v_tel   := NULLIF(btrim(COALESCE(p_cliente_telefone, '')), '');
  v_email := NULLIF(btrim(COALESCE(p_cliente_email, '')), '');
  v_obs   := NULLIF(btrim(COALESCE(p_observacoes, '')), '');
  IF v_nome IS NULL OR length(v_nome) > 120 THEN RAISE EXCEPTION 'Invalid name'; END IF;
  IF v_tel  IS NULL OR length(v_tel) > 30 OR length(v_tel) < 10 THEN RAISE EXCEPTION 'Invalid phone'; END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 160 OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') THEN
    RAISE EXCEPTION 'Invalid email';
  END IF;
  IF v_obs IS NOT NULL AND length(v_obs) > 1000 THEN RAISE EXCEPTION 'Observations too long'; END IF;

  -- Reject past appointments (5min tolerance for clock skew)
  IF p_data_hora < (now() - interval '5 minutes') THEN
    RAISE EXCEPTION 'Cannot book in the past';
  END IF;
  -- Reject more than 1 year in the future
  IF p_data_hora > (now() + interval '365 days') THEN
    RAISE EXCEPTION 'Date too far in future';
  END IF;

  -- Provider must exist and not be blocked
  SELECT bloqueado INTO v_prestador_blocked FROM profiles WHERE id = p_prestador_id;
  IF v_prestador_blocked IS NULL THEN RAISE EXCEPTION 'Provider not found'; END IF;
  IF v_prestador_blocked THEN RAISE EXCEPTION 'Provider unavailable'; END IF;

  -- Service must belong to provider, be active, and we read the authoritative price + duration
  SELECT s.id, s.preco, s.duracao, s.ativo
    INTO v_servico
  FROM servicos s
  WHERE s.id = p_servico_id AND s.prestador_id = p_prestador_id;
  IF NOT FOUND OR NOT v_servico.ativo THEN
    RAISE EXCEPTION 'Service unavailable';
  END IF;

  -- Validate professional belongs to provider (if provided)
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

  -- Reject overlap with active block of the same professional/provider
  IF EXISTS (
    SELECT 1 FROM bloqueio_horario bh
    WHERE bh.prestador_id = p_prestador_id
      AND bh.ativo = true
      AND (bh.profissional_id IS NULL OR bh.profissional_id = p_profissional_id)
      AND tstzrange(bh.data_inicio, bh.data_fim, '[)') && tstzrange(p_data_hora, v_data_fim, '[)')
  ) THEN
    RAISE EXCEPTION 'Time slot blocked';
  END IF;

  -- Reject overlap with existing non-canceled appointment for same professional
  IF p_profissional_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM agendamentos a
    WHERE a.prestador_id = p_prestador_id
      AND a.profissional_id = p_profissional_id
      AND a.status IS DISTINCT FROM 'cancelado'::status_agendamento
      AND tstzrange(a.data_hora, a.data_fim, '[)') && tstzrange(p_data_hora, v_data_fim, '[)')
  ) THEN
    RAISE EXCEPTION 'Time slot already booked';
  END IF;

  -- Anti-spam: same phone+provider within last 60 seconds
  SELECT count(*) INTO v_dup_count
  FROM agendamentos a
  WHERE a.prestador_id = p_prestador_id
    AND a.cliente_telefone = v_tel
    AND a.created_at > now() - interval '60 seconds';
  IF v_dup_count >= 2 THEN
    RAISE EXCEPTION 'Too many recent bookings';
  END IF;

  -- Validate and apply cupom server-side (atomic increment under same transaction)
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

  -- Insert with all sensitive fields server-computed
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

-- 2. Drop the unsafe public INSERT policy. Public bookings now MUST go through the RPC above.
DROP POLICY IF EXISTS "Public can insert agendamentos" ON public.agendamentos;

-- 3. Deprecate the now-redundant client-callable increment_cupom_uso (the RPC handles it atomically)
REVOKE EXECUTE ON FUNCTION public.increment_cupom_uso(uuid) FROM PUBLIC, anon, authenticated;
