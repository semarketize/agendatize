# Melhorias de Design — Loja Pública de Agendamentos

## Objetivo

Elevar o visual da página pública para um nível profissional com animações refinadas, melhor hierarquia visual, glassmorphism e micro-interações.

## Melhorias Propostas

### 1. Banner e Profile Card

- Profile card com glassmorphism (`backdrop-blur-xl bg-white/80`) e borda sutil
- Badge "Online" animado com pulse no dot verde

### 2. Stepper Redesenhado

- Linha de progresso com gradiente animado em vez de cor sólida
- Steps completados com animação de checkmark (spring)
- Step atual com ring pulsante (`animate-pulse` no ring externo)

### 3. Cards de Serviço

- Hover com elevação suave e borda gradiente (`hover:shadow-2xl`)
- Overlay gradiente sutil na imagem
- Badge de preço com fundo glassmorphism
- Animação staggered na listagem (cada card entra com delay de 100ms)
- Efeito de seleção: borda gradiente animada + scale

### 4. Cards de Profissional

- Estado selecionado com glow sutil (`box-shadow` com cor primária)

### 5. Calendário e Horários

- Card do calendário com borda sutil e sombra mais profissional
- Slots de horário com hover gradiente
- Slot selecionado com glow e scale
- Animação de entrada dos slots em grid (stagger)

### 6. Formulário (Step 3)

- Inputs com focus ring gradiente
- Card com divisória visual entre seções
- Animação suave ao expandir "Mais opções"

### 7. Confirmação (Step 4)

- Card de resumo com fundo gradiente sutil
- Ícones com background gradiente em vez de cor sólida
- Botão de confirmar com gradiente animado (shimmer effect)
- Texto de segurança com ícone animado

### 8. Elementos Globais

- Background com padrão de grid/dots sutil via CSS
- Sticky summary com glassmorphism melhorado
- Transições entre steps com spring physics mais refinadas

## Alterações por Arquivo


| Arquivo                            | Mudança                                                                                                                                                                                                                                                 |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/pages/AgendamentoPublico.tsx` | Aplicar glassmorphism nos cards, staggered animations, banner decorativo, stepper com gradiente animado, hover effects nos cards, glow nos estados selecionados, shimmer no botão de confirmar, grid pattern no background, FAB com animação de entrada |
| `src/index.css`                    | Adicionar keyframes para shimmer, pulse-ring e grid pattern background                                                                                                                                                                                  |


## Detalhes Técnicos

- Usar `framer-motion` (já instalado) para stagger, spring e layout animations
- CSS custom properties para gradientes dinâmicos baseados na `corPrimaria`
- Glassmorphism com `backdrop-blur` + `bg-white/80` (fallback para browsers sem suporte)
- Shimmer effect via CSS `@keyframes` com `background-position` animado
- Sem novas dependências