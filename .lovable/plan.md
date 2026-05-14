## Diagnóstico

O erro não vem da senha nem do formulário de login. O app está chamando o backend com uma chave pública JWT inválida.

A causa provável está em `vite.config.ts`: foi adicionada uma chave fallback hardcoded, mas o payload dela está incorreto:

```text
iss atual: HS256
iss correto: supabase
```

Por isso o backend responde `Invalid API key` tanto no preview quanto na Vercel quando o build usa esse fallback ou quando a variável de ambiente fica ausente/incorreta.

O backend hospedado está saudável; então o problema é de configuração/build do frontend, não de indisponibilidade do banco/autenticação.

## Plano de correção

1. Remover o fallback incorreto em `vite.config.ts` e substituir pela chave pública correta já fornecida pelo projeto, ou preferencialmente fazer o build falhar claramente quando as variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` não existirem.
2. Garantir que o frontend use sempre uma única fonte confiável para:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_PUBLISHABLE_KEY`
   - `VITE_SUPABASE_PROJECT_ID`
3. Manter `src/integrations/supabase/client.ts` intacto, porque ele é arquivo gerado automaticamente.
4. Validar depois da alteração que a chave embutida no app tem `iss: supabase` e que o login deixa de retornar `Invalid API key`.
5. Orientar o redeploy na Vercel após a correção, porque o domínio customizado só receberá a nova configuração depois de um novo build.

## Observação importante

As variáveis na Vercel podem estar “corretas”, mas se o build estiver pegando um fallback hardcoded inválido ou uma variável com nome/valor antigo, o resultado final continua sendo a chave errada no JavaScript publicado.