

# Agendatize - Sistema de Agendamento Online SaaS

## Visão Geral
Sistema SaaS multi-tenant para salões de beleza, clínicas estéticas e prestadores de serviços. Cada prestador terá painel administrativo privado e loja pública para clientes agendarem serviços online.

## Fase 1 — Fundação (Backend + Auth + Layout)
1. **Ativar Lovable Cloud** com banco de dados, autenticação e storage
2. **Criar tabelas do banco**: profiles (dados do negócio), servicos, profissionais, configuracao_horario, bloqueio_horario, agendamentos, cupons, loja_publica — com RLS adequado e tabela separada para roles (admin/user)
3. **Configurar autenticação** com login por email/senha e Google
4. **Criar storage buckets** para logos, imagens de serviços e fotos de profissionais (com compressão automática no upload)
5. **Criar layout principal** com sidebar responsiva (logo Agendatize, 6 itens de menu, card de perfil, ações rápidas), drawer no mobile, background gradiente slate→blue→indigo
6. **Copiar logo** do app para o projeto

## Fase 2 — Páginas Administrativas (CRUD)
7. **Dashboard**: 4 cards de métricas (agendamentos hoje, faturamento mensal, total clientes, taxa de conclusão) + calendário mensal interativo com agendamentos coloridos por serviço + modal para criar novo agendamento
8. **Página Serviços**: grid de cards com imagem/nome/preço/duração + modal CRUD com upload de imagem (compressão automática com toast visual), contador de caracteres colorido na descrição (max 200), botão "Gerar com IA" usando Lovable AI
9. **Página Profissionais**: grid de cards com foto/nome/comissão + modal CRUD com tipo de pagamento (fixo/percentual), multi-select de serviços vinculados, upload de foto
10. **Página Agendamentos**: filtros avançados (data, status, serviço, profissional) + grid de cards com badges de status coloridos + botões de ação (WhatsApp, confirmar, concluir, cancelar) + modal de agenda completa (timeline)

## Fase 3 — Configurações e Relatórios
11. **Configurações - Tab Perfil**: upload logo, nome do negócio, descrição, cor primária, endereço, WhatsApp, redes sociais
12. **Configurações - Tab Horários**: 7 cards (dom-sáb) com switch ativo/inativo, horários início/fim, intervalo de almoço, tempo buffer
13. **Configurações - Tab Cupons**: tabela de cupons + modal CRUD (código, tipo desconto, valor, validade, usos máximos)
14. **Configurações - Tab Loja Pública**: link da loja, botão copiar, botão publicar (agrega dados de todas entidades em loja_publica), switch ativa/inativa
15. **Configurações - Tab Diagnóstico**: checklist de setup (serviços, horários, profissionais, loja) com status verde/vermelho
16. **Página Relatórios**: seletor de período + 4 KPIs com comparação + 4 gráficos Recharts (receita, serviços, profissionais, dias da semana) + exportar PDF

## Fase 4 — Loja Pública e Agendamento Online
17. **Página de agendamento público** (multi-step sem sidebar): header com logo/nome do prestador na cor primária, indicador de progresso de 6 etapas
18. **Step 1 - Serviço**: grid de cards com imagem/nome/preço, modal de detalhes com carousel de imagens
19. **Step 2 - Profissional**: cards de profissionais + opção "Sem Preferência"
20. **Step 3 - Data/Hora**: calendário inline + cálculo inteligente de slots disponíveis (considera horários, intervalos, buffer, agendamentos existentes, bloqueios)
21. **Step 4 - Dados do Cliente**: formulário (nome, telefone, email, observações) + campo cupom com validação e recálculo + resumo lateral
22. **Step 5 - Confirmação**: resumo completo com botão confirmar
23. **Step 6 - Sucesso**: animação confetti, detalhes do agendamento, botões (adicionar ao calendário .ics, enviar WhatsApp, novo agendamento)
24. **Página LojaPreview**: idêntica ao agendamento público mas com banner de preview no topo

## Fase 5 — Componentes Globais e Polimento
25. **OnboardingWidget**: widget fixo no canto inferior direito com 4 tarefas, barra de progresso, links diretos, minimizável, desaparece ao completar 100%
26. **FloatingWhatsAppButton**: botão circular verde com pulse nas páginas públicas
27. **Edge function para IA**: gerar/melhorar descrições de serviços com Lovable AI (limite 200 chars, texto persuasivo em português)
28. **Responsividade completa**: sidebar drawer no mobile, grids adaptativos, modais fullscreen no mobile
29. **Testes e ajustes finais**: fluxo completo de agendamento, cálculo de horários, validação de cupons

## Design System
- **Cores**: primária #3b82f6, secundária #6366f1, sucesso #10b981, erro #ef4444
- **Gradientes**: blue→indigo (botões), green→emerald (sucesso), purple→pink (IA)
- **Cards**: rounded-2xl, shadow-xl, hover:scale-102
- **Animações**: fade-in, slide-up, transições 200ms
- **Background**: gradient slate-50→blue-50→indigo-50

