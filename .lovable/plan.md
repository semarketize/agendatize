

# Reconhecimento de Cliente por Telefone

## Objetivo
Quando o cliente digitar o telefone no Step 3, o sistema busca automaticamente seus dados anteriores (nome, email) e últimos agendamentos na loja, pré-preenchendo o formulário e mostrando um histórico resumido. Os dados ficam salvos no localStorage para agilizar visitas futuras.

## Como funciona

1. **localStorage**: Ao completar um agendamento, salvar `{ telefone, nome, email }` no localStorage com chave `cliente_dados_{prestadorId}`
2. **Auto-preenchimento ao entrar no Step 3**: Se existir dados no localStorage, pré-preencher nome, telefone e email automaticamente
3. **Busca no banco ao digitar telefone**: Quando o campo telefone tiver 15+ caracteres (formato completo), buscar na tabela `agendamentos` os últimos agendamentos daquele telefone naquele prestador — puxar nome e email do mais recente para pré-preencher
4. **Histórico resumido**: Mostrar um card compacto "Bem-vindo de volta!" com os últimos 3 agendamentos (serviço, data, status) para dar confiança ao cliente

## Alterações

| Arquivo | Mudança |
|---|---|
| `src/pages/AgendamentoPublico.tsx` | Adicionar lógica de localStorage para salvar/recuperar dados do cliente; adicionar efeito que busca agendamentos anteriores por telefone+prestador_id ao digitar; mostrar card de "cliente reconhecido" com histórico; pré-preencher campos nome/email |

## Detalhes Técnicos

- Chave localStorage: `cliente_dados_{prestadorId}` com `JSON.stringify({ telefone, nome, email })`
- Query no banco: `SELECT cliente_nome, cliente_email, data_hora, status, servico_id FROM agendamentos WHERE prestador_id = X AND cliente_telefone = Y ORDER BY data_hora DESC LIMIT 3`
- Debounce de 500ms na busca por telefone para evitar queries excessivas
- A busca é feita via Supabase client (tabela `agendamentos` já tem RLS public SELECT)
- O join com `servicos(nome)` traz o nome do serviço para exibir no histórico
- Ao confirmar agendamento com sucesso, atualizar localStorage com dados mais recentes
- Card de reconhecimento com animação `framer-motion` (fade in + slide up)

