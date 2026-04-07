

# Preview da Loja — Página Interna

## Objetivo
Criar uma rota protegida `/preview-loja` dentro do `AppLayout` que renderiza a loja pública do usuário logado em um iframe/embed, com barra de ferramentas no topo indicando que é um preview.

## Abordagem
Em vez de duplicar toda a lógica do `AgendamentoPublico`, a página de preview vai embutir a loja pública real dentro de um `<iframe>` apontando para `/agendamento-publico?prestador={user.id}`, envolvido por uma barra de controle com:
- Indicador "Modo Preview" 
- Toggle mobile/desktop (altera largura do iframe)
- Botão para abrir em nova aba
- Botão para copiar link público
- Botão para atualizar/republicar a loja

## Alterações

| Arquivo | Mudança |
|---|---|
| `src/pages/PreviewLoja.tsx` | **Novo** — Página com iframe da loja + toolbar de preview |
| `src/App.tsx` | Adicionar rota `/preview-loja` dentro do `AppLayout` |
| `src/components/AppSidebar.tsx` | Adicionar item "Preview Loja" no menu (ícone `Eye`) |

## Detalhes Técnicos
- O iframe recebe `src={/agendamento-publico?prestador=${user.id}}`
- Toggle de viewport: mobile (375px) e desktop (100%)
- Usa `useAuth()` para pegar o `user.id`
- Barra superior fixa com fundo diferenciado e badge "Preview"
- Botão "Atualizar Loja" chama `publishLojaPublica(user.id)` do `lojaPublicaUtils`

