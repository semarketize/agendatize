

# Redesign da Página de Agendamento Público

## Objetivo
Replicar o layout das imagens de referência, mantendo toda a lógica existente (slots, cupons, bloqueio, etc.) mas redesenhando completamente a UI.

---

## Mudanças Visuais Principais

### 1. Header com Banner + Card do Prestador
- Banner/capa do prestador no topo (imagem `capa_url` do perfil, ou gradiente padrão com a cor primária)
- Card flutuante sobrepondo o banner com: logo (avatar arredondado com badge de status verde), nome do negócio, badge de categoria, botão "Ver Mais" (abre info extra)

### 2. Stepper com Ícones (5 passos)
- 5 etapas: Serviço → Profissional → Data & Hora → Seus Dados → Confirmar
- Cada etapa com ícone (Scissors, User, CalendarIcon, ClipboardList, CheckCircle2)
- Linha conectora entre os passos, preenchida conforme progresso
- Labels abaixo dos ícones

### 3. Cards de Serviço Redesenhados
- Cards maiores com imagem de capa grande (aspect-ratio, rounded-2xl, object-cover)
- Título em destaque abaixo da imagem
- Descrição truncada (line-clamp-2)
- Área inferior com ícone de relógio + duração e valor em destaque (cor primária, font-bold)
- Badge "Disponível para agendamento" em verde
- Botão "Agendar Agora — Reserve seu horário" grande com ícone de calendário
- Link "Ver detalhes completos" abaixo do botão
- Grid responsivo: 1 coluna mobile, 2 colunas desktop

### 4. Fundo e Container
- `bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50` no fundo
- Container `max-w-4xl mx-auto` com padding generoso
- Cards com `rounded-2xl shadow-xl bg-white`

### 5. Botão WhatsApp Flutuante
- Se o prestador tiver `whatsapp` no perfil, mostrar FAB verde no canto inferior direito

### 6. Passo de Confirmação Separado (step 4)
- Atual step 3 (dados do cliente) vira step 3
- Novo step 4: resumo final + botão confirmar (tela de revisão antes de enviar)

### 7. Hover e Animações
- Cards com `hover:shadow-lg hover:scale-[1.02] transition-all duration-200`
- Transições suaves entre passos (já existem via framer-motion)

---

## Arquivos Editados
- `src/pages/AgendamentoPublico.tsx` — redesign completo da UI (sem alterar lógica de negócio)

## Nenhum arquivo novo necessário
Toda a mudança é puramente visual no mesmo componente.

