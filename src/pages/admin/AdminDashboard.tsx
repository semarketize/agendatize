import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminMetrics } from "@/hooks/admin/useAdminMetrics";
import { Users, Store, Calendar, DollarSign, TrendingUp, CalendarDays, CalendarRange } from "lucide-react";
import { Loader2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

export default function AdminDashboard() {
  const { data: metrics, isLoading } = useAdminMetrics();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const cards = [
    { label: "Total Usuários", value: metrics?.totalUsuarios ?? 0, icon: Users, color: "text-blue-500" },
    { label: "Lojas Ativas", value: metrics?.lojasAtivas ?? 0, icon: Store, color: "text-green-500" },
    { label: "Agend. Hoje", value: metrics?.agendamentosHoje ?? 0, icon: Calendar, color: "text-orange-500" },
    { label: "Agend. Semana", value: metrics?.agendamentosSemana ?? 0, icon: CalendarDays, color: "text-purple-500" },
    { label: "Agend. Mês", value: metrics?.agendamentosMes ?? 0, icon: CalendarRange, color: "text-pink-500" },
    {
      label: "Faturamento Total",
      value: `R$ ${(metrics?.faturamentoTotal ?? 0).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`,
      icon: DollarSign,
      color: "text-emerald-500",
    },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Dashboard Administrativo</h1>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">{c.label}</CardTitle>
              <c.icon className={`h-5 w-5 ${c.color}`} />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Top prestadores */}
      {metrics?.topPrestadores && metrics.topPrestadores.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <TrendingUp className="h-5 w-5 text-primary" />
              Top 5 Prestadores por Faturamento
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={metrics.topPrestadores}>
                <XAxis dataKey="nome" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
                <Bar dataKey="faturamento" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
