import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { startOfDay, endOfDay, startOfMonth, endOfMonth } from "date-fns";

export function useDashboardMetrics() {
  const { user } = useAuth();
  const now = new Date();

  return useQuery({
    queryKey: ["dashboard-metrics", user?.id],
    queryFn: async () => {
      const todayStart = startOfDay(now).toISOString();
      const todayEnd = endOfDay(now).toISOString();
      const monthStart = startOfMonth(now).toISOString();
      const monthEnd = endOfMonth(now).toISOString();

      const [todayRes, revenueRes, clientsRes, completionRes] = await Promise.all([
        supabase
          .from("agendamentos")
          .select("id", { count: "exact", head: true })
          .eq("prestador_id", user!.id)
          .gte("data_hora", todayStart)
          .lte("data_hora", todayEnd),
        supabase
          .from("agendamentos")
          .select("valor_final")
          .eq("prestador_id", user!.id)
          .eq("status", "realizado")
          .gte("data_hora", monthStart)
          .lte("data_hora", monthEnd),
        supabase
          .from("agendamentos")
          .select("cliente_telefone")
          .eq("prestador_id", user!.id),
        supabase
          .from("agendamentos")
          .select("status")
          .eq("prestador_id", user!.id)
          .gte("data_hora", monthStart)
          .lte("data_hora", monthEnd),
      ]);

      const agendamentosHoje = todayRes.count || 0;
      const faturamento = (revenueRes.data || []).reduce((s, r) => s + (r.valor_final || 0), 0);
      const uniqueClients = new Set((clientsRes.data || []).map((c) => c.cliente_telefone)).size;
      const allMonth = completionRes.data || [];
      const realizados = allMonth.filter((a) => a.status === "realizado").length;
      const taxaConclusao = allMonth.length > 0 ? Math.round((realizados / allMonth.length) * 100) : 0;

      return { agendamentosHoje, faturamento, totalClientes: uniqueClients, taxaConclusao };
    },
    enabled: !!user,
  });
}
