import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

export type Profissional = Tables<"profissionais">;

export function useProfissionais() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["profissionais", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profissionais")
        .select("*")
        .eq("owner_id", user!.id)
        .order("nome");
      if (error) throw error;
      return data as Profissional[];
    },
    enabled: !!user,
  });
}

export function useCreateProfissional() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: TablesInsert<"profissionais">) => {
      const { data, error } = await supabase.from("profissionais").insert(p).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profissionais"] }),
  });
}

export function useUpdateProfissional() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...p }: TablesUpdate<"profissionais"> & { id: string }) => {
      const { data, error } = await supabase.from("profissionais").update(p).eq("id", id).select().single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profissionais"] }),
  });
}

export function useDeleteProfissional() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("profissionais").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["profissionais"] }),
  });
}
