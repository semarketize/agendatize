CREATE POLICY "No direct client access to abuse events"
ON public.abuse_rate_limit_events
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);

GRANT EXECUTE ON FUNCTION public.enforce_abuse_rate_limit(text, text, integer, interval, jsonb) TO service_role;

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
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_agendamento_by_cancel_token(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_agendamento_by_eval_token(uuid) TO anon, authenticated;