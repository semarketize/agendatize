
-- Tabela de instâncias Z-API por tenant
CREATE TABLE public.zapi_instances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  instance_id text NOT NULL,
  instance_token text NOT NULL,
  instance_name text,
  connected boolean NOT NULL DEFAULT false,
  phone_connected text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(user_id)
);

ALTER TABLE public.zapi_instances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage all zapi instances"
  ON public.zapi_instances FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Users can read own zapi instance"
  ON public.zapi_instances FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE TRIGGER update_zapi_instances_updated_at
  BEFORE UPDATE ON public.zapi_instances
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Tabela de log de mensagens enviadas
CREATE TABLE public.zapi_message_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  agendamento_id uuid NOT NULL,
  tipo text NOT NULL,
  telefone_destino text NOT NULL,
  status text NOT NULL DEFAULT 'sent',
  error_details text,
  sent_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.zapi_message_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own message logs"
  ON public.zapi_message_log FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Service role can insert logs"
  ON public.zapi_message_log FOR INSERT TO service_role
  WITH CHECK (true);

CREATE INDEX idx_zapi_message_log_agendamento ON public.zapi_message_log(agendamento_id, tipo);
CREATE INDEX idx_zapi_message_log_user ON public.zapi_message_log(user_id);
