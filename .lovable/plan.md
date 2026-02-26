

# Correções e Funcionalidades Faltantes

## Erros Identificados

### 1. Console Error: DiagnosticoTab ref warning
`TabsContent` tenta passar ref para `DiagnosticoTab` que é um function component sem `forwardRef`. O mesmo ocorre com `Relatorios`. Isso acontece porque as páginas placeholder e o DiagnosticoTab são exportados como function components simples usados dentro de componentes que tentam passar refs.

### 2. Páginas Placeholder (ainda não implementadas)
- **Agendamentos** (`src/pages/Agendamentos.tsx`): Apenas texto placeholder, sem filtros, lista, ou funcionalidade real
- **Relatórios** (`src/pages/Relatorios.tsx`): Apenas texto placeholder, sem gráficos ou métricas

### 3. Sidebar "Visualizar Loja" aponta para `/agendar` que não existe
A rota `/agendar` não está definida no `App.tsx`. Deveria apontar para `/agendamento-publico` ou a rota pública correspondente (Fase 4).

### 4. NovoAgendamentoModal sem tratamento de erro
O `handleSave` não tem try/catch, vai falhar silenciosamente se houver erro.

## Plano de Implementação

### Tarefa 1: Corrigir erros de console (ref warnings)
- O warning vem do Radix `TabsContent` passando ref. Não é bloqueante mas é ruído. Ignorar por agora pois é um warning do React 18 com function components em slots Radix.

### Tarefa 2: Implementar página de Agendamentos completa
Substituir placeholder por página funcional:
- Header com filtros: data range (input date), status (select), busca por nome/telefone
- Grid/lista de cards de agendamentos com: cliente, serviço, profissional, horário, status (badge colorido), valor
- Badges de status: `agendado` (azul), `confirmado` (verde), `realizado` (primary), `cancelado` (vermelho), `nao_compareceu` (cinza)
- Botões de ação: confirmar, concluir, cancelar, WhatsApp
- Usar `useAgendamentosMes` existente + criar query com filtros
- Atualização de status via mutation

### Tarefa 3: Implementar página de Relatórios
Substituir placeholder por página com:
- 4 KPI cards (reusar lógica do Dashboard)
- Gráfico de faturamento mensal (últimos 6 meses) com Recharts `BarChart`
- Gráfico de agendamentos por status com `PieChart`
- Hook `useRelatoriosData` para buscar dados agregados

### Tarefa 4: Corrigir link da Sidebar
- Atualizar `AppSidebar.tsx`: mudar `/agendar` para `/agendamento-publico` (rota futura da Fase 4)

### Tarefa 5: Adicionar try/catch no NovoAgendamentoModal
- Envolver `createMutation.mutateAsync` em try/catch com toast de erro

## Arquivos a criar/modificar

| Arquivo | Ação |
|---|---|
| `src/pages/Agendamentos.tsx` | Reescrever com funcionalidade completa |
| `src/hooks/useAgendamentos.ts` | Adicionar mutation de update status |
| `src/pages/Relatorios.tsx` | Reescrever com gráficos Recharts |
| `src/hooks/useRelatoriosData.ts` | Criar hook para dados de relatórios |
| `src/components/AppSidebar.tsx` | Corrigir URL do link da loja |
| `src/components/dashboard/NovoAgendamentoModal.tsx` | Adicionar tratamento de erro |

## Sem mudanças no banco
Todas as tabelas e policies necessárias já existem.

