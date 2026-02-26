

# Melhorias Completas do Painel Super Admin

## Resumo
Implementar todas as funcionalidades selecionadas para tornar o painel administrativo robusto e completo: logs de atividade, gestão global de cupons, notificações/comunicados, configurações da plataforma, gestão completa de usuários, filtros avançados com exportação CSV, detalhes expandidos, gráficos temporais e paginação/busca em todas as tabelas.

---

## 1. Logs de Atividade (Auditoria)

**Nova tabela `admin_logs`:**
- `id`, `admin_id` (uuid), `action` (text), `target_type` (text - user/loja/agendamento), `target_id` (uuid), `details` (jsonb), `created_at`
- RLS: apenas admins podem ler

**Nova página `src/pages/admin/AdminLogs.tsx`:**
- Tabela com todas as ações realizadas por admins
- Filtros por admin, tipo de ação, data
- Registrar automaticamente ações do edge function `admin-manage-user` e futuras ações admin

**Atualizar `supabase/functions/admin-manage-user/index.ts`:**
- Inserir registro em `admin_logs` após cada ação (promote, remove, disable, enable)

---

## 2. Gestão Global de Cupons

**Nova página `src/pages/admin/AdminCupons.tsx`:**
- Tabela com todos os cupons de todos os prestadores
- Exibir: código, prestador, tipo desconto, valor, usos, validade, status
- Busca por código ou prestador
- Ações: ativar/desativar cupom (via edge function ou RLS admin já existente)

**Novo hook `src/hooks/admin/useAdminCupons.ts`:**
- Query em `cupons` com join em `profiles` para nome do prestador
- Busca e paginação

---

## 3. Notificações e Comunicados

**Nova tabela `platform_notifications`:**
- `id`, `admin_id`, `title` (text), `message` (text), `target` (enum: all/prestadores), `created_at`, `read_by` (uuid[])
- RLS: admins podem inserir/ler, usuários autenticados podem ler

**Nova página `src/pages/admin/AdminNotificacoes.tsx`:**
- Formulário para criar comunicado (título, mensagem, público-alvo)
- Lista de comunicados enviados com data e alcance

**Componente de leitura no painel do usuário:**
- Banner ou badge no sidebar mostrando notificações não lidas
- Modal/popover para ler comunicados

---

## 4. Configurações da Plataforma

**Nova tabela `platform_settings`:**
- `key` (text PK), `value` (jsonb), `updated_at`, `updated_by` (uuid)
- RLS: admins podem ler/atualizar, demais apenas ler

**Nova página `src/pages/admin/AdminConfiguracoes.tsx`:**
- Formulário para configurações como: taxa da plataforma (%), limites de agendamentos, termos de uso (texto), manutenção ativa (boolean)
- Persistido em `platform_settings` como key-value

---

## 5. Gestão Completa de Usuários (Melhorias)

**Detalhes expandidos (`AdminUsuarioDetalhes` modal ou sheet):**
- Ao clicar em um usuário, abrir modal com:
  - Perfil completo (nome, email, telefone, negócio, logo, redes sociais)
  - Contagem de serviços, profissionais, agendamentos
  - Faturamento individual
  - Link para a loja pública
  - Histórico de ações admin sobre este usuário (via `admin_logs`)

---

## 6. Filtros Avançados e Exportação CSV

**Todas as tabelas admin (Usuários, Lojas, Agendamentos, Cupons, Logs):**
- Componente reutilizável de filtros (data range, status, busca texto)
- Botão "Exportar CSV" que gera e baixa um arquivo com os dados filtrados
- Utilitário `src/utils/exportCsv.ts` para converter array de objetos em CSV

---

## 7. Gráficos de Crescimento Temporal

**Melhorar `AdminDashboard.tsx`:**
- Gráfico de linha: novos usuários por mês (últimos 12 meses, baseado em `profiles.created_at`)
- Gráfico de linha: agendamentos por mês (últimos 12 meses)
- Gráfico de área: faturamento acumulado ao longo do tempo

**Melhorar `useAdminMetrics.ts`:**
- Buscar dados agrupados por mês para alimentar os gráficos temporais

---

## 8. Paginação e Busca em Todas as Tabelas

**Componente reutilizável `src/components/admin/AdminPagination.tsx`:**
- Controles de página anterior/próxima com contagem total
- Usado em Lojas, Agendamentos, Cupons, Logs

**Hooks atualizados:**
- `useAdminAgendamentos`: adicionar paginação (offset/limit) + busca por cliente/prestador
- Lojas: adicionar busca por nome do prestador

---

## 9. Sidebar Admin Atualizada

**Atualizar `AdminSidebar.tsx` com novos itens:**
- Cupons (icon: Ticket)
- Notificações (icon: Bell)
- Logs (icon: FileText)
- Configurações (icon: Settings)

---

## Arquivos Novos
- `supabase/migrations/` — tabelas `admin_logs`, `platform_notifications`, `platform_settings`
- `src/pages/admin/AdminLogs.tsx`
- `src/pages/admin/AdminCupons.tsx`
- `src/pages/admin/AdminNotificacoes.tsx`
- `src/pages/admin/AdminConfiguracoes.tsx`
- `src/hooks/admin/useAdminCupons.ts`
- `src/hooks/admin/useAdminLogs.ts`
- `src/utils/exportCsv.ts`
- `src/components/admin/AdminPagination.tsx`
- `src/components/admin/AdminUsuarioDetalhes.tsx`

## Arquivos Editados
- `src/App.tsx` — novas rotas admin
- `src/components/admin/AdminSidebar.tsx` — novos itens de menu
- `src/pages/admin/AdminDashboard.tsx` — gráficos temporais
- `src/pages/admin/AdminUsuarios.tsx` — modal de detalhes, exportação CSV
- `src/pages/admin/AdminLojas.tsx` — busca, paginação, exportação
- `src/pages/admin/AdminAgendamentos.tsx` — busca, paginação, exportação
- `src/hooks/admin/useAdminMetrics.ts` — dados temporais
- `src/hooks/admin/useAdminAgendamentos.ts` — paginação e busca
- `supabase/functions/admin-manage-user/index.ts` — registrar logs
- `supabase/config.toml` — configuração da nova function se necessário

