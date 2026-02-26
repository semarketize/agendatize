
-- Make public insert policy more restrictive
DROP POLICY "Public can insert agendamentos" ON public.agendamentos;
CREATE POLICY "Public can insert agendamentos" ON public.agendamentos
  FOR INSERT WITH CHECK (
    prestador_id IS NOT NULL 
    AND servico_id IS NOT NULL 
    AND cliente_nome IS NOT NULL 
    AND cliente_telefone IS NOT NULL
    AND data_hora IS NOT NULL
    AND data_fim IS NOT NULL
  );
