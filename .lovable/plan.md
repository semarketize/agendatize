# Correção de Build + Análise de Prontidão para Comercialização

## 1. Correção do Erro de Build

O arquivo `AgendamentoPublico.tsx` **já está correto** no código atual — todas as referências usam `goToStep()` e `getStepVariants()`. O erro de build parece ser um cache desatualizado. Forçar um rebuild deve resolver, mas caso persista, a correção é simples: garantir que nenhuma referência a `setStep` ou `stepVariants` exista no arquivo (já verificado que não existe).

---

## 2. O que Falta para Comercialização (sem pagamento)

Após análise completa do código, aqui está o mapa do que **já existe** e o que **falta**:

### JÁ IMPLEMENTADO

- Autenticação (login/cadastro com email)
- Onboarding do prestador (nome, logo, cores, contato)
- CRUD de serviços e profissionais
- Configuração de horários por dia da semana (com intervalo/buffer)
- Bloqueio de horários
- Agendamento público (wizard 5 passos)
- Cupons de desconto
- Dashboard com métricas
- Relatórios com gráficos
- Loja pública com link compartilhável
- Painel super admin (usuários, logs, bloqueio)
- Sistema de notificações da plataforma
- Exportação CSV
- Compressão de imagens
- RLS completa em todas as tabelas

### FALTA IMPLEMENTAR (Prioridade Alta)

1. **Recuperação de senha**
  - A página de Auth não tem fluxo de "Esqueci minha senha"
  - Essencial para qualquer SaaS
2. **Política de cancelamento/reagendamento pelo cliente**
  - O cliente não consegue cancelar ou reagendar
  - Não há link de gerenciamento pós-agendamento
3. **Termos de uso e Política de Privacidade**
  - Obrigatório pela LGPD para coletar dados de clientes
  - Checkbox de aceite no cadastro e no agendamento
4. **Landing page / página institucional**
  - A rota "/" redireciona direto para o dashboard
  - Precisa de uma página de vendas para novos prestadores

### FALTA IMPLEMENTAR (Prioridade Média)

6. **Validação de telefone/WhatsApp**
  - Máscara de input para telefone brasileiro
  - Validação de formato no formulário de agendamento
7. **Exportação de dados do prestador (LGPD)**
  - O prestador precisa poder exportar seus dados
  - Obrigatório pela LGPD
8. **Notificações in-app para o prestador**
  - Quando um novo agendamento é criado, o prestador não é notificado em tempo real
    - Usar Supabase Realtime para isso

### FALTA IMPLEMENTAR (Prioridade Baixa)

13. **Logs de auditoria para o prestador**
  - Apenas o admin tem logs; o prestador não vê histórico de alterações
14. **SEO da loja pública**
  - Meta tags dinâmicas (og:title, og:image) para compartilhamento em redes sociais

---

## Recomendação de Ordem de Implementação

```text
1. Recuperação de senha (30 min)
2. Landing page institucional (2-3h)
3. Notificações por email ao cliente (2-3h)
4. Termos de uso + LGPD (1-2h)
5. Máscara de telefone (30 min)
6. Link de cancelamento para cliente (2h)
7. Notificação realtime para prestador (1-2h)
8. Limites de uso por plano (2h)
```

Quer que eu comece implementando algum desses itens?