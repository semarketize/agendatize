

# Implementação de 6 Funcionalidades Completas

## Visão Geral

Implementar todas as funcionalidades em sequência: cancelamento/reagendamento, notificações realtime, LGPD, horários por profissional, avaliações e relatórios financeiros.

---

## 1. Cancelamento e Reagendamento pelo Cliente

### Banco de dados
- Adicionar colunas na tabela `profiles`: `politica_cancelamento TEXT DEFAULT '24h'` (valores: `2h`, `6h`, `12h`, `24h`, `48h`)
- Adicionar coluna na tabela `agendamentos`: `token_cancelamento UUID DEFAULT gen_random_uuid()`

### Nova rota
- `GET /cancelar/:token` → página `src/pages/CancelarAgendamento.tsx`
  - Busca agendamento pelo `token_cancelamento`
  - Verifica se está dentro do prazo configurado
  - Exibe resumo e botões "Cancelar" ou "Reagendar"
  - Cancelar: atualiza status para `cancelado`
  - Reagendar: redireciona para a loja pública com query `?reagendar=<agendamento_id>` pré-preenchendo dados do cliente

### Alterações
- `AgendamentoPublico.tsx`: após confirmar, incluir o `token_cancelamento` no state passado para `AgendamentoConfirmado`
- `AgendamentoConfirmado.tsx`: exibir link de cancelamento/reagendamento
- `PerfilTab.tsx` ou nova aba `PoliticasTab.tsx`: select para configurar prazo de cancelamento
- RLS: permitir `SELECT` e `UPDATE` público em agendamentos filtrados por `token_cancelamento`

---

## 2. Notificações em Tempo Real para o Prestador

### Banco de dados
- Habilitar Realtime na tabela `agendamentos`: `ALTER PUBLICATION supabase_realtime ADD TABLE public.agendamentos;`

### Alterações
- Criar `src/components/NotificacaoRealtime.tsx`: componente que escuta inserções na tabela `agendamentos` filtradas por `prestador_id`
  - Exibe toast/sonner quando novo agendamento chega
  - Som de notificação (opcional, via `new Audio()`)
  - Badge com contador no sidebar
- `AppLayout.tsx`: incluir o componente `NotificacaoRealtime`
- `AppSidebar.tsx`: badge de "novos agendamentos" ao lado do item Dashboard

---

## 3. Termos de Uso e Política de Privacidade (LGPD)

### Banco de dados
- Adicionar colunas em `profiles`: `termos_uso TEXT`, `politica_privacidade TEXT`
- Adicionar coluna em `agendamentos`: `aceite_termos BOOLEAN DEFAULT false`

### Alterações
- Nova página `src/pages/Termos.tsx` com rota `/termos/:slug` — exibe os termos do prestador
- `AgendamentoPublico.tsx` (step 3 ou 4): checkbox obrigatório "Li e aceito os Termos de Uso e Política de Privacidade" com link para a página de termos; salvar `aceite_termos: true` no insert
- `PerfilTab.tsx`: campos de texto (textarea) para termos de uso e política de privacidade

---

## 4. Horários por Profissional

### Lógica existente
- A tabela `configuracao_horario` já tem `profissional_id` (nullable). Quando `NULL`, aplica-se ao prestador (genérico). Para horários individuais, basta inserir registros com `profissional_id` preenchido.

### Alterações
- `HorariosTab.tsx`: adicionar seletor de profissional no topo (tabs ou select). Ao selecionar um profissional, carregar/salvar horários com `profissional_id = <id>`. Opção "Usar horário padrão" que herda do prestador.
- `AgendamentoPublico.tsx`: na lógica de slots, se o profissional selecionado tiver horários próprios (via `configuracoes_horario_json`), usar esses ao invés dos genéricos
- `lojaPublicaUtils.ts` / `sync_loja_publica`: incluir horários de profissionais no JSON sincronizado (já inclui todos os registros de `configuracao_horario`, mas precisa garantir que os do profissional estejam lá)

---

## 5. Avaliações e Reviews

### Banco de dados
- Nova tabela `avaliacoes`:
  - `id UUID PK DEFAULT gen_random_uuid()`
  - `agendamento_id UUID NOT NULL` (referência lógica)
  - `prestador_id UUID NOT NULL`
  - `profissional_id UUID`
  - `cliente_nome TEXT NOT NULL`
  - `nota INTEGER NOT NULL CHECK (nota >= 1 AND nota <= 5)`
  - `comentario TEXT`
  - `token UUID DEFAULT gen_random_uuid()`
  - `created_at TIMESTAMPTZ DEFAULT now()`
- RLS: `INSERT` público (com validação de campos), `SELECT` público, `ALL` para prestador/admin

### Alterações
- Nova página `src/pages/Avaliar.tsx` com rota `/avaliar/:token`
  - Busca agendamento pelo token de avaliação
  - Formulário de estrelas (1-5) + comentário opcional
  - Exibe detalhes do serviço e profissional
- `agendamentos`: adicionar coluna `token_avaliacao UUID DEFAULT gen_random_uuid()`
- `AgendamentoConfirmado.tsx`: exibir "Após o atendimento, você receberá um link para avaliar"
- `AgendamentoPublico.tsx`: exibir média de avaliações e reviews na loja pública (seção no topo ou após informações do prestador)
- `sync_loja_publica`: incluir média e total de avaliações no `prestador_info` ou campo separado

---

## 6. Relatórios Financeiros por Profissional

### Alterações
- `Relatorios.tsx`: adicionar nova seção/aba "Comissões por Profissional"
  - Filtro por período
  - Tabela com: profissional, total atendimentos realizados, faturamento total, comissão (percentual ou valor fixo conforme `tipo_pagamento`), valor a pagar
  - Exportar CSV
- `useRelatoriosData.ts`: novo hook `useRelatorioComissoes` que cruza agendamentos realizados com dados do profissional (`percentual_comissao`, `valor_fixo`, `tipo_pagamento`)

---

## Resumo das Migrações SQL

1. `profiles`: + `politica_cancelamento`, `termos_uso`, `politica_privacidade`
2. `agendamentos`: + `token_cancelamento`, `aceite_termos`, `token_avaliacao`
3. Nova tabela `avaliacoes`
4. Realtime: `ALTER PUBLICATION supabase_realtime ADD TABLE public.agendamentos`

## Novos Arquivos
- `src/pages/CancelarAgendamento.tsx`
- `src/pages/Termos.tsx`
- `src/pages/Avaliar.tsx`
- `src/components/NotificacaoRealtime.tsx`
- `src/hooks/useRelatorioComissoes.ts`

## Arquivos Editados
- `src/App.tsx` (3 novas rotas)
- `src/pages/AgendamentoPublico.tsx` (LGPD checkbox, horários por profissional, exibir avaliações)
- `src/pages/AgendamentoConfirmado.tsx` (link de cancelamento)
- `src/components/configuracoes/PerfilTab.tsx` (política cancelamento, termos)
- `src/components/configuracoes/HorariosTab.tsx` (seletor de profissional)
- `src/components/AppLayout.tsx` (notificações realtime)
- `src/components/AppSidebar.tsx` (badge)
- `src/pages/Relatorios.tsx` (aba comissões)
- `src/hooks/useRelatoriosData.ts` (dados de comissões)

