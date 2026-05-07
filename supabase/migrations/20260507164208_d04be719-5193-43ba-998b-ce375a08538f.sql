
-- Create zapi_messages table
CREATE TABLE public.zapi_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  phone text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('incoming', 'outgoing')),
  message_type text NOT NULL DEFAULT 'text',
  body text,
  media_url text,
  media_mime text,
  zapi_message_id text,
  is_automation boolean NOT NULL DEFAULT false,
  contact_name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_zapi_messages_user_phone ON public.zapi_messages(user_id, phone, created_at DESC);
CREATE INDEX idx_zapi_messages_user_created ON public.zapi_messages(user_id, created_at DESC);

ALTER TABLE public.zapi_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own messages"
  ON public.zapi_messages FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Service inserts messages"
  ON public.zapi_messages FOR INSERT TO service_role
  WITH CHECK (true);

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.zapi_messages;

-- Storage bucket for media uploads
INSERT INTO storage.buckets (id, name, public) VALUES ('whatsapp-media', 'whatsapp-media', true);

CREATE POLICY "Public can view whatsapp media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'whatsapp-media');

CREATE POLICY "Authenticated users upload whatsapp media"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'whatsapp-media' AND auth.uid()::text = (storage.foldername(name))[1]);
