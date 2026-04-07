import { useAdminAgendamentos } from "@/hooks/admin/useAdminAgendamentos";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Download, MoreHorizontal, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { exportToCsv } from "@/utils/exportCsv";
import { supabase } from "@/integrations/supabase/client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

const statusColors: Record<string, string> = {
  agendado: "bg-blue-100 text-blue-800",
  confirmado: "bg-green-100 text-green-800",
  realizado: "bg-emerald-100 text-emerald-800",
  cancelado: "bg-red-100 text-red-800",
};

export default function AdminAgendamentos() {
  const { data: agendamentos, isLoading, statusFilter, setStatusFilter, search, setSearch } = useAdminAgendamentos();
  const queryClient = useQueryClient();

  const cancelados = agendamentos?.filter((a) => a.status === "cancelado").length ?? 0;
  const total = agendamentos?.length ?? 0;

  const actionMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const { data, error } = await supabase.functions.invoke("admin-manage-user", { body });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
    },
    onSuccess: () => {
      toast.success("Ação concluída!");
      queryClient.invalidateQueries({ queryKey: ["admin-agendamentos"] });
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const handleExport = () => {
    if (!agendamentos?.length) return;
    exportToCsv("agendamentos", agendamentos.map((a) => ({
      Cliente: a.cliente_nome,
      Telefone: a.cliente_telefone,
      Data: format(new Date(a.data_hora), "dd/MM/yyyy HH:mm"),
      Status: a.status || "agendado",
      Valor: a.valor_final != null ? Number(a.valor_final).toFixed(2) : "",
    })));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Todos os Agendamentos</h1>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={!agendamentos?.length}>
          <Download className="h-4 w-4 mr-1" /> Exportar CSV
        </Button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative max-w-xs flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Buscar cliente..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todos</SelectItem>
            <SelectItem value="agendado">Agendado</SelectItem>
            <SelectItem value="confirmado">Confirmado</SelectItem>
            <SelectItem value="realizado">Realizado</SelectItem>
            <SelectItem value="cancelado">Cancelado</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {total > 0 && (
        <p className="text-sm text-muted-foreground">
          {total} agendamentos · {cancelados} cancelados ({total > 0 ? ((cancelados / total) * 100).toFixed(1) : 0}%)
        </p>
      )}

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Cliente</TableHead>
                <TableHead>Telefone</TableHead>
                <TableHead>Data/Hora</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Valor</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {agendamentos?.length === 0 && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum agendamento encontrado</TableCell></TableRow>
              )}
              {agendamentos?.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium">{a.cliente_nome}</TableCell>
                  <TableCell>{a.cliente_telefone}</TableCell>
                  <TableCell className="text-sm">{format(new Date(a.data_hora), "dd/MM/yyyy HH:mm", { locale: ptBR })}</TableCell>
                  <TableCell><Badge className={statusColors[a.status || "agendado"]}>{a.status || "agendado"}</Badge></TableCell>
                  <TableCell>{a.valor_final != null ? `R$ ${Number(a.valor_final).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}` : "—"}</TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {["agendado", "confirmado", "realizado", "cancelado"]
                          .filter((s) => s !== (a.status || "agendado"))
                          .map((s) => (
                            <DropdownMenuItem key={s} onClick={() => actionMutation.mutate({ action: "update_agendamento_status", agendamento_id: a.id, status: s })}>
                              Marcar como {s}
                            </DropdownMenuItem>
                          ))}
                        <DropdownMenuSeparator />
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive">
                              <Trash2 className="h-4 w-4 mr-2" /> Excluir
                            </DropdownMenuItem>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir agendamento?</AlertDialogTitle>
                              <AlertDialogDescription>O agendamento de "{a.cliente_nome}" será removido permanentemente.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={() => actionMutation.mutate({ action: "delete_agendamento", agendamento_id: a.id })}>Excluir</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
