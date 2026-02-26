import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";

export function useAdminCupons() {
  const [search, setSearch] = useState("");
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ["admin-cupons", search],
    queryFn: async () => {
      let q = supabase.from("cupons").select("*").order("created_at", { ascending: false });
      if (search) {
        q = q.ilike("codigo", `%${search}%`);
      }
      const { data, error } = await q;
      if (error) throw error;

      // Fetch prestador names
      const prestadorIds = [...new Set((data || []).map((c) => c.prestador_id))];
      let profiles: Record<string, string> = {};
      if (prestadorIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, nome_negocio, full_name")
          .in("id", prestadorIds);
        (profs || []).forEach((p) => {
          profiles[p.id] = p.nome_negocio || p.full_name || "Sem nome";
        });
      }

      return (data || []).map((c) => ({
        ...c,
        prestador_nome: profiles[c.prestador_id] || "Desconhecido",
      }));
    },
  });

  const toggleAtivo = useMutation({
    mutationFn: async ({ id, ativo }: { id: string; ativo: boolean }) => {
      const { error } = await supabase.from("cupons").update({ ativo }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-cupons"] }),
  });

  return { ...query, search, setSearch, toggleAtivo };
}
