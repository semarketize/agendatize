import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, Mail, Phone, MapPin, Instagram, Globe, Pencil, Save, X, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface Props {
  userId: string | null;
  onClose: () => void;
}

export function AdminUsuarioDetalhes({ userId, onClose }: Props) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState<Record<string, string>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["admin-usuario-detalhes", userId],
    enabled: !!userId,
    queryFn: async () => {
      const [profileRes, servicosRes, profissionaisRes, agendamentosRes, logsRes, servicosListRes, profissionaisListRes] = await Promise.all([
        supabase.from("profiles").select("*").eq("id", userId!).single(),
        supabase.from("servicos").select("id", { count: "exact", head: true }).eq("prestador_id", userId!),
        supabase.from("profissionais").select("id", { count: "exact", head: true }).eq("owner_id", userId!),
        supabase.from("agendamentos").select("id, valor_final").eq("prestador_id", userId!),
        supabase.from("admin_logs").select("action, created_at").eq("target_id", userId!).order("created_at", { ascending: false }).limit(10),
        supabase.from("servicos").select("id, nome, preco, duracao, ativo").eq("prestador_id", userId!).order("created_at", { ascending: false }),
        supabase.from("profissionais").select("id, nome, email, ativo, telefone").eq("owner_id", userId!).order("created_at", { ascending: false }),
      ]);

      const faturamento = (agendamentosRes.data || []).reduce((sum, a) => sum + (Number(a.valor_final) || 0), 0);

      return {
        profile: profileRes.data,
        totalServicos: servicosRes.count || 0,
        totalProfissionais: profissionaisRes.count || 0,
        totalAgendamentos: agendamentosRes.data?.length || 0,
        faturamento,
        logs: logsRes.data || [],
        servicos: servicosListRes.data || [],
        profissionais: profissionaisListRes.data || [],
      };
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (profileData: Record<string, string>) => {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: { action: "update_profile", target_user_id: userId, profile_data: profileData },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      setEditing(false);
      queryClient.invalidateQueries({ queryKey: ["admin-usuario-detalhes", userId] });
      queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ action, ...rest }: Record<string, unknown>) => {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", { body: { action, ...rest } });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast.success("Item removido!");
      queryClient.invalidateQueries({ queryKey: ["admin-usuario-detalhes", userId] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const profile = data?.profile as any;

  const startEditing = () => {
    if (!profile) return;
    setEditData({
      full_name: profile.full_name || "",
      email: profile.email || "",
      telefone: profile.telefone || "",
      nome_negocio: profile.nome_negocio || "",
      endereco: profile.endereco || "",
      instagram: profile.instagram || "",
      whatsapp: profile.whatsapp || "",
    });
    setEditing(true);
  };

  return (
    <Dialog open={!!userId} onOpenChange={() => { setEditing(false); onClose(); }}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalhes do Usuário</DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div>
        ) : profile ? (
          <div className="space-y-5">
            {/* Header */}
            <div className="flex items-center justify-between">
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
              {!editing && (
                <Button variant="outline" size="sm" onClick={startEditing}>
                  <Pencil className="h-4 w-4 mr-1" /> Editar
                </Button>
              )}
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

            {/* Edit form or info display */}
            {editing ? (
              <div className="space-y-3">
                {[
                  { key: "full_name", label: "Nome" },
                  { key: "email", label: "Email" },
                  { key: "telefone", label: "Telefone" },
                  { key: "nome_negocio", label: "Nome do negócio" },
                  { key: "endereco", label: "Endereço" },
                  { key: "instagram", label: "Instagram" },
                  { key: "whatsapp", label: "WhatsApp" },
                ].map((f) => (
                  <div key={f.key}>
                    <Label>{f.label}</Label>
                    <Input value={editData[f.key] || ""} onChange={(e) => setEditData({ ...editData, [f.key]: e.target.value })} />
                  </div>
                ))}
                <div className="flex gap-2 pt-2">
                  <Button size="sm" onClick={() => updateProfileMutation.mutate(editData)} disabled={updateProfileMutation.isPending}>
                    <Save className="h-4 w-4 mr-1" /> Salvar
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing(false)}>
                    <X className="h-4 w-4 mr-1" /> Cancelar
                  </Button>
                </div>
              </div>
            ) : (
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
            )}

            {/* Metrics */}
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

            {/* Serviços do usuário */}
            {data!.servicos.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-sm">Serviços ({data!.servicos.length})</p>
                {data!.servicos.map((s: any) => (
                  <div key={s.id} className="flex justify-between items-center text-sm border rounded-md px-3 py-2">
                    <div className="flex items-center gap-2">
                      <span>{s.nome}</span>
                      {!s.ativo && <Badge variant="secondary" className="text-xs">Inativo</Badge>}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground text-xs">{s.duracao}min · R$ {Number(s.preco).toFixed(2)}</span>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-7 w-7">
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Deletar serviço?</AlertDialogTitle>
                            <AlertDialogDescription>O serviço "{s.nome}" será removido permanentemente.</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancelar</AlertDialogCancel>
                            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => deleteMutation.mutate({ action: "delete_servico", servico_id: s.id })}>Deletar</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Profissionais do usuário */}
            {data!.profissionais.length > 0 && (
              <div className="space-y-2">
                <p className="font-semibold text-sm">Profissionais ({data!.profissionais.length})</p>
                {data!.profissionais.map((p: any) => (
                  <div key={p.id} className="flex justify-between items-center text-sm border rounded-md px-3 py-2">
                    <div>
                      <span>{p.nome}</span>
                      {p.email && <span className="text-xs text-muted-foreground ml-2">{p.email}</span>}
                    </div>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-7 w-7">
                          <Trash2 className="h-3.5 w-3.5 text-destructive" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Deletar profissional?</AlertDialogTitle>
                          <AlertDialogDescription>"{p.nome}" será removido permanentemente.</AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancelar</AlertDialogCancel>
                          <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => deleteMutation.mutate({ action: "delete_profissional", profissional_id: p.id })}>Deletar</AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                ))}
              </div>
            )}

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
