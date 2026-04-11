

# Adicionar Security Headers

## O que são Security Headers

São cabeçalhos HTTP que instruem o navegador a aplicar proteções extras contra ataques como XSS, clickjacking e injeção de conteúdo. Sua aplicação atualmente não possui nenhum configurado.

## Abordagem

Como a aplicação é hospedada na Lovable (estática), não temos controle sobre os headers HTTP do servidor de hospedagem. A solução é aplicar os headers possíveis via **meta tags no `index.html`** e adicionar headers nas **Edge Functions**.

### 1. `index.html` — Meta tags de segurança

Adicionar no `<head>`:

- **Content-Security-Policy** — Restringe de onde scripts, estilos e imagens podem ser carregados, prevenindo XSS
- **X-Content-Type-Options** — Não é possível via meta tag (apenas HTTP header)
- **Referrer-Policy** — Controla quais informações de referência são enviadas

```html
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://*.supabase.co https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://ai.gateway.lovable.dev; frame-ancestors 'none';">
<meta name="referrer" content="strict-origin-when-cross-origin">
```

### 2. Edge Functions — Headers HTTP de segurança

Adicionar aos responses de `generate-description` e `admin-manage-user`:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Strict-Transport-Security: max-age=31536000; includeSubDomains`
- `Referrer-Policy: strict-origin-when-cross-origin`

### Arquivos editados
- `index.html`
- `supabase/functions/generate-description/index.ts`
- `supabase/functions/admin-manage-user/index.ts`

### Nota importante
O CSP será configurado de forma permissiva o suficiente para não quebrar funcionalidades existentes (Supabase, fontes do Google, imagens do R2/Storage, gateway de IA). Se algo parar de funcionar após a implementação, ajustaremos as diretivas.

