
CREATE OR REPLACE FUNCTION public.increment_cupom_uso(p_cupom_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.cupons
  SET usos_atuais = COALESCE(usos_atuais, 0) + 1
  WHERE id = p_cupom_id AND ativo = true;
END;
$$;
