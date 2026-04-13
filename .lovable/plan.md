

# Personalização de Cores da Página de Agendamento

## Situação Atual

O sistema já possui um campo `cor_primaria` na tabela `profiles` e na página de agendamento. O prestador escolhe uma cor no perfil e ela é aplicada em botões, badges e destaques da página pública. Porém, é apenas **uma cor** — o fundo, textos e elementos secundários permanecem fixos.

## O que será feito

Expandir a personalização para incluir **cor secundária** e **cor de fundo**, permitindo que o prestador tenha controle visual completo sobre sua página de agendamento.

### Novas cores

| Campo | Uso | Padrão |
|-------|-----|--------|
| `cor_primaria` (já existe) | Botões, badges, destaques | `#3b82f6` |
| `cor_secundaria` | Elementos de apoio, bordas ativas, ícones | `#6366f1` |
| `cor_fundo` | Fundo gradiente da página de agendamento | `#f8fafc` |

### 1. Migração de banco de dados

Adicionar duas novas colunas à tabela `profiles`:
- `cor_secundaria TEXT DEFAULT '#6366f1'`
- `cor_fundo TEXT DEFAULT '#f8fafc'`

### 2. `src/components/configuracoes/PerfilTab.tsx`

- Adicionar `cor_secundaria` e `cor_fundo` ao `ProfileData` e ao formulário
- Criar uma seção "Cores da Página de Agendamento" com os 3 color pickers lado a lado
- Adicionar um preview em miniatura mostrando como as cores ficam combinadas

### 3. `src/pages/AgendamentoPublico.tsx`

- Extrair `cor_secundaria` e `cor_fundo` do `prestador_info` (com fallbacks)
- Aplicar `cor_fundo` ao gradiente de fundo da página (substituindo o gradiente fixo `from-slate-50 via-blue-50 to-indigo-50`)
- Usar `cor_secundaria` em badges, ícones secundários e bordas de cards selecionados

### 4. `src/pages/AgendamentoConfirmado.tsx`

- Mesma extração e aplicação das novas cores na página de confirmação

### 5. `src/pages/Onboarding.tsx`

- Adicionar os novos campos de cor ao formulário de onboarding para que novos usuários já configurem suas cores

### 6. Sincronização com `loja_publica`

- Garantir que as novas cores sejam incluídas no `prestador_info` JSON quando a loja pública é atualizada

### Arquivos editados
- Nova migração SQL (2 colunas em `profiles`)
- `src/components/configuracoes/PerfilTab.tsx`
- `src/pages/AgendamentoPublico.tsx`
- `src/pages/AgendamentoConfirmado.tsx`
- `src/pages/Onboarding.tsx`
- Trigger/função de sincronização da `loja_publica` (se existir)

