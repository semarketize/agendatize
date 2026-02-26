import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useState } from "react";

export function useAdminLogs() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const query = useQuery({
    queryKey: ["admin-logs", search, page],
    queryFn: async () => {
      const from = (page - 1) * pageSize;
      const to = from + pageSize - 1;

      let q = supabase
        .from("admin_logs")
        .select("*", { count: "exact" })
        .order("created_at", { ascending: false })
        .range(from, to);

      if (search) {
        q = q.ilike("action", `%${search}%`);
      }

      const { data, error, count } = await q;
      if (error) throw error;

      // Fetch admin names
      const adminIds = [...new Set((data || []).map((l) => l.admin_id))];
      let adminNames: Record<string, string> = {};
      if (adminIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", adminIds);
        (profs || []).forEach((p) => {
          adminNames[p.id] = p.full_name || p.email || "Admin";
        });
      }

      return {
        logs: (data || []).map((l) => ({ ...l, admin_nome: adminNames[l.admin_id] || "Admin" })),
        total: count || 0,
      };
    },
  });

  return { ...query, search, setSearch, page, setPage, pageSize };
}
