import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { format, startOfMonth, subMonths } from "date-fns";
import { ptBR } from "date-fns/locale";

const STATUS_COLORS = ["#3b82f6", "#22c55e", "#10b981", "#ef4444"];

export default function AdminRelatorios() {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-relatorios"],
    queryFn: async () => {
      // All agendamentos
      const { data: agendamentos } = await supabase
        .from("agendamentos")
        .select("data_hora, status, valor_final, servico_id")
        .order("data_hora", { ascending: true });

      // Faturamento por mês (últimos 6 meses)
      const meses: { mes: string; faturamento: number }[] = [];
      for (let i = 5; i >= 0; i--) {
        const start = startOfMonth(subMonths(new Date(), i));
        const label = format(start, "MMM/yy", { locale: ptBR });
        const fat = (agendamentos || [])
          .filter((a) => {
            const d = new Date(a.data_hora);
            return d.getMonth() === start.getMonth() && d.getFullYear() === start.getFullYear();
          })
          .reduce((sum, a) => sum + (Number(a.valor_final) || 0), 0);
        meses.push({ mes: label, faturamento: fat });
      }

      // Status distribution
      const statusMap: Record<string, number> = {};
      (agendamentos || []).forEach((a) => {
        const s = a.status || "agendado";
        statusMap[s] = (statusMap[s] || 0) + 1;
      });
      const statusData = Object.entries(statusMap).map(([name, value]) => ({ name, value }));

      // Top serviços
      const servicoMap: Record<string, number> = {};
      (agendamentos || []).forEach((a) => {
        if (a.servico_id) servicoMap[a.servico_id] = (servicoMap[a.servico_id] || 0) + 1;
      });
      const topServicoIds = Object.entries(servicoMap)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

      let topServicos: { nome: string; count: number }[] = [];
      if (topServicoIds.length > 0) {
        const { data: servicos } = await supabase
          .from("servicos")
          .select("id, nome")
          .in("id", topServicoIds.map(([id]) => id));
        topServicos = topServicoIds.map(([id, count]) => ({
          nome: servicos?.find((s) => s.id === id)?.nome || "Desconhecido",
          count,
        }));
      }

      return { meses, statusData, topServicos };
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Relatórios Globais</h1>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Faturamento por mês */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Faturamento Mensal</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data?.meses}>
                <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`} />
                <Bar dataKey="faturamento" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Status distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Distribuição de Status</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={data?.statusData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {data?.statusData.map((_, i) => (
                    <Cell key={i} fill={STATUS_COLORS[i % STATUS_COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Top serviços */}
        {data?.topServicos && data.topServicos.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">Serviços Mais Populares</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.topServicos} layout="vertical">
                  <XAxis type="number" tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="nome" tick={{ fontSize: 12 }} width={120} />
                  <Tooltip />
                  <Bar dataKey="count" fill="hsl(var(--primary))" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
