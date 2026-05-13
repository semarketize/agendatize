import { useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { motion } from "framer-motion";
import {
  CalendarCheck,
  BarChart3,
  Users,
  Tag,
  Store,
  FileText,
  ArrowRight,
  CheckCircle2,
  Settings,
  Zap,
} from "lucide-react";
import logoAgendatize from "@/assets/logo_agendatize.png";

const features = [
  { icon: CalendarCheck, title: "Agendamento Online", desc: "Seus clientes agendam 24h pelo link da sua loja pública." },
  { icon: BarChart3, title: "Dashboard Inteligente", desc: "Visualize métricas, faturamento e agenda do dia em tempo real." },
  { icon: Users, title: "Gestão de Profissionais", desc: "Cadastre sua equipe com horários e comissões individuais." },
  { icon: Tag, title: "Cupons de Desconto", desc: "Crie promoções com cupons percentuais ou de valor fixo." },
  { icon: Store, title: "Loja Pública", desc: "Página personalizada com seus serviços, horários e marca." },
  { icon: FileText, title: "Relatórios Completos", desc: "Exporte dados de agendamentos, faturamento e desempenho." },
];

const steps = [
  { num: "1", icon: CheckCircle2, title: "Cadastre-se grátis", desc: "Crie sua conta em segundos e acesse o painel." },
  { num: "2", icon: Settings, title: "Configure sua agenda", desc: "Adicione serviços, profissionais e horários de atendimento." },
  { num: "3", icon: Zap, title: "Receba agendamentos", desc: "Compartilhe seu link e comece a receber clientes online." },
];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (i: number) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.5 } }),
};

export default function LandingPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && user) navigate("/dashboard", { replace: true });
  }, [user, loading, navigate]);

  if (loading) return null;

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <img src={logoAgendatize} alt="Agendatize" className="h-9 object-contain" />
          <div className="flex items-center gap-3">
            <Button variant="ghost" asChild>
              <Link to="/auth">Entrar</Link>
            </Button>
            <Button asChild className="bg-green-600 hover:bg-green-700 text-white">
              <a href="https://wa.me/5575992794737?text=Ol%C3%A1%2C%20gostaria%20de%20criar%20uma%20conta%20no%20Agendatize!" target="_blank" rel="noopener noreferrer">
                📱 Criar conta
              </a>
            </Button>
          </div>
        </div>
      </header>

      <main>
      {/* Hero */}
      <section className="relative overflow-hidden py-20 md:py-32">
        <div className="absolute inset-0 agendatize-bg opacity-60" />
        <div className="relative mx-auto max-w-6xl px-4 text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="text-4xl font-extrabold tracking-tight text-foreground sm:text-5xl md:text-6xl"
          >
            Agende. Organize.{" "}
            <span className="bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
              Cresça.
            </span>
          </motion.h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.6 }}
            className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground md:text-xl"
          >
            O Agendatize é a plataforma completa para prestadores de serviço gerenciarem
            agendamentos, equipe e faturamento — tudo em um só lugar.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4, duration: 0.6 }}
            className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center"
          >
            <Button size="lg" asChild className="bg-green-600 hover:bg-green-700 text-white text-base px-8">
              <a href="https://wa.me/5575992794737?text=Ol%C3%A1%2C%20gostaria%20de%20criar%20uma%20conta%20no%20Agendatize!" target="_blank" rel="noopener noreferrer">
                Comece agora via WhatsApp <ArrowRight className="ml-2 h-5 w-5" />
              </a>
            </Button>
            <Button size="lg" variant="outline" asChild className="text-base">
              <a href="#funcionalidades">Ver funcionalidades</a>
            </Button>
          </motion.div>
        </div>
      </section>

      {/* Features */}
      <section id="funcionalidades" className="py-20 md:py-28">
        <div className="mx-auto max-w-6xl px-4">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-foreground md:text-4xl">Tudo que você precisa</h2>
            <p className="mt-3 text-muted-foreground text-lg">
              Funcionalidades pensadas para simplificar sua rotina.
            </p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((f, i) => (
              <motion.div
                key={f.title}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true, margin: "-40px" }}
                variants={fadeUp}
              >
                <Card className="h-full border-border/60 hover:shadow-lg transition-shadow">
                  <CardContent className="p-6 flex flex-col gap-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                      <f.icon className="h-6 w-6 text-primary" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground">{f.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{f.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-20 md:py-28 agendatize-bg">
        <div className="mx-auto max-w-4xl px-4">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-foreground md:text-4xl">Como funciona</h2>
            <p className="mt-3 text-muted-foreground text-lg">Três passos para transformar sua agenda.</p>
          </div>
          <div className="grid gap-8 md:grid-cols-3">
            {steps.map((s, i) => (
              <motion.div
                key={s.num}
                custom={i}
                initial="hidden"
                whileInView="visible"
                viewport={{ once: true }}
                variants={fadeUp}
                className="text-center flex flex-col items-center gap-4"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground text-xl font-bold shadow-md">
                  {s.num}
                </div>
                <h3 className="text-lg font-semibold text-foreground">{s.title}</h3>
                <p className="text-sm text-muted-foreground">{s.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-20 md:py-28">
        <div className="mx-auto max-w-3xl px-4 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="rounded-2xl bg-gradient-to-br from-primary to-secondary p-10 md:p-16 shadow-xl"
          >
            <h2 className="text-3xl font-bold text-primary-foreground md:text-4xl">
              Pronto para organizar sua agenda?
            </h2>
            <p className="mt-4 text-primary-foreground/80 text-lg">
              Fale conosco no WhatsApp e crie sua conta agora mesmo.
            </p>
            <Button
              size="lg"
              variant="secondary"
              asChild
              className="mt-8 text-base px-8 bg-background text-foreground hover:bg-background/90"
            >
              <a href="https://wa.me/5575992794737?text=Ol%C3%A1%2C%20gostaria%20de%20criar%20uma%20conta%20no%20Agendatize!" target="_blank" rel="noopener noreferrer">
                Falar no WhatsApp <ArrowRight className="ml-2 h-5 w-5" />
              </a>
            </Button>
          </motion.div>
        </div>
      </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/50 py-8">
        <div className="mx-auto max-w-6xl px-4 flex flex-col items-center gap-4 sm:flex-row sm:justify-between">
          <img src={logoAgendatize} alt="Agendatize" className="h-7 object-contain opacity-70" />
          <p className="text-sm text-muted-foreground">
            © {new Date().getFullYear()} Agendatize. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
