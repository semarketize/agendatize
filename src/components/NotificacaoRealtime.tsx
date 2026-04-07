import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

export function useNotificacaoRealtime() {
  const { user } = useAuth();
  const [novosCount, setNovosCount] = useState(0);
  const lastNotifiedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel("agendamentos-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "agendamentos",
          filter: `prestador_id=eq.${user.id}`,
        },
        (payload) => {
          const novo = payload.new as any;
          if (lastNotifiedRef.current === novo.id) return;
          lastNotifiedRef.current = novo.id;
          
          setNovosCount((c) => c + 1);
          toast.success("Novo agendamento!", {
            description: `${novo.cliente_nome} agendou para ${new Date(novo.data_hora).toLocaleString("pt-BR")}`,
            duration: 8000,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const resetCount = () => setNovosCount(0);

  return { novosCount, resetCount };
}
