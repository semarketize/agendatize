import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/utils/dateUtils";
import { format, addDays, addMinutes, parseISO, isBefore, isAfter, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Clock, User, CheckCircle2, ChevronLeft, ChevronRight,
  Scissors, Calendar as CalendarIcon, Tag, MessageCircle
} from "lucide-react";

interface LojaData {
  prestador_id: string;
  prestador_info: any;
  servicos: any[];
  profissionais: any[];
  configuracoes_horario_json: string | null;
  bloqueios_horario: any[];
  agendamentos: any[];
  ativa: boolean;
}

const stepVariants = {
  enter: { opacity: 0, x: 40 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: -40 },
};

export default function AgendamentoPublico() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const prestadorId = searchParams.get("prestador");

  const [loading, setLoading] = useState(true);
  const [loja, setLoja] = useState<LojaData | null>(null);
  const [step, setStep] = useState(0);

  // Step 1
  const [selectedServico, setSelectedServico] = useState<any>(null);
  // Step 2
  const [selectedProfissional, setSelectedProfissional] = useState<any | null>(null);
  // Step 3
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  // Step 4
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [clienteEmail, setClienteEmail] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [cupomCodigo, setCupomCodigo] = useState("");
  const [cupomAplicado, setCupomAplicado] = useState<any>(null);
  const [cupomLoading, setCupomLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Fetch fresh agendamentos from DB (not cached loja_publica snapshot)
  const [freshAgendamentos, setFreshAgendamentos] = useState<any[]>([]);

  const [prestadorBloqueado, setPrestadorBloqueado] = useState(false);

  useEffect(() => {
    if (!prestadorId) return;
    (async () => {
      // Check if provider is blocked
      const { data: profile } = await supabase
        .from("profiles")
        .select("bloqueado")
        .eq("id", prestadorId)
        .maybeSingle();
      if (profile?.bloqueado) {
        setPrestadorBloqueado(true);
        setLoading(false);
        return;
      }

      const { data, error } = await supabase
        .from("loja_publica")
        .select("*")
        .eq("prestador_id", prestadorId)
        .eq("ativa", true)
        .maybeSingle();
      if (error || !data) {
        setLoja(null);
      } else {
        setLoja(data as any);
      }
      setLoading(false);
    })();
  }, [prestadorId]);

  // Fetch fresh agendamentos whenever date changes
  useEffect(() => {
    if (!prestadorId || !selectedDate) return;
    const dayStart = new Date(selectedDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(selectedDate);
    dayEnd.setHours(23, 59, 59, 999);
    supabase
      .from("agendamentos")
      .select("data_hora, data_fim, profissional_id, status")
      .eq("prestador_id", prestadorId)
      .gte("data_hora", dayStart.toISOString())
      .lte("data_hora", dayEnd.toISOString())
      .neq("status", "cancelado")
      .then(({ data }) => setFreshAgendamentos(data || []));
  }, [prestadorId, selectedDate]);

  const corPrimaria = loja?.prestador_info?.cor_primaria || "#3b82f6";

  // Profissionais that serve the selected service
  const profissionaisFiltrados = useMemo(() => {
    if (!loja || !selectedServico) return [];
    return (loja.profissionais || []).filter((p: any) =>
      p.ativo && p.servicos_ids?.includes(selectedServico.id)
    );
  }, [loja, selectedServico]);

  // Parse horarios
  const horarios = useMemo(() => {
    if (!loja?.configuracoes_horario_json) return [];
    try { return JSON.parse(loja.configuracoes_horario_json); } catch { return []; }
  }, [loja]);

  // Generate slots for selected date
  const slots = useMemo(() => {
    if (!selectedDate || !selectedServico || !horarios.length) return [];
    const dayOfWeek = selectedDate.getDay();
    const config = horarios.find((h: any) => h.dia_semana === dayOfWeek && h.ativo);
    if (!config) return [];

    const duracao = selectedServico.duracao || 30;
    const buffer = config.tempo_buffer || 0;

    const toMinutes = (t: string) => {
      const [h, m] = t.split(":").map(Number);
      return h * 60 + m;
    };

    const inicio = toMinutes(config.horario_inicio);
    const fim = toMinutes(config.horario_fim);
    const intInicio = config.intervalo_inicio ? toMinutes(config.intervalo_inicio) : null;
    const intFim = config.intervalo_fim ? toMinutes(config.intervalo_fim) : null;

    const generated: string[] = [];
    for (let min = inicio; min + duracao <= fim; min += duracao + buffer) {
      // Skip if slot overlaps with break
      if (intInicio !== null && intFim !== null) {
        const slotEnd = min + duracao;
        if (min < intFim && slotEnd > intInicio) continue;
      }
      generated.push(`${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`);
    }

    // Remove slots occupied by existing agendamentos
    const agendamentosParaFiltrar = freshAgendamentos.length > 0 ? freshAgendamentos : (loja?.agendamentos || []);
    return generated.filter((slot) => {
      const slotStart = new Date(selectedDate);
      const [h, m] = slot.split(":").map(Number);
      slotStart.setHours(h, m, 0, 0);
      const slotEnd = addMinutes(slotStart, duracao);

      // Check against agendamentos
      for (const ag of agendamentosParaFiltrar) {
        if (ag.status === "cancelado") continue;
        // If a professional is selected, only filter agendamentos for that professional
        if (selectedProfissional && selectedProfissional.id !== "sem-preferencia" && ag.profissional_id && ag.profissional_id !== selectedProfissional.id) continue;

        const agStart = new Date(ag.data_hora);
        const agEnd = new Date(ag.data_fim);
        const agEndWithBuffer = addMinutes(agEnd, buffer);

        if (isBefore(slotStart, agEndWithBuffer) && isAfter(slotEnd, agStart)) return false;
      }

      // Check against bloqueios
      for (const bl of (loja?.bloqueios_horario || [])) {
        if (!bl.ativo) continue;
        const blStart = new Date(bl.data_inicio);
        const blEnd = new Date(bl.data_fim);
        if (isBefore(slotStart, blEnd) && isAfter(slotEnd, blStart)) return false;
      }

      // Don't show past slots for today
      if (isSameDay(selectedDate, new Date()) && isBefore(slotStart, new Date())) return false;

      return true;
    });
  }, [selectedDate, selectedServico, horarios, freshAgendamentos, loja, selectedProfissional]);

  // Disabled days for calendar (no config or in the past)
  const disabledDays = useMemo(() => {
    const activeDays = new Set(horarios.filter((h: any) => h.ativo).map((h: any) => h.dia_semana));
    return (date: Date) => {
      if (isBefore(date, new Date()) && !isSameDay(date, new Date())) return true;
      if (isAfter(date, addDays(new Date(), 30))) return true;
      return !activeDays.has(date.getDay());
    };
  }, [horarios]);

  const valorOriginal = selectedServico?.preco || 0;
  const desconto = cupomAplicado
    ? cupomAplicado.tipo_desconto === "percentual"
      ? valorOriginal * (cupomAplicado.valor_desconto / 100)
      : cupomAplicado.valor_desconto
    : 0;
  const valorFinal = Math.max(0, valorOriginal - desconto);

  const aplicarCupom = async () => {
    if (!cupomCodigo.trim() || !prestadorId) return;
    setCupomLoading(true);
    try {
      const { data, error } = await supabase
        .from("cupons")
        .select("*")
        .eq("prestador_id", prestadorId)
        .eq("codigo", cupomCodigo.trim().toUpperCase())
        .eq("ativo", true)
        .maybeSingle();

      if (error || !data) {
        toast({ title: "Cupom inválido", variant: "destructive" });
        setCupomAplicado(null);
        setCupomLoading(false);
        return;
      }

      if (data.data_validade && isBefore(new Date(data.data_validade), new Date())) {
        toast({ title: "Cupom expirado", variant: "destructive" });
        setCupomAplicado(null);
        setCupomLoading(false);
        return;
      }

      if (data.usos_maximos && data.usos_maximos > 0 && (data.usos_atuais || 0) >= data.usos_maximos) {
        toast({ title: "Cupom esgotado", variant: "destructive" });
        setCupomAplicado(null);
        setCupomLoading(false);
        return;
      }

      setCupomAplicado(data);
      toast({ title: "Cupom aplicado!" });
    } catch {
      toast({ title: "Erro ao validar cupom", variant: "destructive" });
    }
    setCupomLoading(false);
  };

  const confirmar = async () => {
    if (!clienteNome.trim() || !clienteTelefone.trim() || !selectedSlot || !selectedDate || !selectedServico || !prestadorId) {
      toast({ title: "Preencha todos os campos obrigatórios", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const dataHora = new Date(selectedDate);
      const [h, m] = selectedSlot.split(":").map(Number);
      dataHora.setHours(h, m, 0, 0);
      const dataFim = addMinutes(dataHora, selectedServico.duracao || 30);

      const profId = selectedProfissional && selectedProfissional.id !== "sem-preferencia"
        ? selectedProfissional.id : null;

      const { error } = await supabase.from("agendamentos").insert({
        prestador_id: prestadorId,
        servico_id: selectedServico.id,
        profissional_id: profId,
        data_hora: dataHora.toISOString(),
        data_fim: dataFim.toISOString(),
        cliente_nome: clienteNome.trim(),
        cliente_telefone: clienteTelefone.trim(),
        cliente_email: clienteEmail.trim() || null,
        observacoes: observacoes.trim() || null,
        valor_final: valorFinal,
        valor_desconto: desconto > 0 ? desconto : 0,
        cupom_aplicado: cupomAplicado?.codigo || null,
      });

      if (error) throw error;

      // Increment coupon usage
      if (cupomAplicado) {
        await supabase.from("cupons").update({
          usos_atuais: (cupomAplicado.usos_atuais || 0) + 1,
        }).eq("id", cupomAplicado.id);
      }

      navigate("/agendamento-confirmado", {
        state: {
          servico: selectedServico,
          profissional: profId ? selectedProfissional : null,
          dataHora: dataHora.toISOString(),
          valorFinal,
          desconto,
          prestadorInfo: loja?.prestador_info,
        },
      });
    } catch (err: any) {
      toast({ title: "Erro ao confirmar agendamento", description: err?.message, variant: "destructive" });
    }
    setSubmitting(false);
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <Loader2 className="h-10 w-10 animate-spin text-primary" />
    </div>
  );

  if (prestadorBloqueado) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center gap-4">
      <CalendarIcon className="h-16 w-16 text-muted-foreground" />
      <h1 className="text-2xl font-bold text-foreground">Loja temporariamente indisponível</h1>
      <p className="text-muted-foreground">Esta loja está temporariamente fora do ar. Tente novamente mais tarde.</p>
    </div>
  );

  if (!loja) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-background p-6 text-center gap-4">
      <CalendarIcon className="h-16 w-16 text-muted-foreground" />
      <h1 className="text-2xl font-bold text-foreground">Loja não encontrada</h1>
      <p className="text-muted-foreground">Esta loja não existe ou não está ativa no momento.</p>
    </div>
  );

  const stepTitles = ["Serviço", "Profissional", "Data e Horário", "Seus Dados"];

  return (
    <div className="min-h-screen bg-background" style={{ "--dynamic-primary": corPrimaria } as any}>
      {/* Header */}
      <header className="border-b bg-card px-4 py-4 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          {loja.prestador_info?.logo_url && (
            <img src={loja.prestador_info.logo_url} alt="Logo" className="h-10 w-10 rounded-full object-cover" />
          )}
          <div>
            <h1 className="font-bold text-foreground text-lg leading-tight">
              {loja.prestador_info?.nome_negocio || "Agendamento Online"}
            </h1>
            <p className="text-xs text-muted-foreground">Agende seu horário</p>
          </div>
        </div>
      </header>

      {/* Stepper */}
      <div className="max-w-2xl mx-auto px-4 pt-6 pb-2">
        <div className="flex items-center justify-between mb-6">
          {stepTitles.map((title, i) => (
            <div key={i} className="flex flex-col items-center flex-1">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors ${
                  i <= step ? "text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}
                style={i <= step ? { backgroundColor: corPrimaria } : {}}
              >
                {i < step ? <CheckCircle2 className="h-5 w-5" /> : i + 1}
              </div>
              <span className={`text-[10px] mt-1 ${i <= step ? "font-semibold text-foreground" : "text-muted-foreground"}`}>
                {title}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="max-w-2xl mx-auto px-4 pb-24">
        <AnimatePresence mode="wait">
          <motion.div key={step} variants={stepVariants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.25 }}>
            {/* Step 0: Serviço */}
            {step === 0 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-foreground">Escolha um serviço</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(loja.servicos || []).filter((s: any) => s.ativo).map((s: any) => (
                    <Card
                      key={s.id}
                      className={`cursor-pointer transition-all hover:shadow-md ${selectedServico?.id === s.id ? "ring-2 shadow-md" : ""}`}
                      style={selectedServico?.id === s.id ? { borderColor: corPrimaria } : {}}
                      onClick={() => { setSelectedServico(s); setSelectedProfissional(null); setSelectedDate(undefined); setSelectedSlot(null); }}
                    >
                      <CardContent className="p-4 flex gap-3">
                        {s.imagem_url ? (
                          <img src={s.imagem_url} alt={s.nome} className="h-16 w-16 rounded-lg object-cover flex-shrink-0" />
                        ) : (
                          <div className="h-16 w-16 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: s.cor || corPrimaria + "22" }}>
                            <Scissors className="h-6 w-6" style={{ color: s.cor || corPrimaria }} />
                          </div>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">{s.nome}</p>
                          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" /> {s.duracao}min
                          </div>
                          <p className="font-bold mt-1" style={{ color: corPrimaria }}>{formatCurrency(s.preco)}</p>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
                <Button className="w-full mt-4" disabled={!selectedServico} onClick={() => setStep(1)} style={{ backgroundColor: corPrimaria }}>
                  Continuar <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            )}

            {/* Step 1: Profissional */}
            {step === 1 && (
              <div className="space-y-3">
                <h2 className="text-lg font-semibold text-foreground">Escolha um profissional</h2>
                <Card
                  className={`cursor-pointer transition-all ${selectedProfissional?.id === "sem-preferencia" ? "ring-2 shadow-md" : ""}`}
                  style={selectedProfissional?.id === "sem-preferencia" ? { borderColor: corPrimaria } : {}}
                  onClick={() => { setSelectedProfissional({ id: "sem-preferencia", nome: "Sem preferência" }); setSelectedDate(undefined); setSelectedSlot(null); }}
                >
                  <CardContent className="p-4 flex items-center gap-3">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                      <User className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <p className="font-medium text-foreground">Sem preferência</p>
                  </CardContent>
                </Card>
                {profissionaisFiltrados.map((p: any) => (
                  <Card
                    key={p.id}
                    className={`cursor-pointer transition-all hover:shadow-md ${selectedProfissional?.id === p.id ? "ring-2 shadow-md" : ""}`}
                    style={selectedProfissional?.id === p.id ? { borderColor: corPrimaria } : {}}
                    onClick={() => { setSelectedProfissional(p); setSelectedDate(undefined); setSelectedSlot(null); }}
                  >
                    <CardContent className="p-4 flex items-center gap-3">
                      {p.foto_perfil_url ? (
                        <img src={p.foto_perfil_url} alt={p.nome} className="h-12 w-12 rounded-full object-cover" />
                      ) : (
                        <div className="h-12 w-12 rounded-full flex items-center justify-center" style={{ backgroundColor: (p.cor || "#10b981") + "22" }}>
                          <User className="h-5 w-5" style={{ color: p.cor || "#10b981" }} />
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-foreground">{p.nome}</p>
                        {p.descricao && <p className="text-xs text-muted-foreground line-clamp-1">{p.descricao}</p>}
                      </div>
                    </CardContent>
                  </Card>
                ))}
                <div className="flex gap-2 mt-4">
                  <Button variant="outline" onClick={() => setStep(0)} className="flex-1">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button className="flex-1" disabled={!selectedProfissional} onClick={() => setStep(2)} style={{ backgroundColor: corPrimaria }}>
                    Continuar <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 2: Data e Horário */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Escolha data e horário</h2>
                <div className="flex justify-center">
                  <Calendar
                    mode="single"
                    selected={selectedDate}
                    onSelect={(d) => { setSelectedDate(d); setSelectedSlot(null); }}
                    disabled={disabledDays}
                    locale={ptBR}
                    fromDate={new Date()}
                    toDate={addDays(new Date(), 30)}
                  />
                </div>
                {selectedDate && (
                  <div>
                    <p className="text-sm font-medium text-foreground mb-2">
                      Horários disponíveis — {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                    </p>
                    {slots.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nenhum horário disponível nesta data.</p>
                    ) : (
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                        {slots.map((slot) => (
                          <Button
                            key={slot}
                            variant={selectedSlot === slot ? "default" : "outline"}
                            size="sm"
                            onClick={() => setSelectedSlot(slot)}
                            style={selectedSlot === slot ? { backgroundColor: corPrimaria } : {}}
                            className="text-sm"
                          >
                            {slot}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                <div className="flex gap-2 mt-4">
                  <Button variant="outline" onClick={() => setStep(1)} className="flex-1">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button className="flex-1" disabled={!selectedSlot} onClick={() => setStep(3)} style={{ backgroundColor: corPrimaria }}>
                    Continuar <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: Dados do Cliente */}
            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-lg font-semibold text-foreground">Seus dados</h2>

                {/* Resumo */}
                <Card>
                  <CardContent className="p-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Serviço</span>
                      <span className="font-medium text-foreground">{selectedServico?.nome}</span>
                    </div>
                    {selectedProfissional && selectedProfissional.id !== "sem-preferencia" && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Profissional</span>
                        <span className="font-medium text-foreground">{selectedProfissional.nome}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Data/Hora</span>
                      <span className="font-medium text-foreground">
                        {selectedDate && format(selectedDate, "dd/MM/yyyy", { locale: ptBR })} às {selectedSlot}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Duração</span>
                      <span className="font-medium text-foreground">{selectedServico?.duracao}min</span>
                    </div>
                    <div className="border-t pt-2 flex justify-between">
                      <span className="text-muted-foreground">Valor</span>
                      <div className="text-right">
                        {desconto > 0 && (
                          <span className="line-through text-muted-foreground mr-2 text-xs">{formatCurrency(valorOriginal)}</span>
                        )}
                        <span className="font-bold" style={{ color: corPrimaria }}>{formatCurrency(valorFinal)}</span>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <div className="space-y-3">
                  <div>
                    <Label>Nome *</Label>
                    <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Seu nome completo" maxLength={100} />
                  </div>
                  <div>
                    <Label>Telefone *</Label>
                    <Input value={clienteTelefone} onChange={(e) => setClienteTelefone(e.target.value)} placeholder="(11) 99999-9999" maxLength={20} />
                  </div>
                  <div>
                    <Label>Email (opcional)</Label>
                    <Input value={clienteEmail} onChange={(e) => setClienteEmail(e.target.value)} placeholder="seu@email.com" type="email" maxLength={255} />
                  </div>
                  <div>
                    <Label>Observações (opcional)</Label>
                    <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Alguma observação..." maxLength={500} rows={2} />
                  </div>

                  {/* Cupom */}
                  <div>
                    <Label>Cupom de desconto</Label>
                    <div className="flex gap-2">
                      <Input
                        value={cupomCodigo}
                        onChange={(e) => setCupomCodigo(e.target.value.toUpperCase())}
                        placeholder="CODIGO"
                        maxLength={30}
                        className="uppercase"
                      />
                      <Button variant="outline" onClick={aplicarCupom} disabled={cupomLoading || !cupomCodigo.trim()}>
                        {cupomLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tag className="h-4 w-4" />}
                      </Button>
                    </div>
                    {cupomAplicado && (
                      <Badge className="mt-1 text-xs" style={{ backgroundColor: corPrimaria }}>
                        {cupomAplicado.tipo_desconto === "percentual"
                          ? `${cupomAplicado.valor_desconto}% de desconto`
                          : `${formatCurrency(cupomAplicado.valor_desconto)} de desconto`}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  <Button variant="outline" onClick={() => setStep(2)} className="flex-1">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button
                    className="flex-1"
                    disabled={submitting || !clienteNome.trim() || !clienteTelefone.trim()}
                    onClick={confirmar}
                    style={{ backgroundColor: corPrimaria }}
                  >
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <CheckCircle2 className="h-4 w-4 mr-1" />}
                    Confirmar
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
