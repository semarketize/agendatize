import { useState, useEffect } from "react";
import { formatPhoneBR } from "@/utils/phoneMask";
import { format, addMinutes } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServicos } from "@/hooks/useServicos";
import { useProfissionais } from "@/hooks/useProfissionais";
import { useUpdateAgendamento, type AgendamentoWithServico } from "@/hooks/useAgendamentos";
import { toast } from "@/hooks/use-toast";
import { timeSlots } from "@/utils/dateUtils";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  agendamento: AgendamentoWithServico | null;
}

export default function EditarAgendamentoModal({ open, onOpenChange, agendamento }: Props) {
  const { data: servicos = [] } = useServicos();
  const { data: profissionais = [] } = useProfissionais();
  const updateMutation = useUpdateAgendamento();

  const [servicoId, setServicoId] = useState("");
  const [profissionalId, setProfissionalId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("09:00");
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [clienteEmail, setClienteEmail] = useState("");
  const [observacoes, setObservacoes] = useState("");

  useEffect(() => {
    if (agendamento && open) {
      setServicoId(agendamento.servico_id || "");
      setProfissionalId(agendamento.profissional_id || "");
      const d = new Date(agendamento.data_hora);
      setDate(format(d, "yyyy-MM-dd"));
      setTime(format(d, "HH:mm"));
      setClienteNome(agendamento.cliente_nome || "");
      setClienteTelefone(agendamento.cliente_telefone || "");
      setClienteEmail(agendamento.cliente_email || "");
      setObservacoes(agendamento.observacoes || "");
    }
  }, [agendamento, open]);

  const handleSave = async () => {
    if (!agendamento) return;
    if (!servicoId || !clienteNome || !clienteTelefone) {
      toast({ title: "Preencha os campos obrigatórios", variant: "destructive" });
      return;
    }
    const servico = servicos.find((s) => s.id === servicoId);
    const startDate = new Date(`${date}T${time}:00`);
    const endDate = addMinutes(startDate, servico?.duracao || 30);

    try {
      await updateMutation.mutateAsync({
        id: agendamento.id,
        servico_id: servicoId,
        profissional_id: profissionalId || null,
        data_hora: startDate.toISOString(),
        data_fim: endDate.toISOString(),
        valor_final: servico?.preco || 0,
        cliente_nome: clienteNome,
        cliente_telefone: clienteTelefone,
        cliente_email: clienteEmail || null,
        observacoes: observacoes || null,
      });
      toast({ title: "Agendamento atualizado!" });
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: "Erro ao atualizar", description: err?.message, variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar Agendamento</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div>
            <Label>Serviço *</Label>
            <Select value={servicoId} onValueChange={setServicoId}>
              <SelectTrigger><SelectValue placeholder="Selecione um serviço" /></SelectTrigger>
              <SelectContent>
                {servicos.filter(s => s.ativo).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.nome} - R$ {Number(s.preco).toFixed(2)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Profissional</Label>
            <Select value={profissionalId} onValueChange={setProfissionalId}>
              <SelectTrigger><SelectValue placeholder="Sem preferência" /></SelectTrigger>
              <SelectContent>
                {profissionais.filter(p => p.ativo).map((p) => (
                  <SelectItem key={p.id} value={p.id}>{p.nome}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Data *</Label>
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div>
              <Label>Horário *</Label>
              <Select value={time} onValueChange={setTime}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {timeSlots.map((t) => (<SelectItem key={t} value={t}>{t}</SelectItem>))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div>
            <Label>Nome do Cliente *</Label>
            <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Telefone *</Label>
              <Input value={clienteTelefone} onChange={(e) => setClienteTelefone(formatPhoneBR(e.target.value))} maxLength={16} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={clienteEmail} onChange={(e) => setClienteEmail(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Salvando..." : "Salvar Alterações"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}