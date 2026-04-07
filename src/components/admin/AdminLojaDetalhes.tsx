import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  loja: any | null;
  onClose: () => void;
}

export function AdminLojaDetalhes({ loja, onClose }: Props) {
  if (!loja) return null;

  const info = loja.prestador_info as Record<string, unknown> | null;
  const nome = (info?.nome_negocio as string) || (info?.full_name as string) || "Sem nome";
  const servicos = Array.isArray(loja.servicos) ? loja.servicos : [];
  const profissionais = Array.isArray(loja.profissionais) ? loja.profissionais : [];
  const horarios = (() => {
    try {
      return loja.configuracoes_horario_json ? JSON.parse(loja.configuracoes_horario_json) : [];
    } catch {
      return [];
    }
  })();

  const diasSemana = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

  return (
    <Dialog open={!!loja} onOpenChange={() => onClose()}>
      <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Detalhes da Loja</DialogTitle>
        </DialogHeader>

        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-bold text-lg">{nome}</p>
              <Badge variant={loja.ativa ? "default" : "secondary"}>{loja.ativa ? "Ativa" : "Inativa"}</Badge>
            </div>
            <Button variant="outline" size="sm" onClick={() => window.open(loja.slug ? `/agendamento/${loja.slug}` : `/agendamento-publico?prestador=${loja.prestador_id}`, "_blank")}>
              <ExternalLink className="h-4 w-4 mr-1" /> Ver Loja
            </Button>
          </div>

          {info?.email && <p className="text-sm text-muted-foreground">Email: {info.email as string}</p>}
          {info?.telefone && <p className="text-sm text-muted-foreground">Telefone: {info.telefone as string}</p>}
          {info?.endereco && <p className="text-sm text-muted-foreground">Endereço: {info.endereco as string}</p>}

          {/* Serviços */}
          <div>
            <p className="font-semibold text-sm mb-2">Serviços ({servicos.length})</p>
            {servicos.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum serviço cadastrado</p>
            ) : (
              <div className="space-y-1">
                {servicos.map((s: any) => (
                  <div key={s.id} className="flex justify-between items-center text-sm border rounded-md px-3 py-2">
                    <span>{s.nome}</span>
                    <div className="flex gap-2 text-muted-foreground text-xs">
                      <span>{s.duracao}min</span>
                      <span>R$ {Number(s.preco).toFixed(2)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Profissionais */}
          <div>
            <p className="font-semibold text-sm mb-2">Profissionais ({profissionais.length})</p>
            {profissionais.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum profissional cadastrado</p>
            ) : (
              <div className="space-y-1">
                {profissionais.map((p: any) => (
                  <div key={p.id} className="flex justify-between items-center text-sm border rounded-md px-3 py-2">
                    <span>{p.nome}</span>
                    {p.email && <span className="text-xs text-muted-foreground">{p.email}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Horários */}
          <div>
            <p className="font-semibold text-sm mb-2">Horários Configurados</p>
            {horarios.length === 0 ? (
              <p className="text-xs text-muted-foreground">Nenhum horário configurado</p>
            ) : (
              <div className="space-y-1">
                {horarios.filter((h: any) => h.ativo).map((h: any) => (
                  <div key={h.id} className="flex justify-between items-center text-sm border rounded-md px-3 py-2">
                    <span>{diasSemana[h.dia_semana] || `Dia ${h.dia_semana}`}</span>
                    <span className="text-xs text-muted-foreground">{h.horario_inicio} - {h.horario_fim}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
