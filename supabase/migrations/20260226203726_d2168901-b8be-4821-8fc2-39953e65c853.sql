
-- Create notification target enum
CREATE TYPE public.notification_target AS ENUM ('all', 'prestadores');

-- 1. Admin Logs table
CREATE TABLE public.admin_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  action text NOT NULL,
  target_type text,
  target_id uuid,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can read all logs"
ON public.admin_logs FOR SELECT
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert logs"
ON public.admin_logs FOR INSERT
TO authenticated
WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE INDEX idx_admin_logs_created_at ON public.admin_logs (created_at DESC);
CREATE INDEX idx_admin_logs_admin_id ON public.admin_logs (admin_id);
CREATE INDEX idx_admin_logs_target ON public.admin_logs (target_type, target_id);

-- 2. Platform Notifications table
CREATE TABLE public.platform_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  target notification_target NOT NULL DEFAULT 'all',
  read_by uuid[] DEFAULT '{}',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage notifications"
ON public.platform_notifications FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated users can read notifications"
ON public.platform_notifications FOR SELECT
TO authenticated
USING (true);

CREATE INDEX idx_platform_notifications_created ON public.platform_notifications (created_at DESC);

-- 3. Platform Settings table
CREATE TABLE public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_by uuid
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read settings"
ON public.platform_settings FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admins can manage settings"
ON public.platform_settings FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));

-- Insert default settings
INSERT INTO public.platform_settings (key, value) VALUES
  ('taxa_plataforma', '{"valor": 0}'::jsonb),
  ('limite_agendamentos', '{"valor": 100}'::jsonb),
  ('manutencao_ativa', '{"valor": false}'::jsonb),
  ('termos_de_uso', '{"valor": ""}'::jsonb);
