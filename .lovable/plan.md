

# Configurar CORS nas Edge Functions

## O que será feito

Restringir o header `Access-Control-Allow-Origin` nas duas Edge Functions (`generate-description` e `admin-manage-user`) para aceitar apenas os domínios da sua aplicação, em vez de `*` (qualquer site).

## Domínios permitidos

- `https://bloom-calendar-app.lovable.app` (site publicado)
- `https://id-preview--f6de869f-a47c-41e2-ab17-7c7b436fd803.lovable.app` (preview)
- `http://localhost:8080` (desenvolvimento local)

## Mudanças

### 1. `supabase/functions/generate-description/index.ts`

Substituir `"Access-Control-Allow-Origin": "*"` por uma função que verifica se a `Origin` da requisição está na lista de domínios permitidos e retorna apenas essa origin no header. Se a origin não for reconhecida, a resposta não incluirá o header, bloqueando o acesso via navegador.

### 2. `supabase/functions/admin-manage-user/index.ts`

Mesma alteração: verificar a origin contra a lista de domínios permitidos.

### Padrão de código

```typescript
const ALLOWED_ORIGINS = [
  "https://bloom-calendar-app.lovable.app",
  "https://id-preview--f6de869f-a47c-41e2-ab17-7c7b436fd803.lovable.app",
  "http://localhost:8080",
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get("Origin") || "";
  const allowedOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : "";
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, ...",
    "Vary": "Origin",
  };
}
```

### Arquivos editados
- `supabase/functions/generate-description/index.ts`
- `supabase/functions/admin-manage-user/index.ts`

