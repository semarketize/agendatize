
## Objetivo

Criar uma pagina **Clientes** (CRM) na sidebar que consolida todos os dados de clientes a partir dos agendamentos existentes. Sem nova tabela de clientes -- os dados sao agregados dinamicamente da tabela `agendamentos` + `avaliacoes` + `zapi_messages`. Opcionalmente, o usuario pode adicionar anotacoes sobre clientes.

---

## 1. Banco de dados

### Nova tabela `client_notes` (anotacoes sobre clientes)
- `user_id` (prestador), `client_phone` (chave do cliente), `note` (texto livre), `tags` (array de labels como "VIP", "Inativo", etc.)
- RLS: usuarios leem/escrevem apenas as proprias anotacoes

### Nova funcao SQL `get_client_summary`
Funcao RPC que agrega por `cliente_telefone` para o prestador autenticado e retorna:
- Nome, telefone, email (ultimo usado)
- Total de agendamentos, total gasto (sum valor_final), ticket medio
- Primeiro e ultimo agendamento (datas)
- Dias desde ultimo agendamento (para identificar inativos)
- Nota media das avaliacoes
- Total de cancelamentos
- Status sugerido: Ativo (< 30 dias), Em risco (30-90 dias), Inativo (> 90 dias)

## 2. Pagina `/clientes` -- CRM

### Visao geral (cards KPI no topo)
- Total de clientes unicos
- Clientes ativos (ultimo agendamento < 30 dias)
- Clientes em risco (30-90 dias)
- Clientes inativos (> 90 dias)
- Ticket medio geral

### Lista de clientes (tabela principal)
- Colunas: Nome, Telefone, Ultimo agendamento, Total visitas, Total gasto, Ticket medio, Status (badge colorido), Nota media
- Filtros: status (Ativo/Em risco/Inativo/Todos), busca por nome/telefone
- Ordenacao: por ultimo agendamento, total gasto, total visitas
- Clique abre painel de detalhes

### Painel de detalhes do cliente (drawer/sheet lateral)
- Informacoes consolidadas do cliente
- Historico de agendamentos (lista com servico, data, valor, status)
- Avaliacoes deixadas
- Anotacoes privadas (adicionar/editar)
- Tags (VIP, Fiel, Novo, etc.)
- Acoes rapidas:
  - Enviar mensagem no WhatsApp (abre chat com o contato)
  - Agendar novo horario (link para modal de agendamento)

### Aba "Reativacao"
- Lista filtrada de clientes inativos (> 90 dias) e em risco (30-90 dias)
- Botao "Enviar mensagem" por WhatsApp para reativacao rapida
- Metricas: quantos clientes foram reativados no mes

## 3. Sidebar

Adicionar item **Clientes** (icone `ContactRound`) entre Profissionais e Relatorios.

## 4. Rota

Adicionar `/clientes` no `App.tsx` dentro do `AppLayout`.

---

## Detalhes tecnicos

- A funcao RPC `get_client_summary` evita N+1 queries e roda no banco com `SECURITY DEFINER` filtrando por `auth.uid()`
- Sem tabela de clientes separada -- clientes sao identificados pelo `cliente_telefone` nos agendamentos (chave natural)
- `client_notes` e a unica tabela nova (leve, para anotacoes e tags)
- Integracao com WhatsApp: botao "Enviar mensagem" navega para `/whatsapp` pre-selecionando o contato
- Mobile responsive: tabela vira cards empilhados, drawer vira pagina completa
