import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { subMonths, startOfMonth, endOfMonth, format } from "date-fns";
import { ptBR } from "date-fns/locale";

export function useRelatoriosData() {
  const { user } = useAuth();
  const now = new Date();

  return useQuery({
    queryKey: ["relatorios", user?.id],
    queryFn: async () => {
      // Last 6 months of data
      const sixMonthsAgo = startOfMonth(subMonths(now, 5));
      const end = endOfMonth(now);

      const { data: agendamentos, error } = await supabase
        .from("agendamentos")
        .select("data_hora, status, valor_final")
        .eq("prestador_id", user!.id)
        .gte("data_hora", sixMonthsAgo.toISOString())
        .lte("data_hora", end.toISOString());

      if (error) throw error;

      // Monthly revenue
      const monthlyMap = new Map<string, number>();
      for (let i = 5; i >= 0; i--) {
        const m = subMonths(now, i);
        const key = format(m, "yyyy-MM");
        monthlyMap.set(key, 0);
      }

      const statusCount: Record<string, number> = { agendado: 0, confirmado: 0, realizado: 0, cancelado: 0 };
      let totalRevenue = 0;
      let totalAgendamentos = 0;

      for (const a of agendamentos || []) {
        totalAgendamentos++;
        const monthKey = a.data_hora.slice(0, 7);
        if (a.status === "realizado") {
          const val = a.valor_final || 0;
          totalRevenue += val;
          if (monthlyMap.has(monthKey)) {
            monthlyMap.set(monthKey, (monthlyMap.get(monthKey) || 0) + val);
          }
        }
        if (a.status && statusCount[a.status] !== undefined) {
          statusCount[a.status]++;
        }
      }

      const faturamentoMensal = Array.from(monthlyMap.entries()).map(([key, valor]) => {
        const d = new Date(key + "-01");
        return { mes: format(d, "MMM", { locale: ptBR }), valor };
      });

      const statusData = Object.entries(statusCount)
        .filter(([, v]) => v > 0)
        .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }));

      return { faturamentoMensal, statusData, totalRevenue, totalAgendamentos };
    },
    enabled: !!user,
  });
}
