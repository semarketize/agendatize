

# Fase 2 — Dashboard, Serviços e Profissionais

## Pré-requisitos
- Criar edge function `generate-description` para geração de descrições de serviços com IA (Lovable AI, modelo `google/gemini-3-flash-preview`)
- Adicionar `servicos` RLS policy para leitura pública (necessário para multi-select de serviços nos profissionais)
- Atualizar `supabase/config.toml` com a edge function

## 1. Utilitários compartilhados
- `src/utils/imageCompression.ts` — comprime imagens para max 800x800, quality 75%, retorna `{ originalSize, compressedSize, reductionPercent, blob }`
- `src/utils/dateUtils.ts` — helpers de data (formatDateTime, getWeekDayName, calculateEndTime)

## 2. Componente CompressionToast
- `src/components/CompressionToast.tsx` — toast fixo top-right z-[9999], mostra tamanho original vs comprimido, percentual de redução, barra de progresso animada, auto-dismiss 5s, animação slide-in com framer-motion

## 3. Dashboard completo (`src/pages/Dashboard.tsx`)
- 4 cards de métricas com dados reais do banco (queries com supabase):
  - Agendamentos Hoje (count where data_hora = today)
  - Faturamento Mensal (sum valor_final where status=realizado, mês atual)
  - Total de Clientes (count distinct cliente_telefone)
  - Taxa de Conclusão (realizados / total * 100)
- Componente `src/components/dashboard/CalendarioMensal.tsx`:
  - Grade 7x6 usando date-fns
  - Navegação mês anterior/próximo
  - Busca agendamentos do mês via supabase
  - Cada dia mostra mini-cards coloridos (cor do serviço, hora, nome cliente)
  - Click no dia abre modal de novo agendamento
  - Click em agendamento abre modal de edição
- Componente `src/components/dashboard/NovoAgendamentoModal.tsx`:
  - Select serviço (obrigatório), select profissional (opcional)
  - Date picker, time picker (slots 30min)
  - Campos cliente: nome, telefone, email, observações
  - Cria agendamento no banco com prestador_id = user.id

## 4. Página Serviços completa (`src/pages/Servicos.tsx`)
- Header com input de busca e botão "+ Novo Serviço"
- Grid responsivo (1/2/3 cols) de cards:
  - Imagem (ou placeholder gradiente), badge ativo/inativo, nome, descrição truncada, duração, preço, barra colorida inferior
  - Hover: scale-102, shadow-xl
- Componente `src/components/servicos/ServicoModal.tsx`:
  - Nome (required), descrição com contador colorido (verde <180, laranja 180-200, vermelho >200, max 200 chars)
  - Botão "Gerar com IA" (gradiente roxo-rosa, ícone Sparkles) — chama edge function `generate-description`
  - Upload imagem principal com drag & drop + compressão automática + CompressionToast
  - Inputs: duração (min), preço (R$), color picker, switch ativo/inativo
  - Botões: Excluir (vermelho) | Cancelar | Salvar
  - CRUD via supabase (insert/update/delete em `servicos`)

## 5. Edge Function `generate-description`
- `supabase/functions/generate-description/index.ts`
- Recebe `{ nome, descricao_atual }`, usa Lovable AI gateway
- Se descricao_atual tem 50+ chars: melhora o texto
- Se vazia: gera descrição baseada no nome
- Prompt: gerar texto persuasivo em português, max 200 chars, para salão/clínica
- Retorna `{ descricao }`

## 6. Página Profissionais completa (`src/pages/Profissionais.tsx`)
- Header com busca e botão "+ Adicionar Profissional"
- Grid responsivo de cards:
  - Foto (ou avatar com iniciais), nome, descrição, email, telefone
  - Comissão (% ou R$), serviços vinculados (badges), badge ativo/inativo
- Componente `src/components/profissionais/ProfissionalModal.tsx`:
  - Nome (required), upload foto de perfil com compressão
  - Email, telefone, descrição, switch ativo/inativo
  - Tipo comissão (radio: Percentual / Valor Fixo) + input de valor
  - Multi-select de serviços (checkboxes dos serviços cadastrados, busca em `servicos`)
  - Color picker
  - Botões: Excluir | Cancelar | Salvar
  - CRUD via supabase (insert/update/delete em `profissionais`)

## 7. Hooks React Query
- `src/hooks/useServicos.ts` — CRUD queries para serviços
- `src/hooks/useProfissionais.ts` — CRUD queries para profissionais
- `src/hooks/useDashboardMetrics.ts` — queries para métricas do dashboard
- `src/hooks/useAgendamentos.ts` — query de agendamentos por mês

## Arquivos criados/modificados (resumo)
- **Novos**: ~12 arquivos (utils, components, hooks, edge function)
- **Modificados**: 3 arquivos (Dashboard.tsx, Servicos.tsx, Profissionais.tsx)
- **Config**: supabase/config.toml (adicionar edge function)

