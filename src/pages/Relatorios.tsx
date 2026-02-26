import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRelatoriosData } from "@/hooks/useRelatoriosData";
import { useDashboardMetrics } from "@/hooks/useDashboardMetrics";
import { formatCurrency } from "@/utils/dateUtils";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { DollarSign, CalendarCheck, Users, TrendingUp } from "lucide-react";

const PIE_COLORS = ["hsl(217, 91%, 60%)", "hsl(160, 84%, 39%)", "hsl(239, 84%, 67%)", "hsl(0, 84%, 60%)"];

export default function Relatorios() {
  const { data: relatorios, isLoading: loadingRel } = useRelatoriosData();
  const { data: metrics, isLoading: loadingMetrics } = useDashboardMetrics();

  const kpis = [
    { label: "Hoje", value: metrics?.agendamentosHoje ?? 0, icon: CalendarCheck, fmt: (v: number) => String(v) },
    { label: "Faturamento Mês", value: metrics?.faturamento ?? 0, icon: DollarSign, fmt: formatCurrency },
    { label: "Clientes Únicos", value: metrics?.totalClientes ?? 0, icon: Users, fmt: (v: number) => String(v) },
    { label: "Taxa Conclusão", value: metrics?.taxaConclusao ?? 0, icon: TrendingUp, fmt: (v: number) => `${v}%` },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-foreground">Relatórios</h1>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Card key={k.label} className="border-0 shadow-lg">
            <CardContent className="pt-6 flex items-center gap-3">
              <div className="rounded-full bg-primary/10 p-2">
                <k.icon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{k.label}</p>
                <p className="text-xl font-bold text-foreground">
                  {loadingMetrics ? "..." : k.fmt(k.value)}
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart */}
        <Card className="border-0 shadow-lg">
          <CardHeader><CardTitle>Faturamento Mensal</CardTitle></CardHeader>
          <CardContent>
            {loadingRel ? (
              <p className="text-muted-foreground text-center py-10">Carregando...</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={relatorios?.faturamentoMensal}>
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                  <YAxis tickFormatter={(v) => `R$${v}`} tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Bar dataKey="valor" fill="hsl(217, 91%, 60%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Pie Chart */}
        <Card className="border-0 shadow-lg">
          <CardHeader><CardTitle>Agendamentos por Status</CardTitle></CardHeader>
          <CardContent>
            {loadingRel ? (
              <p className="text-muted-foreground text-center py-10">Carregando...</p>
            ) : relatorios?.statusData.length === 0 ? (
              <p className="text-muted-foreground text-center py-10">Sem dados</p>
            ) : (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={relatorios?.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                    {relatorios?.statusData.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Legend />
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
