

# Melhorar Card de Serviços + Página de Detalhes

## O que muda para o cliente

- Os cards de serviço na página pública ficam com preço e duração mais destacados visualmente
- Ao clicar no card, abre uma página/modal de detalhes do serviço com descrição completa, imagens adicionais e avaliações
- O botão "Agendar Agora" continua direcionando direto para o fluxo de agendamento (sem passar pela página de detalhes)

---

## Detalhes Técnicos

### 1. Redesign do Card de Serviço (AgendamentoPublico.tsx, Step 0)

- Preço: mover para posição de destaque no corpo do card (fonte maior, cor primária, peso bold)
- Duração: badge mais visível ao lado do preço com ícone de relógio
- Descrição: exibir até 2 linhas com "Ver detalhes" como link clicável
- Separar ações: **clique no card** → abre detalhes | **botão "Agendar Agora"** → vai direto pro agendamento
- Adicionar indicador visual de "toque para ver mais" (ícone de seta ou texto sutil)

### 2. Modal/Sheet de Detalhes do Serviço

Criar componente `src/components/servicos/ServicoDetalhesPublico.tsx`:
- Usar `Sheet` (drawer) no mobile e `Dialog` no desktop para não sair do fluxo
- Conteúdo:
  - Imagem principal em tamanho maior
  - Galeria de imagens adicionais (campo `imagens_adicionais` já existe na tabela)
  - Nome, descrição completa (sem truncar), duração, preço destacado
  - Avaliações do serviço (se houver)
  - Botão "Agendar Este Serviço" que seleciona o serviço e avança no wizard

### 3. Alterações em AgendamentoPublico.tsx

- No `onClick` do card: abrir o modal de detalhes (em vez de selecionar direto)
- No `onClick` do botão "Agendar Agora": manter comportamento atual (seleciona e avança)
- Adicionar state `servicoDetalhes` para controlar qual serviço está com detalhes abertos

### Arquivos

- **Novo**: `src/components/servicos/ServicoDetalhesPublico.tsx`
- **Editado**: `src/pages/AgendamentoPublico.tsx` (card redesign + integração do modal)

