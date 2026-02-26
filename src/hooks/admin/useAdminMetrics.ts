import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { startOfDay, startOfWeek, startOfMonth } from "date-fns";

export function useAdminMetrics() {
  return useQuery({
    queryKey: ["admin-metrics"],
    queryFn: async () => {
      const now = new Date();
      const todayStart = startOfDay(now).toISOString();
      const weekStart = startOfWeek(now, { weekStartsOn: 1 }).toISOString();
      const monthStart = startOfMonth(now).toISOString();

      const [profilesRes, lojasRes, agendHojeRes, agendSemanaRes, agendMesRes, agendTodosRes, topPrestadoresRes] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("loja_publica").select("id", { count: "exact", head: true }).eq("ativa", true),
        supabase.from("agendamentos").select("id", { count: "exact", head: true }).gte("data_hora", todayStart),
        supabase.from("agendamentos").select("id", { count: "exact", head: true }).gte("data_hora", weekStart),
        supabase.from("agendamentos").select("id", { count: "exact", head: true }).gte("data_hora", monthStart),
        supabase.from("agendamentos").select("valor_final"),
        supabase.from("agendamentos").select("prestador_id, valor_final").not("valor_final", "is", null),
      ]);

      const faturamentoTotal = (agendTodosRes.data || []).reduce((sum, a) => sum + (Number(a.valor_final) || 0), 0);

      // Top prestadores
      const prestadorMap: Record<string, number> = {};
      (topPrestadoresRes.data || []).forEach((a) => {
        prestadorMap[a.prestador_id] = (prestadorMap[a.prestador_id] || 0) + (Number(a.valor_final) || 0);
      });
      const topPrestadorIds = Object.entries(prestadorMap)
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5);

      let topPrestadores: { nome: string; faturamento: number }[] = [];
      if (topPrestadorIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, nome_negocio, full_name")
          .in("id", topPrestadorIds.map(([id]) => id));
        topPrestadores = topPrestadorIds.map(([id, fat]) => {
          const p = profiles?.find((pr) => pr.id === id);
          return { nome: p?.nome_negocio || p?.full_name || "Sem nome", faturamento: fat };
        });
      }

      return {
        totalUsuarios: profilesRes.count || 0,
        lojasAtivas: lojasRes.count || 0,
        agendamentosHoje: agendHojeRes.count || 0,
        agendamentosSemana: agendSemanaRes.count || 0,
        agendamentosMes: agendMesRes.count || 0,
        faturamentoTotal,
        topPrestadores,
      };
    },
  });
}
