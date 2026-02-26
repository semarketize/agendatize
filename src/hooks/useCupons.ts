import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

export function useCupons() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["cupons", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("cupons")
        .select("*")
        .eq("prestador_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Tables<"cupons">[];
    },
    enabled: !!user,
  });
}

export function useCreateCupom() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (cupom: Omit<TablesInsert<"cupons">, "prestador_id">) => {
      const { data, error } = await supabase
        .from("cupons")
        .insert({ ...cupom, prestador_id: user!.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cupons"] }),
  });
}

export function useUpdateCupom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...updates }: TablesUpdate<"cupons"> & { id: string }) => {
      const { data, error } = await supabase
        .from("cupons")
        .update(updates)
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cupons"] }),
  });
}

export function useDeleteCupom() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("cupons").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cupons"] }),
  });
}
