# Melhorias de Conversão na Página de Agendamento

## Diagnóstico do Fluxo Atual

O wizard tem 5 etapas (Serviço → Profissional → Data/Hora → Dados → Confirmar). As principais barreiras de conversão identificadas:

1. **Pular profissional quando há só 1 ou nenhum** — etapa desnecessária causa abandono
2. **Calendário não mostra feedback visual de disponibilidade** — usuário clica em datas sem saber se tem horário
3. **Formulário de dados pede tudo de uma vez** — parece pesado, campo de observações e cupom distraem
4. **Sem indicador de progresso textual** ("Etapa 2 de 5")
5. **Sem resumo flutuante** — usuário esquece o que escolheu
6. **Botão de confirmar não transmite urgência/segurança**
7. **Sem auto-advance** — após selecionar serviço/profissional, precisa clicar "Continuar" manualmente

## Melhorias Propostas

### 1. Auto-advance inteligente

Quando o usuário seleciona um serviço e clica "Agendar Agora", já avança. Adicionar auto-advance também ao selecionar profissional (após 400ms de delay visual para feedback). Se houver apenas 1 profissional ou nenhum, pular a etapa 1 automaticamente.

### 2. Indicadores de disponibilidade no calendário

Adicionar dots coloridos nos dias do calendário que têm horários disponíveis. Pré-calcular slots para os próximos 7 dias ao carregar a etapa e mostrar:

- Verde = muitos horários
- Amarelo = poucos horários  
- Sem dot = sem horário

### 3. Resumo flutuante compacto (sticky)

Uma barra fina fixada no topo do conteúdo mostrando: "Corte Masculino · João · 15 Abr 14:00 · R$45" — cresce conforme o usuário avança nas etapas. Dá confiança e contexto.

### 4. Formulário simplificado com campos inteligentes

- Nome e telefone em destaque (obrigatórios)
- Email, observações e cupom em seção colapsável "Mais opções" — reduz carga visual
- Máscara de telefone já aplicada (já existe)

### 5. Contador de etapa textual

Adicionar "Etapa 2 de 5" abaixo do stepper visual para reforçar progresso.

### 7. Animação de sucesso na seleção

Ao selecionar um item (serviço, profissional, horário), aplicar um micro-feedback visual (scale bounce + checkmark) antes de avançar.

## Alterações por Arquivo


| Arquivo                            | Mudança                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/pages/AgendamentoPublico.tsx` | Auto-advance ao selecionar profissional; pular etapa profissional se não aplicável; resumo flutuante sticky; reorganizar step 3 com seção colapsável para campos opcionais; adicionar texto "Etapa X de Y"; melhorar botão de confirmação com texto de confiança; micro-animações de seleção |
| `src/components/ui/calendar.tsx`   | Adicionar suporte a `modifiers` para renderizar dots de disponibilidade em dias específicos                                                                                                                                                                                                  |


## Impacto Esperado

- Redução de 1 etapa para lojas com 0-1 profissionais (maioria dos pequenos negócios)
- Menos fricção no formulário com campos opcionais ocultos
- Mais confiança com resumo visível e texto de segurança
- Feedback imediato reduz sensação de "formulário longo"