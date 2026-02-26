import { Calendar, DollarSign, Users, TrendingUp } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const metrics = [
  { title: "Agendamentos Hoje", value: "0", icon: Calendar, gradient: "from-primary to-secondary" },
  { title: "Faturamento Mensal", value: "R$ 0,00", icon: DollarSign, gradient: "from-success to-emerald-400" },
  { title: "Total de Clientes", value: "0", icon: Users, gradient: "from-purple-500 to-pink-500" },
  { title: "Taxa de Conclusão", value: "0%", icon: TrendingUp, gradient: "from-warning to-orange-400" },
];

export default function Dashboard() {
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m) => (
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
          <p className="text-muted-foreground">Calendário mensal será implementado na próxima fase.</p>
        </CardContent>
      </Card>
    </div>
  );
}
