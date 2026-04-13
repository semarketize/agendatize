

# Melhorar Organização da Página de Confirmação

## Problema Atual

Os elementos (badge, ícone, título, resumo, botões) estão soltos na página sem um container visual que os agrupe. Isso dá uma sensação de "flutuante" e desorganizado, especialmente em telas maiores.

## Solução

Envolver todo o conteúdo em um **card centralizado** com fundo branco, bordas arredondadas e sombra suave — similar ao padrão de outras páginas do sistema (como `Avaliar.tsx`). Reorganizar o espaçamento interno para criar uma hierarquia visual clara.

### Mudanças em `AgendamentoConfirmado.tsx`

1. **Card container** — Adicionar um `div` com `bg-white rounded-2xl shadow-lg p-6 max-w-md w-full` envolvendo badge + ícone + título + resumo + botões
2. **Separador visual** — Adicionar uma linha sutil entre o resumo e os botões de ação para criar divisão clara entre "informação" e "ações"
3. **Espaçamento consistente** — Ajustar `mb-*` e `gap-*` para que o ritmo visual fique uniforme dentro do card
4. **Botões reorganizados** — Mover "Agendar outro serviço" (ação principal) para cima e "Cancelar ou Reagendar" para baixo com estilo mais discreto, priorizando ações positivas
5. **Nome do negócio** — Exibir `nomeNegocio` no topo do card como contexto (se disponível)

### Arquivo editado
- `src/pages/AgendamentoConfirmado.tsx`

