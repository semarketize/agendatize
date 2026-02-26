import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, Mail, Phone, MapPin, Instagram, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";

interface Props {
  userId: string | null;
  onClose: () => void;
}

export function AdminUsuarioDetalhes({ userId, onClose }: Props) {
  const { data, isLoading } = useQuery({
    queryKey: ["admin-usuario-detalhes", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [profileRes, servicosRes, profissionaisRes, agendamentosRes, logsRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId!).single(),
        supabase.from("servicos").select("id", { count: "exact", head: true }).eq("prestador_id", userId!),
        supabase.from("profissionais").select("id", { count: "exact", head: true }).eq("owner_id", userId!),
        supabase.from("agendamentos").select("id, valor_final").eq("prestador_id", userId!),
        supabase.from("admin_logs").select("action, created_at").eq("target_id", userId!).order("created_at", { ascending: false }).limit(10),
      ]);

      const faturamento = (agendamentosRes.data || []).reduce((sum, a) => sum + (Number(a.valor_final) || 0), 0);

      return {
        profile: profileRes.data,
        totalServicos: servicosRes.count || 0,
        totalProfissionais: profissionaisRes.count || 0,
        totalAgendamentos: agendamentosRes.data?.length || 0,
        faturamento,
        logs: logsRes.data || [],
      };
    },
  });

  const profile = data?.profile as any;

  return (
    <Dialog open={!!userId} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalhes do Usuário</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : profile ? (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              {profile.logo_url && (
                <img src={profile.logo_url} alt="Logo" className="h-14 w-14 rounded-full object-cover" />
              )}
              <div>
                <p className="font-bold text-lg">{profile.full_name || "Sem nome"}</p>
                <div className="flex items-center gap-2">
                  {profile.nome_negocio && <Badge variant="secondary">{profile.nome_negocio}</Badge>}
                  {profile.bloqueado ? (
                    <Badge variant="destructive">Bloqueado</Badge>
                  ) : (
                    <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Ativo</Badge>
                  )}
                </div>
              </div>
            </div>

            {profile.bloqueado && (
              <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm space-y-1">
                <p className="font-semibold text-destructive">Conta bloqueada</p>
                {profile.bloqueado_em && (
                  <p className="text-muted-foreground">Desde: {format(new Date(profile.bloqueado_em), "dd/MM/yyyy HH:mm", { locale: ptBR })}</p>
                )}
                {profile.motivo_bloqueio && (
                  <p className="text-muted-foreground">Motivo: {profile.motivo_bloqueio}</p>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              {profile.email && (
                <div className="flex items-center gap-2"><Mail className="h-4 w-4 text-muted-foreground" />{profile.email}</div>
              )}
              {profile.telefone && (
                <div className="flex items-center gap-2"><Phone className="h-4 w-4 text-muted-foreground" />{profile.telefone}</div>
              )}
              {profile.endereco && (
                <div className="flex items-center gap-2 col-span-2"><MapPin className="h-4 w-4 text-muted-foreground" />{profile.endereco}</div>
              )}
              {profile.instagram && (
                <div className="flex items-center gap-2"><Instagram className="h-4 w-4 text-muted-foreground" />{profile.instagram}</div>
              )}
              {profile.whatsapp && (
                <div className="flex items-center gap-2"><Globe className="h-4 w-4 text-muted-foreground" />{profile.whatsapp}</div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border p-3 text-center">
                <p className="text-2xl font-bold">{data!.totalServicos}</p>
                <p className="text-xs text-muted-foreground">Serviços</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <p className="text-2xl font-bold">{data!.totalProfissionais}</p>
                <p className="text-xs text-muted-foreground">Profissionais</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <p className="text-2xl font-bold">{data!.totalAgendamentos}</p>
                <p className="text-xs text-muted-foreground">Agendamentos</p>
              </div>
              <div className="rounded-lg border p-3 text-center">
                <p className="text-2xl font-bold text-primary">
                  R$ {data!.faturamento.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </p>
                <p className="text-xs text-muted-foreground">Faturamento</p>
              </div>
            </div>

            <Button variant="outline" size="sm" onClick={() => window.open(`/agendamento-publico?prestador=${userId}`, "_blank")}>
              <ExternalLink className="h-4 w-4 mr-1" /> Ver Loja Pública
            </Button>

            {data!.logs.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-sm">Histórico de Ações Admin</p>
                {data!.logs.map((l, i) => (
                  <div key={i} className="flex justify-between text-xs border-b pb-1">
                    <Badge variant="outline" className="text-xs">{l.action}</Badge>
                    <span className="text-muted-foreground">{format(new Date(l.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <p className="text-center text-muted-foreground py-8">Usuário não encontrado</p>
        )}
      </DialogContent>
    </Dialog>
  );
}
