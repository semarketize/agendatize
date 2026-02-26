import { useAdminUsuarios } from "@/hooks/admin/useAdminUsuarios";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Loader2, Search, ShieldCheck, ShieldOff, UserCheck, UserX } from "lucide-react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function AdminUsuarios() {
  const { data: usuarios, isLoading, search, setSearch } = useAdminUsuarios();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();

  // Fetch all admin user IDs
  const { data: adminIds = [] } = useQuery({
    queryKey: ["admin-role-ids"],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("user_id")
        .eq("role", "admin");
      return (data || []).map((r) => r.user_id);
    },
  });

  const manageMutation = useMutation({
    mutationFn: async ({ action, target_user_id }: { action: string; target_user_id: string }) => {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", {
        body: { action, target_user_id },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (_, variables) => {
      const msgs: Record<string, string> = {
        promote_admin: "Usuário promovido a admin!",
        remove_admin: "Admin removido com sucesso!",
        disable_user: "Usuário desativado!",
        enable_user: "Usuário reativado!",
      };
      toast.success(msgs[variables.action] || "Ação concluída!");
      queryClient.invalidateQueries({ queryKey: ["admin-usuarios"] });
      queryClient.invalidateQueries({ queryKey: ["admin-role-ids"] });
    },
    onError: (error: Error) => {
      toast.error(error.message || "Erro ao executar ação");
    },
  });

  const isCurrentUser = (id: string) => id === currentUser?.id;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Gestão de Usuários</h1>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome, email ou negócio..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Negócio</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usuarios?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground py-8">
                    Nenhum usuário encontrado
                  </TableCell>
                </TableRow>
              )}
              {usuarios?.map((u) => {
                const isAdmin = adminIds.includes(u.id);
                const isSelf = isCurrentUser(u.id);

                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                    <TableCell>{u.email || "—"}</TableCell>
                    <TableCell>
                      {u.nome_negocio ? (
                        <Badge variant="secondary">{u.nome_negocio}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">Não configurado</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {isAdmin ? (
                        <Badge className="bg-primary/10 text-primary border-primary/20">Admin</Badge>
                      ) : (
                        <Badge variant="outline">Usuário</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {format(new Date(u.created_at), "dd/MM/yyyy", { locale: ptBR })}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {/* Toggle admin */}
                        {!isSelf && (
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                title={isAdmin ? "Remover admin" : "Promover a admin"}
                                disabled={manageMutation.isPending}
                              >
                                {isAdmin ? (
                                  <ShieldOff className="h-4 w-4 text-orange-500" />
                                ) : (
                                  <ShieldCheck className="h-4 w-4 text-primary" />
                                )}
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>
                                  {isAdmin ? "Remover admin?" : "Promover a admin?"}
                                </AlertDialogTitle>
                                <AlertDialogDescription>
                                  {isAdmin
                                    ? `O usuário "${u.full_name || u.email}" perderá acesso ao painel administrativo.`
                                    : `O usuário "${u.full_name || u.email}" terá acesso total ao painel administrativo.`}
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() =>
                                    manageMutation.mutate({
                                      action: isAdmin ? "remove_admin" : "promote_admin",
                                      target_user_id: u.id,
                                    })
                                  }
                                >
                                  Confirmar
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        )}

                        {/* Toggle active - placeholder: we can't check ban status from client easily, so show both */}
                        {!isSelf && (
                          <>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Desativar usuário"
                                  disabled={manageMutation.isPending}
                                >
                                  <UserX className="h-4 w-4 text-destructive" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Desativar usuário?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    O usuário "{u.full_name || u.email}" não poderá mais fazer login.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                  <AlertDialogAction
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                    onClick={() =>
                                      manageMutation.mutate({ action: "disable_user", target_user_id: u.id })
                                    }
                                  >
                                    Desativar
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>

                            <Button
                              variant="ghost"
                              size="icon"
                              title="Reativar usuário"
                              disabled={manageMutation.isPending}
                              onClick={() =>
                                manageMutation.mutate({ action: "enable_user", target_user_id: u.id })
                              }
                            >
                              <UserCheck className="h-4 w-4 text-green-500" />
                            </Button>
                          </>
                        )}

                        {isSelf && (
                          <span className="text-xs text-muted-foreground px-2">Você</span>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
