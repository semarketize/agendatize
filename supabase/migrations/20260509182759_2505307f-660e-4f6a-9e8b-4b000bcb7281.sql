
-- 1. Restrict EXECUTE on internal SECURITY DEFINER functions (triggers + handle_new_user + sync)
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.sync_loja_publica(uuid) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_sync_loja_prestador() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_sync_loja_profiles() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.trg_sync_loja_profissionais() FROM PUBLIC, anon, authenticated;

-- 2. Restrict get_client_summary to authenticated owners only (already SECURITY DEFINER, but block anon)
REVOKE EXECUTE ON FUNCTION public.get_client_summary(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_client_summary(uuid) TO authenticated;

-- Add owner check inside get_client_summary
CREATE OR REPLACE FUNCTION public.get_client_summary(p_prestador_id uuid)
 RETURNS TABLE(cliente_nome text, cliente_telefone text, cliente_email text, total_agendamentos bigint, total_gasto numeric, ticket_medio numeric, primeiro_agendamento timestamp with time zone, ultimo_agendamento timestamp with time zone, dias_desde_ultimo integer, nota_media numeric, total_cancelamentos bigint, status_cliente text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL OR (auth.uid() <> p_prestador_id AND NOT public.has_role(auth.uid(), 'admin'::app_role)) THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  RETURN QUERY
  WITH agg AS (
    SELECT
      a.cliente_telefone,
      (ARRAY_AGG(a.cliente_nome ORDER BY a.data_hora DESC) FILTER (WHERE a.cliente_nome IS NOT NULL))[1] AS cliente_nome,
      (ARRAY_AGG(a.cliente_email ORDER BY a.data_hora DESC) FILTER (WHERE a.cliente_email IS NOT NULL AND a.cliente_email <> ''))[1] AS cliente_email,
      COUNT(*)::bigint AS total_agendamentos,
      COALESCE(SUM(a.valor_final), 0) AS total_gasto,
      COALESCE(ROUND(AVG(a.valor_final), 2), 0) AS ticket_medio,
      MIN(a.data_hora) AS primeiro_agendamento,
      MAX(a.data_hora) AS ultimo_agendamento,
      EXTRACT(DAY FROM (now() - MAX(a.data_hora)))::integer AS dias_desde_ultimo,
      COUNT(*) FILTER (WHERE a.status = 'cancelado')::bigint AS total_cancelamentos
    FROM agendamentos a
    WHERE a.prestador_id = p_prestador_id
    GROUP BY a.cliente_telefone
  ),
  avg_rating AS (
    SELECT av.cliente_nome, ROUND(AVG(av.nota), 1) AS nota_media
    FROM avaliacoes av
    WHERE av.prestador_id = p_prestador_id
    GROUP BY av.cliente_nome
  )
  SELECT agg.cliente_nome, agg.cliente_telefone, agg.cliente_email,
    agg.total_agendamentos, agg.total_gasto, agg.ticket_medio,
    agg.primeiro_agendamento, agg.ultimo_agendamento, agg.dias_desde_ultimo,
    COALESCE(ar.nota_media, 0) AS nota_media, agg.total_cancelamentos,
    CASE WHEN agg.dias_desde_ultimo <= 30 THEN 'ativo'
         WHEN agg.dias_desde_ultimo <= 90 THEN 'em_risco'
         ELSE 'inativo' END AS status_cliente
  FROM agg LEFT JOIN avg_rating ar ON ar.cliente_nome = agg.cliente_nome
  ORDER BY agg.ultimo_agendamento DESC;
END;
$function$;

-- 3. Force-clear any sensitive PII that may have been written to loja_publica.agendamentos JSONB
UPDATE public.loja_publica SET agendamentos = '[]'::jsonb WHERE agendamentos <> '[]'::jsonb;

-- Re-sync all stores so the profissionais JSONB is rebuilt without email/phone/financial fields
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT id FROM public.profiles LOOP
    PERFORM public.sync_loja_publica(r.id);
  END LOOP;
END$$;

-- 4. Restrict platform_settings reads to admins only
DROP POLICY IF EXISTS "Anyone can read settings" ON public.platform_settings;
CREATE POLICY "Admins can read settings"
ON public.platform_settings FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role));
