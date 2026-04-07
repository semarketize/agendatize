

# Melhorias na Página de Confirmação (AgendamentoConfirmado)

## Objetivo
Redesenhar a página com visual profissional, glassmorphism, e adicionar opção de salvar no Google Calendar.

## Alterações no arquivo `src/pages/AgendamentoConfirmado.tsx`

### 1. Design Profissional
- Background com padrão de dots sutil (classe `booking-bg-pattern` já existe no CSS)
- Card de resumo com glassmorphism (`glassmorphism` class já existe)
- Ícone de check dentro de um círculo com gradiente e glow baseado na `corPrimaria`
- Ícones decorativos em cada linha do resumo (Scissors, User, Clock, Percent, Wallet)
- Tipografia refinada com subtítulo mais descritivo

### 2. Adicionar ao Google Calendar
- Gerar URL do Google Calendar com parâmetros: `text` (nome do serviço), `dates` (data início/fim usando duração do serviço), `details` (profissional + valor), `location` (nome da loja)
- Botão com ícone `Calendar` que abre a URL em nova aba
- Formato da URL: `https://calendar.google.com/calendar/render?action=TEMPLATE&text=...&dates=...&details=...`

### 3. Animações Aprimoradas
- Staggered animations com `framer-motion` em cada seção (ícone → título → card → botões)
- Card de resumo com entrada spring
- Cada linha do resumo com fade-in staggered (delay incremental)
- Botões com hover scale sutil

### 4. Layout dos Botões
- Reorganizar: Google Calendar + WhatsApp lado a lado, "Agendar outro" abaixo em full-width
- Badge de "Confirmado" com animação pulse sutil no topo

## Sem novas dependências
- Usa `framer-motion` (já instalado), `date-fns` (já instalado), `lucide-react` (já instalado)
- Classes CSS `glassmorphism`, `booking-bg-pattern` já existem em `index.css`

