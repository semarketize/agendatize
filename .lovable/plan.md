
## Objetivo

Redesenhar a página **Admin WhatsApp (Z-API)** no painel Super Admin para ser centrada nos usuários. Em vez de listar instâncias, listar todos os usuários da plataforma. Ao clicar em um usuário, abre um modal completo para configurar/gerenciar a instância Z-API daquele cliente.

## O que muda

### Página AdminWhatsApp.tsx — Layout principal

- Exibir uma **tabela/lista de todos os usuários** (profiles) com colunas: Nome do Negócio, Email, Status da instância (Configurada/Conectada/Sem instância), Mensagens enviadas/falhas.
- Busca/filtro por nome ou email.
- Ao clicar em qualquer linha, abre o modal de configuração daquele usuário.

### Modal de Configuração por Usuário

Ao clicar no usuário, abre um `Dialog` com abas ou seções:

1. **Instância Z-API** — Se já tem instância: mostra Instance ID, Token (mascarado), nome, status (conectado/desconectado), botão Testar Conexão, botão Remover. Se não tem: formulário para vincular (Instance ID, Token, Nome).
2. **Templates de Mensagem** — Exibe os 4 templates (confirmação, lembrete 1d, 1h, 15min) configurados para esse usuário, permitindo que o admin edite e salve.
3. **Estatísticas** — Contagem de mensagens enviadas/falhas desse usuário.

### Detalhes técnicos

- Arquivo alterado: `src/pages/admin/AdminWhatsApp.tsx` — reescrito para o novo layout user-centric.
- Nenhuma mudança no banco de dados — a tabela `zapi_instances` já suporta 1 instância por `user_id` e os templates já estão na coluna `message_templates`.
- As RLS policies existentes já permitem que admins gerenciem todas as instâncias.
- O modal usará os mesmos mutations (insert, delete, update templates) já existentes, apenas reorganizados na nova UX.
