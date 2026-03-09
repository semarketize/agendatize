

# Bloquear/Desbloquear Usuários

## Resumo
Adicionar campo `bloqueado` na tabela `profiles`, com ações no painel admin para bloquear/desbloquear. Usuários bloqueados verão uma tela de conta suspensa ao fazer login e sua loja pública ficará indisponível.

---

## 1. Migração: campo `bloqueado` em `profiles`

```sql
ALTER TABLE public.profiles ADD COLUMN bloqueado boolean NOT NULL DEFAULT false;
ALTER TABLE public.profiles ADD COLUMN bloqueado_em timestamp with time zone;
ALTER TABLE public.profiles ADD COLUMN motivo_bloqueio text;
```

## 2. Edge Function `admin-manage-user`

Adicionar ações `block_user` e `unblock_user`:
- `block_user`: recebe `motivo` opcional, faz `UPDATE profiles SET bloqueado = true, bloqueado_em = now(), motivo_bloqueio = motivo WHERE id = target_user_id` + registra em `admin_logs`
- `unblock_user`: faz `UPDATE profiles SET bloqueado = false, bloqueado_em = null, motivo_bloqueio = null` + registra em `admin_logs`

## 3. `AppLayout.tsx` — Tela de conta bloqueada

Após buscar o perfil (já faz query em `profiles`), verificar `bloqueado`. Se `true`, renderizar tela de "Conta Suspensa" com mensagem e botão de sair, em vez do layout normal. Não redireciona para onboarding nem mostra sidebar.

## 4. `AgendamentoPublico.tsx` — Loja indisponível

Ao buscar `loja_publica`, também buscar `profiles.bloqueado` do prestador. Se bloqueado, mostrar mensagem "Esta loja está temporariamente indisponível" em vez do fluxo de agendamento.

## 5. `AdminUsuarios.tsx` — UI de bloqueio

- Adicionar coluna "Status" na tabela (Ativo/Bloqueado com badge colorido)
- Substituir botões de disable/enable (que usam ban do auth) por botões de Bloquear/Desbloquear com AlertDialog e campo opcional de motivo
- Buscar `bloqueado` do perfil para mostrar estado atual

## 6. `AdminUsuarioDetalhes.tsx` — Status no modal

Mostrar badge de "Bloqueado" com data e motivo quando aplicável.

---

## Arquivos editados
- `supabase/functions/admin-manage-user/index.ts`
- `src/components/AppLayout.tsx`
- `src/pages/AgendamentoPublico.tsx`
- `src/pages/admin/AdminUsuarios.tsx`
- `src/components/admin/AdminUsuarioDetalhes.tsx`

## Arquivos novos
- `supabase/migrations/` — adicionar campo `bloqueado`

