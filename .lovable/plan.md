

# Auto-publicação da Loja Pública

## Abordagem
Criar uma função PostgreSQL `sync_loja_publica` que agrega os dados e faz upsert na `loja_publica`, e triggers nas tabelas `servicos`, `profissionais`, `configuracao_horario`, `bloqueio_horario` e `profiles` que chamam essa função automaticamente a cada INSERT/UPDATE/DELETE.

Assim, qualquer alteração nessas tabelas atualiza a loja automaticamente, sem ação manual.

## Alterações

### 1. Migration SQL
Criar a função `sync_loja_publica(p_prestador_id uuid)` que:
- Busca dados de `profiles`, `servicos` (ativos), `profissionais` (ativos), `configuracao_horario`, `bloqueio_horario` (ativos), `agendamentos` (futuros)
- Faz UPSERT na `loja_publica` usando `ON CONFLICT (prestador_id)`
- Precisa adicionar UNIQUE constraint em `loja_publica.prestador_id` se ainda nao existe

Criar 5 trigger functions + triggers:
- `trg_sync_loja_servicos` em `servicos` (AFTER INSERT/UPDATE/DELETE) -- usa `NEW.prestador_id` ou `OLD.prestador_id`
- `trg_sync_loja_profissionais` em `profissionais` -- usa `NEW.owner_id` ou `OLD.owner_id`
- `trg_sync_loja_horarios` em `configuracao_horario` -- usa `NEW.prestador_id` ou `OLD.prestador_id`
- `trg_sync_loja_bloqueios` em `bloqueio_horario` -- usa `NEW.prestador_id` ou `OLD.prestador_id`
- `trg_sync_loja_profiles` em `profiles` -- usa `NEW.id` ou `OLD.id`

A trigger function genérica chama `sync_loja_publica` com o ID do prestador.

### 2. Atualizar `LojaPublicaTab.tsx`
- Remover botão "Publicar/Atualizar" e lógica de publicação manual
- Manter apenas: link da loja, botão copiar, botão abrir, switch ativar/desativar
- Auto-criar a loja na primeira visita se não existir (chamar `publishLojaPublica` uma vez)
- Mostrar texto informativo: "A loja é atualizada automaticamente quando você altera serviços, profissionais ou horários"

### 3. Simplificar `LojaPublicaTab`
- Remover estados `publishing`
- Remover import de `publishLojaPublica` (pode manter para criação inicial)
- UI mais limpa sem botão de publicação

