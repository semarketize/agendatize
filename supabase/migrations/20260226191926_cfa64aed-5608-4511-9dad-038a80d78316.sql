
-- Add public read policy for servicos (needed for profissionais multi-select)
CREATE POLICY "Public can read servicos"
ON public.servicos
FOR SELECT
USING (true);
