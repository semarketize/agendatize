

# Aplicar Cores Customizadas nos Componentes Restantes

## Componentes que faltam customizar

| Componente | Problema |
|------------|----------|
| `CancelarAgendamento.tsx` | Zero customização — fundo, botões e badges fixos |
| `Avaliar.tsx` | Zero customização — estrelas, botões e fundo fixos |
| `ServicoDetalhesPublico.tsx` | Recebe só `corPrimaria`, falta `corSecundaria` |
| `AgendamentoConfirmado.tsx` | Não usa `corSecundaria` |
| `AgendamentoPublico.tsx` (loading/erro) | Gradiente fixo `from-slate-50 via-blue-50` |

## Mudanças

### 1. `CancelarAgendamento.tsx`
- Buscar `cor_primaria`, `cor_secundaria` e `cor_fundo` do perfil do prestador (já faz query ao `profiles`)
- Aplicar `cor_fundo` no fundo da página
- Aplicar `cor_primaria` nos botões de ação e badges
- Aplicar `cor_secundaria` em elementos decorativos

### 2. `Avaliar.tsx`
- Buscar as cores do perfil do prestador
- Aplicar `cor_fundo` no fundo da página
- Aplicar `cor_primaria` no botão de enviar e nas estrelas selecionadas
- Aplicar `cor_secundaria` em elementos de apoio

### 3. `ServicoDetalhesPublico.tsx`
- Adicionar prop `corSecundaria` à interface
- Aplicar `corSecundaria` na badge de duração e nos elementos de avaliação

### 4. `AgendamentoPublico.tsx`
- Passar `corSecundaria` para `ServicoDetalhesPublico`
- Atualizar telas de loading/erro para usar fundo neutro consistente (`bg-background` em vez do gradiente azul fixo)

### 5. `AgendamentoConfirmado.tsx`
- Extrair `corSecundaria` do `prestadorInfo`
- Aplicar em bordas do summary card e ícones secundários

### Arquivos editados
- `src/pages/CancelarAgendamento.tsx`
- `src/pages/Avaliar.tsx`
- `src/components/servicos/ServicoDetalhesPublico.tsx`
- `src/pages/AgendamentoPublico.tsx` (minor)
- `src/pages/AgendamentoConfirmado.tsx` (minor)

