DROP POLICY IF EXISTS "Public can read servicos" ON public.servicos;
CREATE POLICY "Public can read active servicos"
ON public.servicos
FOR SELECT
TO anon, authenticated
USING (ativo = true);