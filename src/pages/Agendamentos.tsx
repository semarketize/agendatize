import { useState } from "react";
import { format, startOfMonth, endOfMonth } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Search, Phone, CheckCircle, XCircle, Clock, MessageCircle, Plus, CalendarX2, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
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
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Agendamentos</h1>
          <p className="text-sm text-muted-foreground">Gerencie e acompanhe todos os seus agendamentos</p>
        </div>
        <Button onClick={() => setModalOpen(true)} className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 shadow-sm">
          <Plus className="mr-2 h-4 w-4" /> Novo Agendamento
        </Button>
      </div>

      <NovoAgendamentoModal open={modalOpen} onOpenChange={setModalOpen} />

      {/* Filters */}
      <Card className="border-0 shadow-sm">
        <CardContent className="pt-5 pb-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">De</label>
              <Input type="date" value={dateStart} onChange={(e) => setDateStart(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Até</label>
              <Input type="date" value={dateEnd} onChange={(e) => setDateEnd(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Status</label>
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
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Buscar</label>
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
        <div className="grid gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardContent className="py-4">
                <div className="flex items-center gap-4">
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-4 w-56" />
                  </div>
                  <Skeleton className="h-8 w-20" />
                  <Skeleton className="h-8 w-20" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : agendamentos.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <CalendarX2 className="h-16 w-16 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-lg font-semibold text-foreground mb-1">Nenhum agendamento encontrado</h3>
            <p className="text-sm text-muted-foreground mb-4">Tente ajustar os filtros ou crie um novo agendamento.</p>
            <Button variant="outline" onClick={() => setModalOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> Criar Agendamento
            </Button>
          </CardContent>
        </Card>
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
    <Card className="border-0 shadow-sm hover:shadow-md transition-all duration-200">
      <CardContent className="py-4 flex flex-col md:flex-row md:items-center gap-4 group">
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
