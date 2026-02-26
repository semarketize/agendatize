import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { startOfMonth, endOfMonth } from "date-fns";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

export type Agendamento = Tables<"agendamentos">;

export function useAgendamentosMes(currentDate: Date) {
  const { user } = useAuth();
  const start = startOfMonth(currentDate).toISOString();
  const end = endOfMonth(currentDate).toISOString();

  return useQuery({
    queryKey: ["agendamentos-mes", user?.id, start],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agendamentos")
        .select("*, servicos(nome, cor, duracao, preco)")
        .eq("prestador_id", user!.id)
        .gte("data_hora", start)
        .lte("data_hora", end)
        .order("data_hora");
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });
}

export function useCreateAgendamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: TablesInsert<"agendamentos">) => {
      const { data, error } = await supabase.from("agendamentos").insert(a).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agendamentos-mes"] });
      qc.invalidateQueries({ queryKey: ["dashboard-metrics"] });
    },
  });
}
