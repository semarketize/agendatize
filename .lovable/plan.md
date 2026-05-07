
# Melhoria de UI/UX das Páginas Administrativas

Revisão completa do layout e experiência de uso do painel administrativo, sem alterar a página pública de agendamento. Foco em: hierarquia visual clara, cabeçalhos descritivos, estados vazios com ilustrações, consistência de componentes, e sidebar mais organizada.

---

## 1. Sidebar (AppSidebar.tsx)

- Agrupar itens por seção com labels semânticos: **Principal** (Dashboard, Agendamentos), **Negócio** (Serviços, Profissionais, Clientes), **Ferramentas** (Relatórios, WhatsApp), **Sistema** (Configurações, Preview Loja)
- Visual refinado: adicionar separadores visuais entre grupos
- Footer: melhorar card do usuário com avatar/iniciais colorido
- Manter sidebar `collapsible="none"` (desktop) mas garantir responsividade mobile

## 2. Layout Geral (AppLayout.tsx)

- Header: adicionar breadcrumb ou título da página atual para contexto
- Melhorar espaçamento e max-width do conteúdo para não ficar espalhado em telas grandes

## 3. Dashboard

- Cabeçalho: adicionar saudação personalizada ("Olá, [nome]!") e subtítulo com data atual
- KPI Cards: melhorar hover com microanimação, adicionar indicador de tendência (seta up/down)
- Calendário: arredondar cards de agendamento, melhorar contraste de cores

## 4. Agendamentos

- Cabeçalho: adicionar subtítulo descritivo ("Gerencie todos os seus agendamentos")
- Filtros: layout em card com label mais visível, ícone nos campos de data
- Cards de agendamento: reorganizar em layout mais limpo, com separação visual clara entre info do cliente, serviço/horário e ações
- Estado vazio: ícone grande + mensagem + CTA para criar agendamento
- Loading: usar skeleton cards em vez de texto "Carregando..."

## 5. Serviços

- Cabeçalho: subtítulo descritivo
- Cards: refinar hover, adicionar badge de categoria no card
- Estado vazio: ícone ilustrativo + CTA

## 6. Profissionais

- Cabeçalho: subtítulo descritivo
- Cards: refinar avatar com borda sutil, melhor organização das infos de comissão
- Estado vazio: ícone ilustrativo + CTA

## 7. Clientes (CRM)

- Header: já tem subtítulo, apenas padronizar estilo com demais páginas
- KPI cards: adicionar ícones com gradiente (consistente com Dashboard)
- Remover padding duplo (já tem padding no layout)

## 8. Relatórios

- Cabeçalho: subtítulo descritivo
- KPI cards: padronizar com mesmo estilo de gradiente do Dashboard
- Gráficos: arredondar container, melhorar tooltip visual

## 9. WhatsApp Chat

- Estado desconectado: melhorar visual com ilustração mais acolhedora
- Chat: melhorar bolhas de mensagem, timestamps e separadores de data

## 10. Configurações

- Tabs: estilo pill/segmented mais moderno, ícone em cada tab
- Manter funcionalidade existente, só melhorar visual

## 11. Preview Loja

- Já está bom, apenas padronizar cabeçalho com mesmo estilo

---

## Detalhes Técnicos

**Arquivos a editar:**
- `src/components/AppSidebar.tsx` — grupos visuais, avatar no footer
- `src/components/AppLayout.tsx` — header com título de página, max-width
- `src/pages/Dashboard.tsx` — saudação, melhorar KPIs
- `src/pages/Agendamentos.tsx` — subtítulo, skeleton, estado vazio
- `src/pages/Servicos.tsx` — subtítulo, estado vazio
- `src/pages/Profissionais.tsx` — subtítulo, estado vazio
- `src/pages/Clientes.tsx` — padronizar KPIs, remover padding duplo
- `src/pages/Relatorios.tsx` — subtítulo, padronizar KPIs
- `src/pages/WhatsAppChat.tsx` — visual do estado desconectado
- `src/pages/Configuracoes.tsx` — ícones nas tabs
- `src/index.css` — eventuais novos tokens/animações utilitárias

**Nenhuma mudança no banco de dados.**
**Nenhuma mudança nas páginas públicas.**
