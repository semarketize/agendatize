

# Imagem de Banner na Loja de Agendamento

## Objetivo
Permitir que o prestador faça upload de uma imagem de banner que será exibida no topo da loja pública, substituindo o gradiente sólido atual.

## Alterações

### 1. Banco de dados
- Adicionar coluna `banner_url TEXT` na tabela `profiles`

### 2. Storage
- Criar bucket `banners` (público) ou reutilizar o bucket `logos` com path `{userId}/banner.jpg`
- Usar o bucket `logos` existente com path `{userId}/banner.jpg` (mais simples, já tem RLS configurado)

### 3. `src/components/configuracoes/PerfilTab.tsx`
- Adicionar campo `banner_url` ao `ProfileData`
- Adicionar seção de upload de banner abaixo da logo (área retangular clicável com aspect ratio ~3:1)
- Reutilizar `compressImage` com `maxSize=1200` para banners (maior que logo)
- Upload para `logos/{userId}/banner.jpg` no storage

### 4. `src/utils/lojaPublicaUtils.ts`
- O `sync_loja_publica` já copia todo o `profiles` para `prestador_info`, então `banner_url` será incluído automaticamente

### 5. `src/pages/AgendamentoPublico.tsx`
- No banner (linhas 604-616), verificar se `prestadorInfo.banner_url` existe
- Se sim: exibir a imagem como background com `object-cover` + overlay gradiente sutil para legibilidade
- Se não: manter o gradiente atual com formas decorativas

## Detalhes técnicos
- Compressão do banner: `maxSize=1400, quality=0.8` para boa qualidade em tela cheia
- CSS do banner com imagem: `background-image: url(...)`, `background-size: cover`, `background-position: center` + overlay `bg-black/30`
- Upload no mesmo bucket `logos` para evitar criar novo bucket e configurar RLS

