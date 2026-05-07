
-- Client notes table
CREATE TABLE public.client_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  client_phone text NOT NULL,
  note text,
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id, client_phone)
);

ALTER TABLE public.client_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own client notes"
  ON public.client_notes FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_client_notes_updated_at
  BEFORE UPDATE ON public.client_notes
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- RPC: get_client_summary
CREATE OR REPLACE FUNCTION public.get_client_summary(p_prestador_id uuid)
RETURNS TABLE (
  cliente_nome text,
  cliente_telefone text,
  cliente_email text,
  total_agendamentos bigint,
  total_gasto numeric,
  ticket_medio numeric,
  primeiro_agendamento timestamptz,
  ultimo_agendamento timestamptz,
  dias_desde_ultimo integer,
  nota_media numeric,
  total_cancelamentos bigint,
  status_cliente text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH agg AS (
    SELECT
      a.cliente_telefone,
      -- pick the most recent non-null name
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
    SELECT
      av.cliente_nome,
      ROUND(AVG(av.nota), 1) AS nota_media
    FROM avaliacoes av
    WHERE av.prestador_id = p_prestador_id
    GROUP BY av.cliente_nome
  )
  SELECT
    agg.cliente_nome,
    agg.cliente_telefone,
    agg.cliente_email,
    agg.total_agendamentos,
    agg.total_gasto,
    agg.ticket_medio,
    agg.primeiro_agendamento,
    agg.ultimo_agendamento,
    agg.dias_desde_ultimo,
    COALESCE(ar.nota_media, 0) AS nota_media,
    agg.total_cancelamentos,
    CASE
      WHEN agg.dias_desde_ultimo <= 30 THEN 'ativo'
      WHEN agg.dias_desde_ultimo <= 90 THEN 'em_risco'
      ELSE 'inativo'
    END AS status_cliente
  FROM agg
  LEFT JOIN avg_rating ar ON ar.cliente_nome = agg.cliente_nome
  ORDER BY agg.ultimo_agendamento DESC;
$$;
