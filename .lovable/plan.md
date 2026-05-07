
# Integração Z-API — WhatsApp Automático

## Visão Geral

Cada tenant terá uma instância Z-API gerenciada pelo super-admin. O cliente vê apenas o status da conexão e o QR Code para parear o WhatsApp. Mensagens automáticas são enviadas nos momentos: confirmação, 1 dia antes, 1 hora antes e 15 minutos antes do agendamento.

---

## 1. Secrets necessários

Antes de qualquer código, precisaremos de **2 secrets**:

| Secret | Descrição |
|--------|-----------|
| `ZAPI_CLIENT_TOKEN` | Token de segurança da conta Z-API (header `Client-Token`) |
| `ZAPI_PARTNER_TOKEN` | Token de parceiro integrador (se usar a API de parceiro para criar instâncias) — opcional, pode cadastrar instâncias manualmente no painel Z-API |

---

## 2. Migração SQL — tabela `zapi_instances`

```sql
create table public.zapi_instances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  instance_id text not null,        -- instanceId da Z-API
  instance_token text not null,     -- token da instância
  instance_name text,               -- nome descritivo
  connected boolean not null default false,
  phone_connected text,             -- número que pareceu
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

alter table public.zapi_instances enable row level security;

-- Admin pode tudo
create policy "Admins manage all zapi instances"
  on public.zapi_instances for all to authenticated
  using (has_role(auth.uid(), 'admin'::app_role))
  with check (has_role(auth.uid(), 'admin'::app_role));

-- Usuário vê apenas a própria instância (somente leitura)
create policy "Users can read own zapi instance"
  on public.zapi_instances for select to authenticated
  using (auth.uid() = user_id);
```

Tabela de log de mensagens enviadas:

```sql
create table public.zapi_message_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  agendamento_id uuid not null,
  tipo text not null,  -- 'confirmacao', 'lembrete_1d', 'lembrete_1h', 'lembrete_15m'
  telefone_destino text not null,
  status text not null default 'sent',  -- 'sent', 'failed'
  error_details text,
  sent_at timestamptz not null default now()
);

alter table public.zapi_message_log enable row level security;

create policy "Users can read own message logs"
  on public.zapi_message_log for select to authenticated
  using (auth.uid() = user_id or has_role(auth.uid(), 'admin'::app_role));

create policy "Edge functions can insert logs"
  on public.zapi_message_log for insert to authenticated
  with check (true);
```

---

## 3. Edge Functions

### 3a. `zapi-proxy` — Proxy seguro para chamadas Z-API

Uma edge function que recebe ações e faz o proxy para a Z-API, protegendo as credenciais da instância no servidor. Ações:

- `get-status` — Consulta status da instância (`GET /status`)
- `get-qrcode` — Busca QR Code em base64 (`GET /qr-code/image`)
- `send-text` — Envia mensagem de texto (`POST /send-text`)

O frontend nunca vê o `instanceId`, `token` ou `Client-Token`. A edge function busca esses dados do banco.

### 3b. `zapi-send-reminder` — Envio de lembretes agendados

Edge function chamada via `pg_cron` a cada 15 minutos. Ela:

1. Busca agendamentos futuros com status `agendado` ou `confirmado`
2. Verifica quais lembretes já foram enviados (via `zapi_message_log`)
3. Envia os lembretes pendentes nos momentos certos:
   - **Confirmação**: imediata (chamada diretamente quando o agendamento é criado)
   - **1 dia antes**: quando `data_hora - now() <= 24h` e `> 23h`
   - **1 hora antes**: quando `data_hora - now() <= 1h` e `> 45min`
   - **15 min antes**: quando `data_hora - now() <= 15min` e `> 0`
4. Registra cada envio em `zapi_message_log`

### 3c. `zapi-webhook` — Recebe webhooks da Z-API (opcional/futuro)

Para atualizar o status de conexão automaticamente quando o WhatsApp desconectar.

---

## 4. Painel do Cliente — Aba "WhatsApp" em Configurações

Nova aba nas configurações do prestador com 3 estados:

1. **Sem instância configurada**: Mensagem "Aguardando configuração pela equipe. Entre em contato via WhatsApp para ativar."
2. **Instância configurada, não conectada**: Exibe o QR Code para o prestador escanear com o celular. Botão de "Atualizar Status". Polling automático a cada 5s.
3. **Conectada**: Badge verde "Conectado", número pareado, opção de desconectar.

Também exibe um log simplificado das últimas mensagens enviadas automaticamente.

---

## 5. Painel Admin — Gerenciamento de Instâncias Z-API

Nova página `/admin/whatsapp` no menu admin:

- **Lista de todos os tenants** com status da instância (conectada/desconectada/sem instância)
- **Formulário para vincular instância**: seleciona o usuário, insere `instanceId` e `token` da Z-API (dados que o admin copia do painel Z-API)
- **Ações**: testar conexão, remover instância, ver logs de mensagens
- Link no `AdminSidebar` com ícone de mensagem

---

## 6. Mensagens automáticas — Templates

As mensagens seguem este formato (personalizáveis futuramente):

**Confirmação:**
> Olá {cliente_nome}! Seu agendamento em {nome_negocio} foi confirmado. 📅 {data} às {hora}. Serviço: {servico}. {endereco ? "📍 " + endereco : ""}

**Lembrete 1 dia:**
> Lembrete: seu agendamento em {nome_negocio} é amanhã! 📅 {data} às {hora}. Serviço: {servico}. {endereco}

**Lembrete 1 hora:**
> Falta apenas 1 hora para seu agendamento em {nome_negocio}! ⏰ {hora}. {endereco}

**Lembrete 15 min:**
> Seu agendamento em {nome_negocio} começa em 15 minutos! ⏰ {hora}. {endereco}

---

## 7. Disparo na confirmação do agendamento

Alterar o fluxo de confirmação em `AgendamentoPublico.tsx`: após inserir o agendamento com sucesso, invocar `supabase.functions.invoke('zapi-proxy', { body: { action: 'send-text', ... } })` para enviar a mensagem de confirmação imediatamente (fire-and-forget, sem bloquear o fluxo).

---

## 8. Cron Job para lembretes

Usar `pg_cron` + `pg_net` para chamar `zapi-send-reminder` a cada 15 minutos automaticamente.

---

## Arquivos criados/editados

| Arquivo | Ação |
|---------|------|
| Migração SQL | Nova — `zapi_instances`, `zapi_message_log` |
| `supabase/functions/zapi-proxy/index.ts` | Novo |
| `supabase/functions/zapi-send-reminder/index.ts` | Novo |
| `src/components/configuracoes/WhatsAppTab.tsx` | Novo |
| `src/pages/Configuracoes.tsx` | Editar — add aba WhatsApp |
| `src/pages/admin/AdminWhatsApp.tsx` | Novo |
| `src/components/admin/AdminSidebar.tsx` | Editar — add link WhatsApp |
| `src/pages/AgendamentoPublico.tsx` | Editar — disparo de confirmação |
| `src/App.tsx` | Editar — add rota `/admin/whatsapp` |
| Insert SQL (pg_cron) | Inserir job de cron |

---

## Ordem de implementação

1. Solicitar secrets (`ZAPI_CLIENT_TOKEN`)
2. Criar migração SQL (tabelas + RLS)
3. Criar edge function `zapi-proxy`
4. Criar WhatsAppTab no painel do cliente
5. Criar AdminWhatsApp no painel admin
6. Criar edge function `zapi-send-reminder`
7. Configurar pg_cron
8. Integrar disparo de confirmação no fluxo de agendamento
