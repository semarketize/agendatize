import { useState } from "react";
import { formatPhoneBR } from "@/utils/phoneMask";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useServicos } from "@/hooks/useServicos";
import { useProfissionais } from "@/hooks/useProfissionais";
import { useCreateAgendamento } from "@/hooks/useAgendamentos";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "@/hooks/use-toast";
import { timeSlots } from "@/utils/dateUtils";
import { addMinutes } from "date-fns";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedDate?: Date;
}

export default function NovoAgendamentoModal({ open, onOpenChange, selectedDate }: Props) {
  const { user } = useAuth();
  const { data: servicos = [] } = useServicos();
  const { data: profissionais = [] } = useProfissionais();
  const createMutation = useCreateAgendamento();

  const [servicoId, setServicoId] = useState("");
  const [profissionalId, setProfissionalId] = useState("");
  const [date, setDate] = useState(selectedDate ? format(selectedDate, "yyyy-MM-dd") : format(new Date(), "yyyy-MM-dd"));
  const [time, setTime] = useState("09:00");
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [clienteEmail, setClienteEmail] = useState("");
  const [observacoes, setObservacoes] = useState("");

  const reset = () => {
    setServicoId(""); setProfissionalId(""); setTime("09:00");
    setClienteNome(""); setClienteTelefone(""); setClienteEmail(""); setObservacoes("");
  };

  const handleSave = async () => {
    if (!servicoId || !clienteNome || !clienteTelefone) {
      toast({ title: "Preencha os campos obrigatórios", variant: "destructive" });
      return;
    }
    const servico = servicos.find((s) => s.id === servicoId);
    const startDate = new Date(`${date}T${time}:00`);
    const endDate = addMinutes(startDate, servico?.duracao || 30);

    try {
      await createMutation.mutateAsync({
        prestador_id: user!.id,
        servico_id: servicoId,
        profissional_id: profissionalId || null,
        data_hora: startDate.toISOString(),
        data_fim: endDate.toISOString(),
        cliente_nome: clienteNome,
        cliente_telefone: clienteTelefone,
        cliente_email: clienteEmail || null,
        observacoes: observacoes || null,
        valor_final: servico?.preco || 0,
      });
      toast({ title: "Agendamento criado!" });
      reset();
      onOpenChange(false);
    } catch (err: any) {
      toast({ title: "Erro ao criar agendamento", description: err?.message || "Tente novamente.", variant: "destructive" });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo Agendamento</DialogTitle>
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
            <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Nome completo" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Telefone *</Label>
              <Input value={clienteTelefone} onChange={(e) => setClienteTelefone(formatPhoneBR(e.target.value))} placeholder="(11) 99999-9999" maxLength={16} />
            </div>
            <div>
              <Label>Email</Label>
              <Input type="email" value={clienteEmail} onChange={(e) => setClienteEmail(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Observações</Label>
            <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Notas sobre o agendamento..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={handleSave} disabled={createMutation.isPending}>
            {createMutation.isPending ? "Salvando..." : "Salvar"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
