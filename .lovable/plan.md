

# Fase 4 — Agendamento Público

## Visão Geral
Página pública acessível via `/agendamento-publico?prestador={id}` onde clientes (sem login) podem visualizar serviços, escolher profissional, data/hora e agendar online. A página lê dados da tabela `loja_publica` (já configurada com RLS pública para SELECT) e insere na tabela `agendamentos` (já tem policy pública para INSERT).

## Arquivos a criar

### 1. `src/pages/AgendamentoPublico.tsx`
Página principal com stepper de 4 etapas:
- **Step 1 — Serviço**: Grid de cards dos serviços ativos (imagem, nome, preço, duração). Seleciona um.
- **Step 2 — Profissional** (opcional): Cards dos profissionais que atendem o serviço selecionado (filtro via `servicos_ids`). Opção "Sem preferência".
- **Step 3 — Data e Horário**: Calendário (próximos 30 dias), gera slots disponíveis com base em `configuracao_horario`, bloqueios e agendamentos existentes. Respeita `tempo_buffer`.
- **Step 4 — Dados do Cliente**: Nome, telefone, email (opcional), observações, campo de cupom com validação. Resumo do agendamento. Botão "Confirmar Agendamento".

Lógica de disponibilidade:
- Busca dados da `loja_publica` (prestador_info, servicos, profissionais, configuracoes_horario_json, bloqueios_horario, agendamentos)
- Calcula slots livres: para cada dia, gera slots de acordo com horário de funcionamento, remove intervalos, remove slots ocupados por agendamentos existentes, remove slots dentro de bloqueios, aplica buffer entre agendamentos

Header com logo/nome do negócio do prestador, cor primária aplicada dinamicamente.

### 2. `src/pages/AgendamentoConfirmado.tsx`
Tela de sucesso pós-agendamento:
- Ícone de check animado
- Resumo: serviço, profissional, data/hora, valor
- Botão WhatsApp (se prestador tem whatsapp configurado)
- Botão "Agendar outro serviço"

### 3. Atualizar `src/App.tsx`
- Adicionar rotas públicas:
  - `/agendamento-publico` → `AgendamentoPublico`
  - `/agendamento-confirmado` → `AgendamentoConfirmado`
- Essas rotas ficam FORA do `AppLayout` (sem sidebar, sem auth)

## Lógica de Slots (dentro do componente)
```text
Para cada dia selecionado:
1. Verificar dia_semana no configuracao_horario → se inativo, sem slots
2. Gerar slots de horario_inicio até horario_fim com intervalo = duracao do serviço
3. Remover slots dentro do intervalo (intervalo_inicio → intervalo_fim)
4. Remover slots que colidem com agendamentos existentes (data_hora → data_fim)
5. Remover slots que colidem com bloqueios ativos
6. Aplicar buffer: slot_inicio >= agendamento_anterior.data_fim + buffer
```

## Cupom
- Campo de código no step 4
- Botão "Aplicar" busca cupom ativo na `loja_publica` (dados já agregados) ou diretamente via query pública na tabela `cupons`
- Se válido: calcula desconto (percentual ou fixo), mostra valor final
- Se inválido/expirado/esgotado: mostra erro

## Insert do Agendamento
- Usa `supabase.from("agendamentos").insert()` como anon (RLS permite INSERT público com validação de campos)
- Campos: prestador_id, servico_id, profissional_id, data_hora, data_fim, cliente_nome, cliente_telefone, cliente_email, observacoes, valor_final, valor_desconto, cupom_aplicado

## Sem mudanças no banco
- Todas as tabelas e policies necessárias já existem
- `agendamentos` já tem policy pública para INSERT
- `loja_publica` já tem policy pública para SELECT
- `cupons` já tem policy pública para SELECT (ativos)

## Design
- Responsivo mobile-first (clientes acessam pelo celular)
- Cor primária do prestador aplicada via CSS variables inline
- Sem necessidade de login do cliente
- Animações suaves com framer-motion nas transições de step

