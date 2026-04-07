

# URLs Amigáveis para a Loja Pública

## Objetivo

Transformar `/agendamento-publico?prestador=dc2c868b-...` em `/agendamento/nome-do-negocio`.

## Como funciona

1. Adicionar coluna `slug` na tabela `loja_publica` — gerada automaticamente a partir do `nome_negocio` do perfil (lowercase, sem acentos, hífens no lugar de espaços)
2. A página de agendamento aceita tanto o slug (nova rota) quanto o UUID antigo (compatibilidade)
3. Todos os locais que geram links passam a usar o slug

## Alterações

### 1. Migração de banco de dados
- Adicionar coluna `slug TEXT UNIQUE` na tabela `loja_publica`
- Criar função SQL `generate_slug(text)` que normaliza o nome (remove acentos, lowercase, substitui espaços por hífens, remove caracteres especiais)
- Popular slugs existentes com `UPDATE loja_publica SET slug = generate_slug(prestador_info->>'nome_negocio')`

### 2. `src/utils/lojaPublicaUtils.ts`
- Na função `publishLojaPublica`, gerar o slug a partir do `nome_negocio` do perfil e incluir no payload
- Função JS `generateSlug(name)` para gerar o slug no client-side

### 3. `src/App.tsx`
- Adicionar rota `/agendamento/:slug`
- Manter `/agendamento-publico` como fallback (redirect ou lookup por UUID)

### 4. `src/pages/AgendamentoPublico.tsx`
- Aceitar `useParams().slug` além de `searchParams.get("prestador")`
- Se receber slug, buscar `loja_publica` por `slug` em vez de `prestador_id`
- Se receber `?prestador=UUID`, redirecionar para a URL com slug (se disponível)

### 5. Atualizar referências de link (6 arquivos)
- `src/components/AppSidebar.tsx` — usar `/agendamento/{slug}`
- `src/components/configuracoes/LojaPublicaTab.tsx` — usar slug na URL exibida
- `src/pages/PreviewLoja.tsx` — usar slug
- `src/pages/AgendamentoConfirmado.tsx` — botão "Agendar outro" usa slug
- `src/pages/admin/AdminLojas.tsx` — link "Ver Loja" usa slug
- `src/components/admin/AdminLojaDetalhes.tsx` e `AdminUsuarioDetalhes.tsx` — links admin

### 6. `src/components/configuracoes/LojaPublicaTab.tsx`
- Permitir que o usuário personalize o slug (campo editável com validação de unicidade)

## Detalhes técnicos

- Slugs são únicos (`UNIQUE constraint`) — em caso de conflito, adicionar sufixo numérico (`barbearia-do-joao-2`)
- A função `generateSlug` usa `normalize("NFD").replace(/[\u0300-\u036f]/g, "")` para remover acentos
- Manter compatibilidade com links antigos via query param `?prestador=` (redirect 301 para slug)

