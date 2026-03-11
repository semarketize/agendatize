

# Landing Page Institucional — Rota `/`

## Objetivo
Criar uma página de vendas/institucional na rota `/` que apresente o Agendatize, seus benefícios e funcionalidades, com CTAs para cadastro e login.

## Estrutura da Página

A landing page terá as seguintes seções, todas em um único arquivo `src/pages/LandingPage.tsx`:

1. **Header/Navbar** — Logo + botões "Entrar" e "Criar conta" (links para `/auth`)
2. **Hero** — Título impactante, subtítulo, CTA principal ("Comece grátis"), ilustração com gradiente
3. **Funcionalidades** — Grid de 6 cards com ícones Lucide: agendamento online, dashboard, profissionais, cupons, loja pública, relatórios
4. **Como funciona** — 3 passos numerados (Cadastre-se → Configure → Receba agendamentos)
5. **CTA final** — Seção com gradiente e botão para cadastro
6. **Footer** — Copyright, links básicos

## Alterações

| Arquivo | Mudança |
|---|---|
| `src/pages/LandingPage.tsx` | **Novo** — Componente completo da landing |
| `src/App.tsx` | Alterar rota `/` de redirect para `<LandingPage />` |

## Detalhes Técnicos
- Usa o mesmo design system (cores primary/secondary, `agendatize-bg`, cards, buttons)
- Logo existente `logo_agendatize.png`
- Responsivo (mobile-first com Tailwind)
- Animações sutis com framer-motion (já instalado)
- Se o usuário estiver logado, redireciona para `/dashboard`

