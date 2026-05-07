import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { startOfMonth, endOfMonth } from "date-fns";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

export type Agendamento = Tables<"agendamentos">;
export type AgendamentoWithServico = Agendamento & {
  servicos: { nome: string; cor: string | null; duracao: number; preco: number } | null;
  profissionais: { nome: string; cor: string | null } | null;
};

export function useAgendamentosMes(currentDate: Date) {
  const { user } = useAuth();
  const start = startOfMonth(currentDate).toISOString();
  const end = endOfMonth(currentDate).toISOString();

  return useQuery({
    queryKey: ["agendamentos-mes", user?.id, start],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("agendamentos")
        .select("*, servicos(nome, cor, duracao, preco), profissionais(nome, cor)")
        .eq("prestador_id", user!.id)
        .gte("data_hora", start)
        .lte("data_hora", end)
        .order("data_hora");
      if (error) throw error;
      return data as AgendamentoWithServico[];
    },
    enabled: !!user,
  });
}

export function useAgendamentosFiltrados(startDate: string, endDate: string, status?: string, busca?: string) {
  const { user } = useAuth();

  return useQuery({
    queryKey: ["agendamentos-filtrados", user?.id, startDate, endDate, status, busca],
    queryFn: async () => {
      let query = supabase
        .from("agendamentos")
        .select("*, servicos(nome, cor, duracao, preco), profissionais(nome, cor)")
        .eq("prestador_id", user!.id)
        .gte("data_hora", startDate)
        .lte("data_hora", endDate)
        .order("data_hora", { ascending: false });

      if (status && status !== "todos") {
        query = query.eq("status", status as "agendado" | "confirmado" | "realizado" | "cancelado");
      }
      if (busca) {
        query = query.or(`cliente_nome.ilike.%${busca}%,cliente_telefone.ilike.%${busca}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as AgendamentoWithServico[];
    },
    enabled: !!user && !!startDate && !!endDate,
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
      qc.invalidateQueries({ queryKey: ["agendamentos-filtrados"] });
      qc.invalidateQueries({ queryKey: ["dashboard-metrics"] });
    },
  });
}

export function useUpdateAgendamentoStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: "agendado" | "confirmado" | "realizado" | "cancelado" }) => {
      const { data, error } = await supabase
        .from("agendamentos")
        .update({ status })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agendamentos-mes"] });
      qc.invalidateQueries({ queryKey: ["agendamentos-filtrados"] });
      qc.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      qc.invalidateQueries({ queryKey: ["relatorios"] });
    },
  });
}

export function useUpdateAgendamento() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: { id: string } & Partial<Pick<Agendamento, "servico_id" | "profissional_id" | "data_hora" | "data_fim" | "valor_final" | "observacoes" | "cliente_nome" | "cliente_telefone" | "cliente_email">>) => {
      const { data, error } = await supabase
        .from("agendamentos")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["agendamentos-mes"] });
      qc.invalidateQueries({ queryKey: ["agendamentos-filtrados"] });
      qc.invalidateQueries({ queryKey: ["dashboard-metrics"] });
      qc.invalidateQueries({ queryKey: ["relatorios"] });
    },
  });
}
