import { useState } from "react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Search, Phone, CheckCircle, XCircle, Clock, MessageCircle, Plus } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAgendamentosFiltrados, useUpdateAgendamentoStatus, type AgendamentoWithServico } from "@/hooks/useAgendamentos";
import { formatDateTime, formatCurrency } from "@/utils/dateUtils";
import { toast } from "sonner";
import NovoAgendamentoModal from "@/components/dashboard/NovoAgendamentoModal";

const statusConfig: Record<string, { label: string; className: string }> = {
  agendado: { label: "Agendado", className: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  confirmado: { label: "Confirmado", className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
  realizado: { label: "Realizado", className: "bg-primary/10 text-primary" },
  cancelado: { label: "Cancelado", className: "bg-destructive/10 text-destructive" },
};

export default function Agendamentos() {
  const now = new Date();
  const [dateStart, setDateStart] = useState(format(startOfMonth(now), "yyyy-MM-dd"));
  const [dateEnd, setDateEnd] = useState(format(endOfMonth(now), "yyyy-MM-dd"));
  const [status, setStatus] = useState("todos");
  const [busca, setBusca] = useState("");
  const [modalOpen, setModalOpen] = useState(false);

  const startISO = new Date(dateStart + "T00:00:00").toISOString();
  const endISO = new Date(dateEnd + "T23:59:59").toISOString();

  const { data: agendamentos = [], isLoading } = useAgendamentosFiltrados(startISO, endISO, status, busca);
  const updateStatus = useUpdateAgendamentoStatus();

  const handleStatusChange = async (id: string, newStatus: "agendado" | "confirmado" | "realizado" | "cancelado") => {
    try {
      await updateStatus.mutateAsync({ id, status: newStatus });
      toast.success(`Status atualizado para ${statusConfig[newStatus]?.label || newStatus}`);
    } catch {
      toast.error("Erro ao atualizar status");
    }
  };

  const openWhatsApp = (telefone: string, nome: string) => {
    const phone = telefone.replace(/\D/g, "");
    const msg = encodeURIComponent(`Olá ${nome}, tudo bem? Entrando em contato sobre seu agendamento.`);
    window.open(`https://wa.me/55${phone}?text=${msg}`, "_blank");
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-foreground">Agendamentos</h1>
        <Button onClick={() => setModalOpen(true)}>
          <Plus className="mr-2 h-4 w-4" /> Novo Agendamento
        </Button>
      </div>

      <NovoAgendamentoModal open={modalOpen} onOpenChange={setModalOpen} />

      {/* Filters */}
      <Card className="border-0 shadow-lg">
        <CardContent className="pt-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-sm font-medium text-muted-foreground">De</label>
              <Input type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Até</label>
              <Input type="date" value={dateEnd} onChange={(e) => setDateEnd(e.target.value)} />
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Status</label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos</SelectItem>
                  <SelectItem value="agendado">Agendado</SelectItem>
                  <SelectItem value="confirmado">Confirmado</SelectItem>
                  <SelectItem value="realizado">Realizado</SelectItem>
                  <SelectItem value="cancelado">Cancelado</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium text-muted-foreground">Buscar</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  className="pl-9"
                  placeholder="Nome ou telefone..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Results */}
      {isLoading ? (
        <p className="text-muted-foreground text-center py-10">Carregando...</p>
      ) : agendamentos.length === 0 ? (
        <p className="text-muted-foreground text-center py-10">Nenhum agendamento encontrado.</p>
      ) : (
        <div className="grid gap-4">
          {agendamentos.map((a) => (
            <AgendamentoCard
              key={a.id}
              agendamento={a}
              onStatusChange={handleStatusChange}
              onWhatsApp={openWhatsApp}
              updating={updateStatus.isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function AgendamentoCard({
  agendamento: a,
  onStatusChange,
  onWhatsApp,
  updating,
}: {
  agendamento: AgendamentoWithServico;
  onStatusChange: (id: string, status: "agendado" | "confirmado" | "realizado" | "cancelado") => void;
  onWhatsApp: (tel: string, nome: string) => void;
  updating: boolean;
}) {
  const cfg = statusConfig[a.status || "agendado"];

  return (
    <Card className="border-0 shadow-md hover:shadow-lg transition-shadow">
      <CardContent className="py-4 flex flex-col md:flex-row md:items-center gap-4">
        {/* Info */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-foreground">{a.cliente_nome}</span>
            <Badge className={cfg.className}>{cfg.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground flex items-center gap-1">
            <Phone className="h-3 w-3" /> {a.cliente_telefone}
          </p>
          <p className="text-sm text-muted-foreground">
            <Clock className="inline h-3 w-3 mr-1" />
            {formatDateTime(a.data_hora)}
            {a.servicos && <> · <span className="font-medium">{a.servicos.nome}</span></>}
            {a.profissionais && <> · {a.profissionais.nome}</>}
          </p>
        </div>

        {/* Value */}
        <div className="text-right shrink-0">
          <span className="text-lg font-bold text-foreground">{formatCurrency(a.valor_final || 0)}</span>
        </div>

        {/* Actions */}
        <div className="flex gap-2 shrink-0 flex-wrap">
          {a.status === "agendado" && (
            <Button size="sm" variant="outline" disabled={updating} onClick={() => onStatusChange(a.id, "confirmado")}>
              <CheckCircle className="h-4 w-4 mr-1" /> Confirmar
            </Button>
          )}
          {(a.status === "agendado" || a.status === "confirmado") && (
            <Button size="sm" disabled={updating} onClick={() => onStatusChange(a.id, "realizado")}>
              <CheckCircle className="h-4 w-4 mr-1" /> Concluir
            </Button>
          )}
          {a.status !== "cancelado" && a.status !== "realizado" && (
            <Button size="sm" variant="destructive" disabled={updating} onClick={() => onStatusChange(a.id, "cancelado")}>
              <XCircle className="h-4 w-4 mr-1" /> Cancelar
            </Button>
          )}
          <Button size="sm" variant="outline" onClick={() => onWhatsApp(a.cliente_telefone, a.cliente_nome)}>
            <MessageCircle className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
