
-- Create RPC to validate a coupon by code without exposing the full list
CREATE OR REPLACE FUNCTION public.validate_cupom(p_prestador_id uuid, p_codigo text)
RETURNS TABLE(
  id uuid,
  codigo text,
  tipo_desconto tipo_desconto,
  valor_desconto numeric,
  data_validade timestamptz,
  usos_maximos integer,
  usos_atuais integer,
  ativo boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT c.id, c.codigo, c.tipo_desconto, c.valor_desconto,
         c.data_validade, c.usos_maximos, c.usos_atuais, c.ativo
  FROM public.cupons c
  WHERE c.prestador_id = p_prestador_id
    AND c.codigo = upper(trim(p_codigo))
    AND c.ativo = true
  LIMIT 1;
$$;

-- Remove the public SELECT policy that exposes all active coupons
DROP POLICY IF EXISTS "Public can read active cupons" ON public.cupons;
