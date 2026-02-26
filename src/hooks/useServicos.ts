import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

export type Servico = Tables<"servicos">;

export function useServicos() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["servicos", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("servicos")
        .select("*")
        .eq("prestador_id", user!.id)
        .order("nome");
      if (error) throw error;
      return data as Servico[];
    },
    enabled: !!user,
  });
}

export function useAllServicos() {
  return useQuery({
    queryKey: ["servicos-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("servicos").select("*").eq("ativo", true).order("nome");
      if (error) throw error;
      return data as Servico[];
    },
  });
}

export function useCreateServico() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: TablesInsert<"servicos">) => {
      const { data, error } = await supabase.from("servicos").insert(s).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["servicos"] }),
  });
}

export function useUpdateServico() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...s }: TablesUpdate<"servicos"> & { id: string }) => {
      const { data, error } = await supabase.from("servicos").update(s).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["servicos"] }),
  });
}

export function useDeleteServico() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("servicos").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["servicos"] }),
  });
}
