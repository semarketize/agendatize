import { useAdminCupons } from "@/hooks/admin/useAdminCupons";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { exportToCsv } from "@/utils/exportCsv";
import { toast } from "sonner";

export default function AdminCupons() {
  const { data: cupons, isLoading, search, setSearch, toggleAtivo } = useAdminCupons();

  const handleExport = () => {
    if (!cupons?.length) return;
    exportToCsv("cupons", cupons.map((c) => ({
      Código: c.codigo,
      Prestador: c.prestador_nome,
      Tipo: c.tipo_desconto,
      Valor: c.valor_desconto,
      Usos: `${c.usos_atuais || 0}/${c.usos_maximos || "∞"}`,
      Ativo: c.ativo ? "Sim" : "Não",
      Validade: c.data_validade ? format(new Date(c.data_validade), "dd/MM/yyyy") : "Sem validade",
    })));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gestão de Cupons</h1>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={!cupons?.length}>
          <Download className="h-4 w-4 mr-1" /> Exportar CSV
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por código..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Prestador</TableHead>
                <TableHead>Desconto</TableHead>
                <TableHead>Usos</TableHead>
                <TableHead>Validade</TableHead>
                <TableHead>Ativo</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!cupons?.length && (
                <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Nenhum cupom encontrado</TableCell></TableRow>
              )}
              {cupons?.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono font-medium">{c.codigo}</TableCell>
                  <TableCell>{c.prestador_nome}</TableCell>
                  <TableCell>
                    <Badge variant="secondary">
                      {c.tipo_desconto === "percentual" ? `${c.valor_desconto}%` : `R$ ${c.valor_desconto}`}
                    </Badge>
                  </TableCell>
                  <TableCell>{c.usos_atuais || 0}/{c.usos_maximos || "∞"}</TableCell>
                  <TableCell className="text-sm">
                    {c.data_validade ? format(new Date(c.data_validade), "dd/MM/yyyy", { locale: ptBR }) : "—"}
                  </TableCell>
                  <TableCell>
                    <Switch
                      checked={!!c.ativo}
                      onCheckedChange={(checked) => {
                        toggleAtivo.mutate({ id: c.id, ativo: checked }, {
                          onSuccess: () => toast.success(checked ? "Cupom ativado" : "Cupom desativado"),
                          onError: () => toast.error("Erro ao alterar cupom"),
                        });
                      }}
                    />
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
