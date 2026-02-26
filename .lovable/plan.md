

# Confirmação via WhatsApp + Onboarding de novos usuários

## 1. Botão WhatsApp na página de confirmação (`AgendamentoConfirmado.tsx`)
- Trocar o texto de "Enviar mensagem no WhatsApp" para **"Confirmar Agendamento no WhatsApp"**
- Substituir o ícone `MessageCircle` por um SVG inline da logo oficial do WhatsApp (ícone reconhecível)
- Manter a cor verde `#25D366` e o comportamento existente

## 2. Onboarding para novos usuários

### Novo arquivo: `src/pages/Onboarding.tsx`
Wizard multi-step com 3 etapas:

**Etapa 1 - Dados do Negócio:**
- Nome do negócio (obrigatório)
- Descrição (opcional)
- Logo (upload opcional)

**Etapa 2 - Contato:**
- WhatsApp (obrigatório - destacar importância para confirmação de agendamentos)
- Endereço (opcional)
- Instagram / Facebook (opcional)

**Etapa 3 - Aparência:**
- Cor primária (color picker)
- Preview visual com a cor escolhida

Ao finalizar: salva tudo no `profiles`, cria os horários padrão em `configuracao_horario` (seg-sex 08:00-18:00), e redireciona para `/dashboard`.

### Lógica de redirecionamento (`AppLayout.tsx`)
- Ao carregar, verificar se `profiles.nome_negocio` está preenchido para o usuário logado
- Se vazio/null, redirecionar para `/onboarding`
- Isso garante que todo novo usuário passe pelo onboarding antes de usar o app

### Rota (`App.tsx`)
- Adicionar rota `/onboarding` fora do `AppLayout` (sem sidebar)

### Arquivos afetados:
- `src/pages/AgendamentoConfirmado.tsx` - botão WhatsApp
- `src/pages/Onboarding.tsx` - novo arquivo
- `src/App.tsx` - nova rota
- `src/components/AppLayout.tsx` - verificação de onboarding completo

