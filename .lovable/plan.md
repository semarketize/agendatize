

# Upload de Múltiplas Imagens por Serviço (máx. 5)

## O que muda

- O modal de criação/edição de serviço passa a permitir upload de até 5 imagens (1 principal + 4 adicionais)
- As imagens adicionais são salvas no campo `imagens_adicionais` (já existe na tabela `servicos`)
- Na página de detalhes do serviço, as imagens aparecem como carrossel/banner (componente já existente `ServicoDetalhesPublico.tsx` já suporta galeria)

## Detalhes Técnicos

### Alterações em `src/components/servicos/ServicoModal.tsx`

- Adicionar state `imagensAdicionais: string[]` inicializado com `servico?.imagens_adicionais || []`
- Após a área de upload da imagem principal, adicionar seção "Imagens adicionais" com:
  - Grid de thumbnails das imagens já enviadas (com botão X para remover cada uma)
  - Botão "Adicionar imagem" que abre file input (desabilitado quando total = 5)
  - Contador visual: "X de 5 imagens"
- Nova função `handleAdditionalImageUpload` que faz upload para o bucket `servicos` e adiciona a URL ao array
- Nova função `removeAdditionalImage` que remove do array e opcionalmente deleta do storage
- No `handleSave`: incluir `imagens_adicionais: imagensAdicionais` no payload
- Contar imagem principal + adicionais para o limite de 5

### Arquivos

- **Editado**: `src/components/servicos/ServicoModal.tsx` (upload múltiplo + gestão de imagens)
- Nenhuma migração necessária (`imagens_adicionais text[]` já existe na tabela)
- `ServicoDetalhesPublico.tsx` já renderiza galeria com `imagens_adicionais` -- nenhuma alteração necessária

