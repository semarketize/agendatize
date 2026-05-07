import { useState, useMemo } from "react";
import { Calendar, DollarSign, Users, TrendingUp, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDashboardMetrics } from "@/hooks/useDashboardMetrics";
import { formatCurrency } from "@/utils/dateUtils";
import CalendarioMensal from "@/components/dashboard/CalendarioMensal";
import NovoAgendamentoModal from "@/components/dashboard/NovoAgendamentoModal";
import { useAuth } from "@/contexts/AuthContext";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

export default function Dashboard() {
  const { user } = useAuth();
  const { data: metrics } = useDashboardMetrics();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>();

  const firstName = useMemo(() => {
    const name = user?.user_metadata?.full_name || "";
    return name.split(" ")[0] || "Usuário";
  }, [user]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "Bom dia";
    if (h < 18) return "Boa tarde";
    return "Boa noite";
  }, []);

  const cards = [
    { title: "Agendamentos Hoje", value: metrics?.agendamentosHoje?.toString() || "0", icon: Calendar, gradient: "from-primary to-primary/70" },
    { title: "Faturamento Mensal", value: metrics ? formatCurrency(metrics.faturamento) : "R$ 0,00", icon: DollarSign, gradient: "from-success to-emerald-500" },
    { title: "Total de Clientes", value: metrics?.totalClientes?.toString() || "0", icon: Users, gradient: "from-secondary to-secondary/70" },
    { title: "Taxa de Conclusão", value: `${metrics?.taxaConclusao || 0}%`, icon: TrendingUp, gradient: "from-warning to-amber-500" },
  ];

  const handleDayClick = (date: Date) => {
    setSelectedDate(date);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
          {greeting}, {firstName}! <Sparkles className="h-5 w-5 text-warning" />
        </h1>
        <p className="text-sm text-muted-foreground mt-0.5 capitalize">
          {format(new Date(), "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((m) => (
          <Card key={m.title} className="border-0 shadow-md hover:shadow-lg transition-all duration-300 hover:-translate-y-0.5">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{m.title}</CardTitle>
              <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${m.gradient} flex items-center justify-center shadow-sm`}>
                <m.icon className="h-5 w-5 text-white" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">{m.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-0 shadow-md">
        <CardHeader>
          <CardTitle className="text-lg">Calendário de Agendamentos</CardTitle>
        </CardHeader>
        <CardContent>
          <CalendarioMensal
            onDayClick={handleDayClick}
            onAgendamentoClick={(ag) => console.log("edit", ag)}
          />
        </CardContent>
      </Card>

      <NovoAgendamentoModal open={modalOpen} onOpenChange={setModalOpen} selectedDate={selectedDate} />
    </div>
  );
}
