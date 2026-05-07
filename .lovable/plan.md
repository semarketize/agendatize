
## Objetivo

Mover a experiencia de WhatsApp de "aba em Configuracoes" para uma **pagina dedicada na sidebar** com interface estilo chat. Nas Configuracoes permanece apenas a conexao (QR code) e templates. A nova pagina mostra conversas, permite enviar texto/imagem/audio e exibe mensagens de automacao.

---

## 1. Banco de dados -- nova tabela `zapi_messages`

A Z-API nao armazena mensagens. Precisamos capturar tudo via webhook e gravar localmente.

```sql
create table public.zapi_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,              -- dono da instancia
  phone text not null,                -- numero do contato (ex: 5511999999999)
  direction text not null,            -- 'incoming' | 'outgoing'
  message_type text not null default 'text', -- text | image | audio | video | document
  body text,                          -- texto da mensagem
  media_url text,                     -- URL da midia (Z-API hospeda 30 dias)
  media_mime text,
  zapi_message_id text,               -- messageId retornado pela Z-API
  is_automation boolean default false, -- true se veio de confirmacao/lembrete
  created_at timestamptz default now()
);

create index idx_zapi_messages_user_phone on zapi_messages(user_id, phone, created_at desc);

alter table zapi_messages enable row level security;
-- Users read own messages
create policy "Users read own messages" on zapi_messages for select to authenticated using (auth.uid() = user_id);
-- Service role inserts (webhook + proxy)
create policy "Service inserts messages" on zapi_messages for insert to service_role with check (true);

-- Enable realtime for live chat updates
alter publication supabase_realtime add table public.zapi_messages;
```

## 2. Edge Function -- `zapi-webhook`

Nova edge function que recebe webhooks da Z-API (on-message-received e on-message-send).

- Recebe POST da Z-API com payload da mensagem
- Identifica o `user_id` pelo `instanceId` (lookup em `zapi_instances`)
- Salva em `zapi_messages` com direction, type, body, media_url
- Retorna 200 rapidamente

Apos deploy, a funcao `zapi-proxy` ganha uma nova action `setup-webhooks` que configura os webhooks da instancia para apontar para esta edge function.

## 3. Atualizar `zapi-proxy` -- novas actions

Adicionar ao edge function existente:

- **`get-chats`** -- chama `GET /chats?page=1&pageSize=50` na Z-API para listar conversas
- **`send-image`** -- `POST /send-image` com `{ phone, image (URL) }`
- **`send-audio`** -- `POST /send-audio` com `{ phone, audio (URL) }`
- **`get-contact-photo`** -- `GET /profile-picture/{phone}` para foto do contato
- **`setup-webhooks`** -- configura webhooks da instancia apontando para `zapi-webhook`

Todas as mensagens enviadas (texto/imagem/audio) tambem sao salvas em `zapi_messages` com direction=outgoing.

## 4. Sidebar -- adicionar item "WhatsApp"

No `AppSidebar.tsx`, adicionar item de menu **WhatsApp** (icone MessageCircle) apontando para `/whatsapp`.

## 5. Nova pagina `/whatsapp` -- `WhatsAppChat.tsx`

Layout dividido em 2 paineis (estilo WhatsApp Web):

**Painel esquerdo -- Lista de conversas:**
- Busca chats via action `get-chats` no proxy
- Mostra nome, ultima mensagem, hora, badge de nao lidas
- Barra de busca para filtrar contatos
- Mensagens de automacao aparecem com badge especial

**Painel direito -- Conversa ativa:**
- Header com nome do contato e foto
- Lista de mensagens (lidas de `zapi_messages` via Supabase, com realtime subscription)
- Bolhas estilo WhatsApp (verdes para enviadas, brancas para recebidas)
- Tipos de mensagem renderizados: texto, imagem (clicavel), audio (player inline)
- Input bar com:
  - Campo de texto + Enter para enviar
  - Botao de imagem (upload -> storage bucket -> envia URL)
  - Botao de audio (gravar via MediaRecorder -> upload -> envia URL)
  - Botao de enviar

**Estado desconectado:**
- Se instancia nao conectada, mostra aviso com link para Configuracoes para escanear QR code

## 6. Storage bucket para midias enviadas

Criar bucket `whatsapp-media` (publico) para hospedar imagens e audios que o usuario envia, pois a Z-API precisa de uma URL publica.

## 7. Configuracoes -- simplificar WhatsAppTab

Manter apenas:
- Status de conexao + QR code + desconectar
- Editor de templates de mensagem
- Botao "Configurar Webhooks" (chama action `setup-webhooks`)
- Remover a tabela de log de mensagens (agora fica no chat)

## 8. Rota no App.tsx

Adicionar rota `/whatsapp` dentro do `AppLayout`.

---

## Detalhes tecnicos

- **Realtime**: `zapi_messages` tera realtime habilitado para que novas mensagens aparecam instantaneamente no chat
- **Audio recording**: Usa `MediaRecorder` API do browser, grava em webm/ogg, faz upload para bucket, envia URL via `send-audio`
- **Image upload**: Usa input file, upload para bucket `whatsapp-media`, envia URL via `send-image`
- **Webhook security**: O endpoint `zapi-webhook` valida presenca de headers esperados da Z-API
- **Phone formatting**: Normaliza numeros para formato internacional (55 + DDD + numero)
- **Mobile responsive**: Em mobile, lista de conversas ocupa tela toda; ao clicar em contato, abre conversa com botao voltar
