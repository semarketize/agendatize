## Problema

Na pagina publica de agendamento, duas badges ("Agendamento Online" e a de duracao do servico) usam a cor padrao do sistema (azul) em vez das cores personalizadas da loja. Alem disso, o resumo do caminho (breadcrumb/summary) e o conteudo ficam colados no card do estabelecimento, sem respiro visual.

## Alteracoes

**Arquivo: `src/pages/AgendamentoPublico.tsx`**

1. **Badge "Agendamento Online"** (linha ~668): Aplicar `style={{ backgroundColor: corPrimaria + '15', color: corPrimaria, borderColor: corPrimaria + '30' }}` e remover `variant="secondary"` para que use as cores da loja.

2. **Badge de duracao do servico** (linha ~873): Mesmo tratamento — aplicar as cores da loja via inline style em vez de `variant="secondary"`.

3. **Espacamento entre card do estabelecimento e o conteudo abaixo**: Adicionar `mt-6` ou `mt-8` no container do sticky summary (linha ~724) e no container do stepper/conteudo principal, para criar respiro entre o card do perfil e o restante da pagina. Tambem ajustar o padding/margin do bloco que envolve o stepper e os steps.

Nenhuma alteracao em paginas administrativas ou banco de dados.
