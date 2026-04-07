

# Adicionar Categorias nos Serviços

## O que muda

- O prestador pode atribuir uma categoria a cada serviço (ex: "Cabelo", "Barba", "Unhas", "Maquiagem")
- Na página pública de agendamento, aparece uma barra de filtros por categoria acima dos cards de serviço
- O cliente pode filtrar serviços clicando nas categorias; "Todos" mostra tudo

---

## Detalhes Técnicos

### 1. Migração de banco de dados

Adicionar coluna `categoria` (text, nullable) na tabela `servicos`:

```sql
ALTER TABLE public.servicos ADD COLUMN categoria text DEFAULT NULL;
```

Sem necessidade de novas tabelas — categorias são texto livre no serviço, e a lista distinta é derivada dinamicamente.

### 2. Atualizar `sync_loja_publica`

A função já copia todos os campos de `servicos` para o JSON da `loja_publica`, então o campo `categoria` será automaticamente incluído.

### 3. `ServicoModal.tsx` — Campo de categoria no modal do prestador

- Adicionar state `categoria` e campo `Input` com sugestões (datalist HTML) baseadas nas categorias já usadas pelo prestador
- Incluir `categoria` no payload de save
- Placeholder: "Ex: Cabelo, Barba, Unhas..."

### 4. `AgendamentoPublico.tsx` — Filtro por categoria na página pública

- Extrair categorias únicas dos serviços ativos: `const categorias = [...new Set(servicos.filter(s => s.categoria).map(s => s.categoria))]`
- Renderizar barra de chips/badges clicáveis acima do grid de cards (com "Todos" como primeiro)
- State `categoriaFiltro` para filtrar os cards exibidos
- Só exibir a barra se houver pelo menos 2 categorias distintas

### 5. `Servicos.tsx` — Filtro na página interna do prestador

- Adicionar filtro de categoria similar ao da página pública, ao lado do campo de busca existente

### Arquivos

- **Migração**: adicionar coluna `categoria` em `servicos`
- **Editado**: `src/components/servicos/ServicoModal.tsx` (campo categoria)
- **Editado**: `src/pages/AgendamentoPublico.tsx` (barra de filtros)
- **Editado**: `src/pages/Servicos.tsx` (filtro opcional)

