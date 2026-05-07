
ALTER TABLE public.zapi_instances
ADD COLUMN message_templates jsonb NOT NULL DEFAULT '{
  "confirmacao": "Olá {cliente_nome}! Seu agendamento em *{nome_negocio}* foi confirmado. 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
  "lembrete_1d": "Lembrete: seu agendamento em *{nome_negocio}* é amanhã! 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
  "lembrete_1h": "Falta apenas 1 hora para seu agendamento em *{nome_negocio}*! ⏰ {hora}.{endereco_line}",
  "lembrete_15m": "Seu agendamento em *{nome_negocio}* começa em 15 minutos! ⏰ {hora}.{endereco_line}"
}'::jsonb;
