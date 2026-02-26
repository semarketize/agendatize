import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";
import type { Database } from "@/integrations/supabase/types";

type StatusAgendamento = Database["public"]["Enums"]["status_agendamento"];

export function useAdminAgendamentos() {
  const [statusFilter, setStatusFilter] = useState("todos");
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: ["admin-agendamentos", statusFilter, search],
    queryFn: async () => {
      let q = supabase
        .from("agendamentos")
        .select("*")
        .order("data_hora", { ascending: false })
        .limit(200);

      if (statusFilter !== "todos") {
        q = q.eq("status", statusFilter as StatusAgendamento);
      }
      if (search) {
        q = q.or(`cliente_nome.ilike.%${search}%,cliente_telefone.ilike.%${search}%`);
      }

      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  return { ...query, statusFilter, setStatusFilter, search, setSearch };
}
