import { useState } from "react";
import { Calendar, DollarSign, Users, TrendingUp, Shield, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useDashboardMetrics } from "@/hooks/useDashboardMetrics";
import { useAdminCheck } from "@/hooks/useAdminCheck";
import { formatCurrency } from "@/utils/dateUtils";
import CalendarioMensal from "@/components/dashboard/CalendarioMensal";
import NovoAgendamentoModal from "@/components/dashboard/NovoAgendamentoModal";
import { useNavigate } from "react-router-dom";

export default function Dashboard() {
  const { data: metrics } = useDashboardMetrics();
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>();
  const { isAdmin } = useAdminCheck();
  const navigate = useNavigate();

  const cards = [
    { title: "Agendamentos Hoje", value: metrics?.agendamentosHoje?.toString() || "0", icon: Calendar, gradient: "from-primary to-secondary" },
    { title: "Faturamento Mensal", value: metrics ? formatCurrency(metrics.faturamento) : "R$ 0,00", icon: DollarSign, gradient: "from-success to-emerald-400" },
    { title: "Total de Clientes", value: metrics?.totalClientes?.toString() || "0", icon: Users, gradient: "from-purple-500 to-pink-500" },
    { title: "Taxa de Conclusão", value: `${metrics?.taxaConclusao || 0}%`, icon: TrendingUp, gradient: "from-warning to-orange-400" },
  ];

  const handleDayClick = (date: Date) => {
    setSelectedDate(date);
    setModalOpen(true);
  };

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>

      {isAdmin && (
        <Card className="border-primary/20 bg-primary/5 shadow-lg cursor-pointer hover:shadow-xl transition-shadow" onClick={() => navigate("/admin")}>
          <CardContent className="flex items-center justify-between p-5">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center">
                <Shield className="h-5 w-5 text-primary-foreground" />
              </div>
              <div>
                <p className="font-bold text-foreground">Painel Super Administrativo</p>
                <p className="text-sm text-muted-foreground">Gerencie usuários, lojas e veja relatórios globais</p>
              </div>
            </div>
            <Button variant="ghost" size="icon">
              <ArrowRight className="h-5 w-5 text-primary" />
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((m) => (
          <Card key={m.title} className="border-0 shadow-lg hover:shadow-xl transition-shadow duration-200">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{m.title}</CardTitle>
              <div className={`h-10 w-10 rounded-xl bg-gradient-to-br ${m.gradient} flex items-center justify-center`}>
                <m.icon className="h-5 w-5 text-white" />
              </div>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-foreground">{m.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="border-0 shadow-lg">
        <CardHeader>
          <CardTitle>Calendário de Agendamentos</CardTitle>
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
