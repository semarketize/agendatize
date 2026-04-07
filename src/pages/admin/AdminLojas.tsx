import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink, Search, Download, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { exportToCsv } from "@/utils/exportCsv";
import { AdminLojaDetalhes } from "@/components/admin/AdminLojaDetalhes";

export default function AdminLojas() {
  const [search, setSearch] = useState("");
  const [selectedLoja, setSelectedLoja] = useState<any>(null);

  const { data: lojas, isLoading } = useQuery({
    queryKey: ["admin-lojas"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("loja_publica")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  const filtered = (lojas || []).filter((l) => {
    if (!search) return true;
    const info = l.prestador_info as Record<string, unknown> | null;
    const nome = ((info?.nome_negocio as string) || (info?.full_name as string) || "").toLowerCase();
    return nome.includes(search.toLowerCase());
  });

  const handleExport = () => {
    if (!filtered.length) return;
    exportToCsv("lojas", filtered.map((l) => {
      const info = l.prestador_info as Record<string, unknown> | null;
      return {
        Prestador: (info?.nome_negocio as string) || (info?.full_name as string) || "Sem nome",
        Status: l.ativa ? "Ativa" : "Inativa",
        Serviços: Array.isArray(l.servicos) ? l.servicos.length : 0,
        Profissionais: Array.isArray(l.profissionais) ? l.profissionais.length : 0,
      };
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gestão de Lojas</h1>
        <Button variant="outline" size="sm" onClick={handleExport} disabled={!filtered.length}>
          <Download className="h-4 w-4 mr-1" /> Exportar CSV
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por prestador..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Prestador</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Serviços</TableHead>
                <TableHead>Profissionais</TableHead>
                <TableHead>Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && (
                <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-8">Nenhuma loja encontrada</TableCell></TableRow>
              )}
              {filtered.map((l) => {
                const info = l.prestador_info as Record<string, unknown> | null;
                const nome = (info?.nome_negocio as string) || (info?.full_name as string) || "Sem nome";
                return (
                  <TableRow key={l.id} className="cursor-pointer" onClick={() => setSelectedLoja(l)}>
                    <TableCell className="font-medium">{nome}</TableCell>
                    <TableCell><Badge variant={l.ativa ? "default" : "secondary"}>{l.ativa ? "Ativa" : "Inativa"}</Badge></TableCell>
                    <TableCell>{Array.isArray(l.servicos) ? l.servicos.length : 0}</TableCell>
                    <TableCell>{Array.isArray(l.profissionais) ? l.profissionais.length : 0}</TableCell>
                    <TableCell onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedLoja(l)}>
                          <Eye className="h-4 w-4 mr-1" /> Detalhes
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => window.open((l as any).slug ? `/agendamento/${(l as any).slug}` : `/agendamento-publico?prestador=${l.prestador_id}`, "_blank")}>
                          <ExternalLink className="h-4 w-4 mr-1" /> Ver Loja
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <AdminLojaDetalhes loja={selectedLoja} onClose={() => setSelectedLoja(null)} />
    </div>
  );
}
