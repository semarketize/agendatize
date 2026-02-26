import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminLojas() {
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

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Gestão de Lojas</h1>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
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
              {lojas?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    Nenhuma loja encontrada
                  </TableCell>
                </TableRow>
              )}
              {lojas?.map((l) => {
                const info = l.prestador_info as Record<string, unknown> | null;
                const nome = (info?.nome_negocio as string) || (info?.full_name as string) || "Sem nome";
                const servicos = Array.isArray(l.servicos) ? l.servicos.length : 0;
                const profissionais = Array.isArray(l.profissionais) ? l.profissionais.length : 0;

                return (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{nome}</TableCell>
                    <TableCell>
                      <Badge variant={l.ativa ? "default" : "secondary"}>
                        {l.ativa ? "Ativa" : "Inativa"}
                      </Badge>
                    </TableCell>
                    <TableCell>{servicos}</TableCell>
                    <TableCell>{profissionais}</TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          window.open(`/agendamento-publico?prestador=${l.prestador_id}`, "_blank")
                        }
                      >
                        <ExternalLink className="h-4 w-4 mr-1" />
                        Ver Loja
                      </Button>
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
