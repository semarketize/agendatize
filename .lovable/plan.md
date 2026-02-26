

# Painel Administrativo MASTER

## Visão Geral
Criar um painel admin separado acessível apenas por usuários com role `admin`. Inclui dashboard com métricas globais, gestão de usuários/lojas, visualização de todos os agendamentos, e ferramentas administrativas.

## Alterações

### 1. Migration SQL
- Criar uma view `admin_overview` (ou queries diretas) que retorna métricas globais
- Adicionar RLS policies que permitam admins lerem dados de todas as tabelas (já existem na maioria via `has_role`)
- Garantir que `profiles` tenha policy SELECT para admins (já existe)

### 2. Novas Páginas Admin

**`src/pages/admin/AdminDashboard.tsx`** — Dashboard global:
- Total de usuários, lojas ativas, agendamentos (hoje/semana/mês), faturamento global
- Gráficos de crescimento de usuários e agendamentos ao longo do tempo
- Top 5 prestadores por faturamento

**`src/pages/admin/AdminUsuarios.tsx`** — Gestão de usuários:
- Tabela com todos os usuários (profiles) com busca e filtros
- Ver detalhes: nome, email, telefone, negócio, data de criação
- Ações: ativar/desativar, promover a admin, ver loja do usuário

**`src/pages/admin/AdminLojas.tsx`** — Gestão de lojas:
- Tabela com todas as lojas públicas
- Status (ativa/inativa), prestador, quantidade de serviços/profissionais
- Link para visualizar a loja pública

**`src/pages/admin/AdminAgendamentos.tsx`** — Todos os agendamentos:
- Tabela com todos os agendamentos da plataforma
- Filtros por prestador, status, data
- Métricas de cancelamento e no-show

**`src/pages/admin/AdminRelatorios.tsx`** — Relatórios globais:
- Faturamento global por mês
- Distribuição de status dos agendamentos
- Serviços mais populares (cross-platform)

### 3. Layout Admin

**`src/components/admin/AdminLayout.tsx`**:
- Layout separado com sidebar própria (ícones: Dashboard, Usuários, Lojas, Agendamentos, Relatórios)
- Verificação de role `admin` via `has_role` — redireciona para `/dashboard` se não for admin
- Header com indicação "Painel Administrativo"

### 4. Hook de Admin

**`src/hooks/useAdminCheck.ts`**:
- Query na tabela `user_roles` para verificar se o usuário logado tem role `admin`
- Retorna `{ isAdmin, loading }`
- Usado no layout e na sidebar principal para mostrar link "Admin"

### 5. Hooks de Dados Admin

**`src/hooks/admin/useAdminMetrics.ts`** — Métricas globais (count de profiles, agendamentos, faturamento total)

**`src/hooks/admin/useAdminUsuarios.ts`** — Lista todos os profiles com paginação

**`src/hooks/admin/useAdminAgendamentos.ts`** — Lista todos agendamentos com filtros

### 6. Rotas (App.tsx)
- Adicionar rotas `/admin/*` dentro de `AdminLayout`
- `/admin` → AdminDashboard
- `/admin/usuarios` → AdminUsuarios
- `/admin/lojas` → AdminLojas
- `/admin/agendamentos` → AdminAgendamentos
- `/admin/relatorios` → AdminRelatorios

### 7. Sidebar Principal (AppSidebar.tsx)
- Adicionar link "Admin" (ícone Shield) visível apenas quando `isAdmin === true`
- Posicionar antes do item "Configurações"

### 8. Atribuir Role Admin
- Necessário inserir manualmente o role `admin` na tabela `user_roles` para o super administrador (via ferramenta de insert)

### Arquivos novos:
- `src/hooks/useAdminCheck.ts`
- `src/hooks/admin/useAdminMetrics.ts`
- `src/hooks/admin/useAdminUsuarios.ts`
- `src/hooks/admin/useAdminAgendamentos.ts`
- `src/components/admin/AdminLayout.tsx`
- `src/components/admin/AdminSidebar.tsx`
- `src/pages/admin/AdminDashboard.tsx`
- `src/pages/admin/AdminUsuarios.tsx`
- `src/pages/admin/AdminLojas.tsx`
- `src/pages/admin/AdminAgendamentos.tsx`
- `src/pages/admin/AdminRelatorios.tsx`

### Arquivos editados:
- `src/App.tsx` — novas rotas admin
- `src/components/AppSidebar.tsx` — link admin condicional

