import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";

export function useAdminUsuarios() {
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: ["admin-usuarios", search],
    queryFn: async () => {
      let q = supabase
        .from("profiles")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (search) {
        q = q.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,nome_negocio.ilike.%${search}%`);
      }

      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
  });

  return { ...query, search, setSearch };
}
