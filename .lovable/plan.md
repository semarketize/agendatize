

# Painel Super Admin Completo

## Situação Atual

O painel admin já existe em `/admin` com: Dashboard, Usuários (promote/block), Lojas, Agendamentos, Cupons, Notificações, Logs, Relatórios e Configurações. O email `fazemarcola@gmail.com` já possui role `admin` no banco.

## O que falta para controle total

### 1. Cadastrar novos usuários (principal gap)
Atualizar a edge function `admin-manage-user` com ação `create_user` que usa `supabase.auth.admin.createUser()` para criar conta + perfil. Adicionar formulário modal em `AdminUsuarios` para cadastro.

### 2. Editar perfil de qualquer usuário
Adicionar ação `update_profile` na edge function. Adicionar botão de edição no modal de detalhes do usuário (`AdminUsuarioDetalhes`), permitindo alterar nome, email, telefone, negócio, endereço.

### 3. Deletar usuários
Adicionar ação `delete_user` na edge function usando `supabase.auth.admin.deleteUser()`. Botão com confirmação dupla na tabela de usuários.

### 4. Gerenciar agendamentos (editar status, cancelar, excluir)
Expandir `AdminAgendamentos` com ações por linha: alterar status, excluir agendamento. Adicionar RLS policy para admin DELETE em agendamentos.

### 5. Gerenciar serviços e profissionais de qualquer usuário
Adicionar seções expandidas no `AdminUsuarioDetalhes` listando serviços e profissionais do usuário, com opções de editar/excluir.

### 6. Visualizar detalhes completos das lojas
Expandir `AdminLojas` com modal detalhado mostrando serviços, profissionais, horários e configurações de cada loja.

## Alterações

| Arquivo | Mudança |
|---|---|
| `supabase/functions/admin-manage-user/index.ts` | Adicionar ações: `create_user`, `update_profile`, `delete_user`, `update_agendamento_status`, `delete_agendamento` |
| `src/pages/admin/AdminUsuarios.tsx` | Adicionar botão "Cadastrar Usuário" + modal com formulário (nome, email, senha, telefone) + botão deletar |
| `src/components/admin/AdminUsuarioDetalhes.tsx` | Expandir com: edição de perfil inline, listagem de serviços/profissionais do usuário com ações |
| `src/pages/admin/AdminAgendamentos.tsx` | Adicionar coluna "Prestador", dropdown de ação por linha (alterar status, excluir) |
| `src/pages/admin/AdminLojas.tsx` | Adicionar modal de detalhes expandido ao clicar na loja |
| `src/components/admin/AdminCadastroUsuarioModal.tsx` | **Novo** — Modal de cadastro de usuário |
| `src/components/admin/AdminLojaDetalhes.tsx` | **Novo** — Modal detalhado da loja |
| Migration SQL | Adicionar RLS policy para admin DELETE em agendamentos (se necessário) |

## Banco de Dados
- Verificar se já existe política de DELETE para admin em `agendamentos` — a policy ALL com `has_role(admin)` já cobre isso
- Nenhuma migração de schema necessária

## Segurança
- Todas as ações destrutivas passam pela edge function com verificação de role admin server-side
- Confirmação dupla para ações irreversíveis (deletar usuário, deletar agendamento)
- Logs automáticos de toda ação admin em `admin_logs`

