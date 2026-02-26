

# Adicionar botão "Novo Agendamento" na página de Agendamentos

## O que fazer
Importar e usar o `NovoAgendamentoModal` já existente (`src/components/dashboard/NovoAgendamentoModal.tsx`) dentro da página `Agendamentos.tsx`, adicionando um botão "+ Novo Agendamento" no header.

## Alteração em `src/pages/Agendamentos.tsx`
1. Importar `NovoAgendamentoModal` e o ícone `Plus` do lucide-react
2. Adicionar estado `modalOpen` para controlar abertura do modal
3. Adicionar botão "+ Novo Agendamento" ao lado do título `<h1>`
4. Renderizar `<NovoAgendamentoModal open={modalOpen} onOpenChange={setModalOpen} />` no JSX

Nenhum arquivo novo necessário -- o modal já existe e funciona.

