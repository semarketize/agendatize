import { useState } from "react";
import { useAdminUsuarios } from "@/hooks/admin/useAdminUsuarios";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Search, ShieldCheck, ShieldOff, Lock, Unlock, Download, Eye, UserPlus, Trash2 } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { exportToCsv } from "@/utils/exportCsv";
import { AdminUsuarioDetalhes } from "@/components/admin/AdminUsuarioDetalhes";
import { AdminCadastroUsuarioModal } from "@/components/admin/AdminCadastroUsuarioModal";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function AdminUsuarios() {
  const { data: usuarios, isLoading, search, setSearch } = useAdminUsuarios();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [motivoBloqueio, setMotivoBloqueio] = useState("");
  const [showCadastro, setShowCadastro] = useState(false);

  const { data: adminIds = [] } = useQuery({
    queryKey: ["admin-role-ids"],
    queryFn: async () => {
      const { data } = await supabase.from("user_roles").select("user_id").eq("role", "admin");
      return (data || []).map((r) => r.user_id);
    },
  });

  const manageMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", { body });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      const msgs: Record<string, string> = {
        promote_admin: "Usuário promovido a admin!",
        remove_admin: "Admin removido com sucesso!",
        block_user: "Usuário bloqueado!",
        unblock_user: "Usuário desbloqueado!",
        delete_user: "Usuário deletado com sucesso!",
      };
      toast.success(msgs[variables.action as string] || "Ação concluída!");
      queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
      queryClient.invalidateQueries({ queryKey: ["admin-role-ids"] });
      setMotivoBloqueio("");
    },
    onError: (error: Error) => toast.error(error.message || "Erro ao executar ação"),
  });

  const isCurrentUser = (id: string) => id === currentUser?.id;

  const handleExport = () => {
    if (!usuarios?.length) return;
    exportToCsv("usuarios", usuarios.map((u) => ({
      Nome: u.full_name || "",
      Email: u.email || "",
      Negócio: u.nome_negocio || "",
      Status: u.bloqueado ? "Bloqueado" : "Ativo",
      Admin: adminIds.includes(u.id) ? "Sim" : "Não",
      Criado: format(new Date(u.created_at), "dd/MM/yyyy"),
    })));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gestão de Usuários</h1>
        <div className="flex gap-2">
          <Button variant="default" size="sm" onClick={() => setShowCadastro(true)}>
            <UserPlus className="h-4 w-4 mr-1" /> Cadastrar Usuário
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!usuarios?.length}>
            <Download className="h-4 w-4 mr-1" /> Exportar CSV
          </Button>
        </div>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por nome, email ou negócio..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Negócio</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usuarios?.length === 0 && (
                <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-8">Nenhum usuário encontrado</TableCell></TableRow>
              )}
              {usuarios?.map((u) => {
                const isAdmin = adminIds.includes(u.id);
                const isSelf = isCurrentUser(u.id);
                const isBloqueado = !!(u as any).bloqueado;
                return (
                  <TableRow key={u.id} className="cursor-pointer" onClick={() => setSelectedUserId(u.id)}>
                    <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                    <TableCell>{u.email || "—"}</TableCell>
                    <TableCell>{u.nome_negocio ? <Badge variant="secondary">{u.nome_negocio}</Badge> : <span className="text-muted-foreground text-xs">Não configurado</span>}</TableCell>
                    <TableCell>
                      {isBloqueado
                        ? <Badge variant="destructive">Bloqueado</Badge>
                        : <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Ativo</Badge>
                      }
                    </TableCell>
                    <TableCell>{isAdmin ? <Badge className="bg-primary/10 text-primary border-primary/20">Admin</Badge> : <Badge variant="outline">Usuário</Badge>}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{format(new Date(u.created_at), "dd/MM/yyyy", { locale: ptBR })}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="icon" title="Ver detalhes" onClick={() => setSelectedUserId(u.id)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {!isSelf && (
                          <>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" title={isAdmin ? "Remover admin" : "Promover a admin"} disabled={manageMutation.isPending}>
                                  {isAdmin ? <ShieldOff className="h-4 w-4 text-orange-500" /> : <ShieldCheck className="h-4 w-4 text-primary" />}
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>{isAdmin ? "Remover admin?" : "Promover a admin?"}</AlertDialogTitle>
                                  <AlertDialogDescription>{isAdmin ? `"${u.full_name || u.email}" perderá acesso ao painel administrativo.` : `"${u.full_name || u.email}" terá acesso total ao painel administrativo.`}</AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => manageMutation.mutate({ action: isAdmin ? "remove_admin" : "promote_admin", target_user_id: u.id })}>Confirmar</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>

                            {isBloqueado ? (
                              <Button variant="ghost" size="icon" title="Desbloquear usuário" disabled={manageMutation.isPending}
                                onClick={() => manageMutation.mutate({ action: "unblock_user", target_user_id: u.id })}>
                                <Unlock className="h-4 w-4 text-green-500" />
                              </Button>
                            ) : (
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button variant="ghost" size="icon" title="Bloquear usuário" disabled={manageMutation.isPending}>
                                    <Lock className="h-4 w-4 text-destructive" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Bloquear usuário?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      "{u.full_name || u.email}" não terá acesso ao sistema e sua loja ficará indisponível.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <div className="px-6 pb-2">
                                    <Label htmlFor="motivo">Motivo (opcional)</Label>
                                    <Textarea id="motivo" placeholder="Ex: Pagamento atrasado..." value={motivoBloqueio} onChange={(e) => setMotivoBloqueio(e.target.value)} className="mt-1" />
                                  </div>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel onClick={() => setMotivoBloqueio("")}>Cancelar</AlertDialogCancel>
                                    <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                      onClick={() => manageMutation.mutate({ action: "block_user", target_user_id: u.id, motivo: motivoBloqueio || undefined })}>
                                      Bloquear
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            )}

                            {/* Delete user */}
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon" title="Deletar usuário" disabled={manageMutation.isPending}>
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Deletar usuário permanentemente?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Esta ação é irreversível. Todos os dados de "{u.full_name || u.email}" serão removidos permanentemente.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={() => manageMutation.mutate({ action: "delete_user", target_user_id: u.id })}>
                                    Deletar Permanentemente
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </>
                        )}
                        {isSelf && <span className="text-xs text-muted-foreground px-2">Você</span>}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <AdminUsuarioDetalhes userId={selectedUserId} onClose={() => setSelectedUserId(null)} />
      <AdminCadastroUsuarioModal
        open={showCadastro}
        onClose={() => setShowCadastro(false)}
        onSuccess={() => queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] })}
      />
    </div>
  );
}
