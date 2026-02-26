import { useAdminLogs } from "@/hooks/admin/useAdminLogs";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { AdminPagination } from "@/components/admin/AdminPagination";
import { exportToCsv } from "@/utils/exportCsv";

export default function AdminLogs() {
  const { data, isLoading, search, setSearch, page, setPage, pageSize } = useAdminLogs();

  const handleExport = () => {
    if (!data?.logs) return;
    exportToCsv("admin-logs", data.logs.map((l) => ({
      Admin: l.admin_nome,
      Ação: l.action,
      Tipo: l.target_type || "",
      Detalhes: JSON.stringify(l.details),
      Data: format(new Date(l.created_at), "dd/MM/yyyy HH:mm"),
    })));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Logs de Atividade</h1>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={!data?.logs?.length}>
          <Download className="h-4 w-4 mr-1" /> Exportar CSV
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por ação..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <>
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Admin</TableHead>
                  <TableHead>Ação</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Data</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {!data?.logs?.length && (
                  <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-8">Nenhum log encontrado</TableCell></TableRow>
                )}
                {data?.logs?.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{l.admin_nome}</TableCell>
                    <TableCell><Badge variant="outline">{l.action}</Badge></TableCell>
                    <TableCell className="text-sm text-muted-foreground">{l.target_type || "—"}</TableCell>
                    <TableCell className="text-sm">{format(new Date(l.created_at), "dd/MM/yyyy HH:mm", { locale: ptBR })}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <AdminPagination page={page} pageSize={pageSize} total={data?.total || 0} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
