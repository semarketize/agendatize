

# Fase 3 — Configurações Completas

## Arquivos a criar

### 1. `src/components/configuracoes/PerfilTab.tsx`
- Form com upload de logo (circular preview, compressão automática, bucket `logos`)
- Campos: nome_negocio, descricao_negocio, cor_primaria (color input), endereco, whatsapp (máscara), instagram, facebook
- Busca perfil atual via `supabase.from("profiles")` e salva com `.update()`
- Toast de sucesso/erro

### 2. `src/components/configuracoes/HorariosTab.tsx`
- Grid de 7 cards (Domingo a Sábado) usando `getWeekDayName()`
- Cada card: Switch ativo/inativo, inputs horario_inicio/fim, checkbox "Tem intervalo?" com inputs intervalo_inicio/fim, input tempo_buffer
- Busca `configuracao_horario` do user (profissional_id IS NULL = config padrão)
- Botão "Salvar Todos" faz upsert batch via `Promise.all` para cada dia
- Cor de fundo verde/cinza conforme ativo/inativo

### 3. `src/components/configuracoes/CuponsTab.tsx`
- Botão "+ Novo Cupom"
- Tabela com colunas: Código, Tipo, Valor, Validade, Usos (atual/max), Status (badge), Ações (editar/desativar)
- Hook `useCupons` para CRUD
- Modal `CupomModal` inline: código (uppercase), tipo_desconto (radio percentual/fixo), valor, data_validade (date picker), usos_maximos, switch ativo

### 4. `src/components/configuracoes/LojaPublicaTab.tsx`
- Mostra URL da loja (read-only): `/agendamento-publico?prestador={user.id}`
- Botão "Copiar Link" com feedback visual
- Botão "Visualizar Loja" (abre nova aba, futura rota)
- Switch "Loja Ativa"
- Botão "Publicar/Atualizar Loja" — agrega dados de profiles, servicos, profissionais, configuracao_horario, bloqueio_horario, agendamentos futuros → upsert em `loja_publica`
- Loading + toast de sucesso/erro

### 5. `src/components/configuracoes/DiagnosticoTab.tsx`
- 4 cards informativos: total serviços, total profissionais, dias com horário configurado, status loja pública
- Checklist com ícones verde/vermelho: tem serviços, tem horários, tem profissionais, loja publicada
- Botão "Executar Diagnóstico" recarrega dados

### 6. `src/hooks/useCupons.ts`
- React Query hooks: `useCupons`, `useCreateCupom`, `useUpdateCupom`, `useDeleteCupom`

### 7. `src/utils/lojaPublicaUtils.ts`
- `publishLojaPublica(userId)`: busca todas entidades, agrega, upsert em `loja_publica`
- `getLojaPublicaData(prestadorId)`: busca registro

### 8. Atualizar `src/pages/Configuracoes.tsx`
- Importar e renderizar os 5 componentes de tab

## Sem mudanças no banco
- Todas as tabelas necessárias já existem (profiles, configuracao_horario, cupons, loja_publica)
- RLS policies já estão configuradas corretamente

