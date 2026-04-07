

# O que falta para uso em produção (essencial)

Analisando o sistema atual, identifiquei **3 itens críticos** sem os quais o sistema não pode ir ao ar com segurança:

---

## 1. Redirecionamento de rotas protegidas

**Problema**: O `AppLayout` não redireciona usuários não autenticados para `/auth`. Se alguém acessar `/dashboard` sem login, verá uma tela vazia ou com erros.

**Solução**: Adicionar `if (!user) return <Navigate to="/auth" replace />;` no `AppLayout`, logo após o loading.

| Arquivo | Mudança |
|---|---|
| `src/components/AppLayout.tsx` | Adicionar redirect para `/auth` quando `!user` |

---

## 2. Proteção da rota `/onboarding`

**Problema**: A rota `/onboarding` é acessível sem login. Qualquer pessoa pode acessar e verá erros ao tentar salvar sem `user.id`.

**Solução**: Verificar autenticação no `Onboarding.tsx` e redirecionar para `/auth` se não logado.

| Arquivo | Mudança |
|---|---|
| `src/pages/Onboarding.tsx` | Adicionar guard de autenticação |

---

## 3. Loja pública mostrando dados em tempo real do banco

**Problema**: A `loja_publica` usa um snapshot JSON dos agendamentos. Quando um cliente agenda, o snapshot não é atualizado automaticamente — o próximo cliente pode agendar no mesmo horário, causando conflito.

**Solução**: No `AgendamentoPublico.tsx`, ao verificar disponibilidade de horários, buscar agendamentos diretamente da tabela `agendamentos` (que já tem RLS pública para SELECT) em vez de confiar no snapshot `loja.agendamentos`.

| Arquivo | Mudança |
|---|---|
| `src/pages/AgendamentoPublico.tsx` | Buscar agendamentos em tempo real da tabela `agendamentos` ao calcular slots |

---

## Resumo

Esses 3 itens são **bloqueantes para produção**:
1. Sem o item 1, rotas internas ficam expostas
2. Sem o item 2, erros de runtime para visitantes
3. Sem o item 3, agendamentos duplos no mesmo horário

Tudo o mais (notificações por email, LGPD, etc.) é importante mas não impede o funcionamento básico do sistema.

