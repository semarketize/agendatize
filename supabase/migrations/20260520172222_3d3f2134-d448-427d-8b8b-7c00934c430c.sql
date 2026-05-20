-- 1) servicos: remove cross-tenant public SELECT, add scoped RPC for public token pages
DROP POLICY IF EXISTS "Public can read active servicos" ON public.servicos;

CREATE OR REPLACE FUNCTION public.get_public_servico_info(p_servico_id uuid)
RETURNS TABLE(id uuid, nome text, preco numeric, duracao integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT s.id, s.nome, s.preco, s.duracao
  FROM public.servicos s
  WHERE s.id = p_servico_id AND s.ativo = true
  LIMIT 1;
$$;

-- 2) platform_notifications: restrict authenticated SELECT to relevant target
DROP POLICY IF EXISTS "Authenticated users can read notifications" ON public.platform_notifications;

CREATE POLICY "Users read relevant notifications"
ON public.platform_notifications
FOR SELECT
TO authenticated
USING (
  target = 'all'::notification_target
  OR (target = 'prestadores'::notification_target AND NOT public.has_role(auth.uid(), 'admin'::app_role))
  OR public.has_role(auth.uid(), 'admin'::app_role)
);