import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { startOfMonth, endOfMonth, subMonths } from "date-fns";

interface ComissaoProfissional {
  id: string;
  nome: string;
  totalAtendimentos: number;
  faturamento: number;
  tipoPagamento: string;
  percentualComissao: number | null;
  valorFixo: number | null;
  comissao: number;
}

export function useRelatorioComissoes(mesesAtras = 0) {
  const { user } = useAuth();
  const now = new Date();
  const mesRef = subMonths(now, mesesAtras);
  const inicio = startOfMonth(mesRef);
  const fim = endOfMonth(mesRef);

  return useQuery({
    queryKey: ["relatorio-comissoes", user?.id, mesesAtras],
    queryFn: async () => {
      const [profRes, agRes] = await Promise.all([
        supabase.from("profissionais").select("*").eq("owner_id", user!.id).eq("ativo", true),
        supabase
          .from("agendamentos")
          .select("profissional_id, valor_final")
          .eq("prestador_id", user!.id)
          .eq("status", "realizado")
          .gte("data_hora", inicio.toISOString())
          .lte("data_hora", fim.toISOString()),
      ]);

      const profissionais = profRes.data || [];
      const agendamentos = agRes.data || [];

      const result: ComissaoProfissional[] = profissionais.map((p) => {
        const ags = agendamentos.filter((a) => a.profissional_id === p.id);
        const faturamento = ags.reduce((sum, a) => sum + (a.valor_final || 0), 0);
        const comissao =
          p.tipo_pagamento === "percentual"
            ? faturamento * ((p.percentual_comissao || 0) / 100)
            : (p.valor_fixo || 0) * ags.length;

        return {
          id: p.id,
          nome: p.nome,
          totalAtendimentos: ags.length,
          faturamento,
          tipoPagamento: p.tipo_pagamento || "percentual",
          percentualComissao: p.percentual_comissao,
          valorFixo: p.valor_fixo,
          comissao,
        };
      });

      return result;
    },
    enabled: !!user,
  });
}
