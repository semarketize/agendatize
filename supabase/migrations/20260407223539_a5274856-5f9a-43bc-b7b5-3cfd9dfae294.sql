
-- 1. Profiles: add cancellation policy and LGPD fields
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS politica_cancelamento TEXT DEFAULT '24h',
  ADD COLUMN IF NOT EXISTS termos_uso TEXT,
  ADD COLUMN IF NOT EXISTS politica_privacidade TEXT;

-- 2. Agendamentos: add tokens and LGPD acceptance
ALTER TABLE public.agendamentos
  ADD COLUMN IF NOT EXISTS token_cancelamento UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS token_avaliacao UUID DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS aceite_termos BOOLEAN DEFAULT false;

-- 3. Create avaliacoes table
CREATE TABLE IF NOT EXISTS public.avaliacoes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agendamento_id UUID NOT NULL,
  prestador_id UUID NOT NULL,
  profissional_id UUID,
  cliente_nome TEXT NOT NULL,
  nota INTEGER NOT NULL,
  comentario TEXT,
  token UUID DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Validation trigger for nota (1-5) instead of CHECK constraint
CREATE OR REPLACE FUNCTION public.validate_avaliacao_nota()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.nota < 1 OR NEW.nota > 5 THEN
    RAISE EXCEPTION 'nota must be between 1 and 5';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_validate_avaliacao_nota
BEFORE INSERT OR UPDATE ON public.avaliacoes
FOR EACH ROW EXECUTE FUNCTION public.validate_avaliacao_nota();

-- RLS for avaliacoes
ALTER TABLE public.avaliacoes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read avaliacoes"
ON public.avaliacoes FOR SELECT
USING (true);

CREATE POLICY "Public can insert avaliacoes"
ON public.avaliacoes FOR INSERT
WITH CHECK (
  agendamento_id IS NOT NULL
  AND prestador_id IS NOT NULL
  AND cliente_nome IS NOT NULL
  AND nota IS NOT NULL
);

CREATE POLICY "Prestadores can manage own avaliacoes"
ON public.avaliacoes FOR ALL
USING (
  auth.uid() = prestador_id
  OR has_role(auth.uid(), 'admin'::app_role)
);

-- 4. RLS policy for public cancellation via token
CREATE POLICY "Public can cancel via token"
ON public.agendamentos FOR UPDATE
USING (token_cancelamento IS NOT NULL)
WITH CHECK (token_cancelamento IS NOT NULL);

-- 5. Enable realtime for agendamentos
ALTER PUBLICATION supabase_realtime ADD TABLE public.agendamentos;
