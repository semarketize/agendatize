import { useState, useEffect, useMemo } from "react";
import { formatPhoneBR } from "@/utils/phoneMask";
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
import { format, addDays, addMinutes, isBefore, isAfter, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Clock, User, CheckCircle2, ChevronLeft, ChevronRight,
  Scissors, Calendar as CalendarIcon, Tag, MessageCircle, ClipboardList,
  MapPin, Phone, Mail, Info, ExternalLink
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

const getStepVariants = (direction: number) => ({
  enter: { opacity: 0, x: direction > 0 ? 60 : -60 },
  center: { opacity: 1, x: 0 },
  exit: { opacity: 0, x: direction > 0 ? -60 : 60 },
});

const STEP_ICONS = [Scissors, User, CalendarIcon, ClipboardList, CheckCircle2];
const STEP_LABELS = ["Serviço", "Profissional", "Data & Hora", "Seus Dados", "Confirmar"];

export default function AgendamentoPublico() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const prestadorId = searchParams.get("prestador");

  const [loading, setLoading] = useState(true);
  const [loja, setLoja] = useState<LojaData | null>(null);
  const [step, setStepRaw] = useState(0);
  const [direction, setDirection] = useState(1);
  const goToStep = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStepRaw(next);
  };
  const [showInfo, setShowInfo] = useState(false);

  // Step 0
  const [selectedServico, setSelectedServico] = useState<any>(null);
  // Step 1
  const [selectedProfissional, setSelectedProfissional] = useState<any | null>(null);
  // Step 2
  const [selectedDate, setSelectedDate] = useState<Date | undefined>();
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  // Step 3
  const [clienteNome, setClienteNome] = useState("");
  const [clienteTelefone, setClienteTelefone] = useState("");
  const [clienteEmail, setClienteEmail] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [cupomCodigo, setCupomCodigo] = useState("");
  const [cupomAplicado, setCupomAplicado] = useState<any>(null);
  const [cupomLoading, setCupomLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [freshAgendamentos, setFreshAgendamentos] = useState<any[]>([]);
  const [prestadorBloqueado, setPrestadorBloqueado] = useState(false);

  useEffect(() => {
    if (!prestadorId) return;
    (async () => {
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

  const profissionaisFiltrados = useMemo(() => {
    if (!loja || !selectedServico) return [];
    return (loja.profissionais || []).filter((p: any) =>
      p.ativo && p.servicos_ids?.includes(selectedServico.id)
    );
  }, [loja, selectedServico]);

  const horarios = useMemo(() => {
    if (!loja?.configuracoes_horario_json) return [];
    try { return JSON.parse(loja.configuracoes_horario_json); } catch { return []; }
  }, [loja]);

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
      if (intInicio !== null && intFim !== null) {
        const slotEnd = min + duracao;
        if (min < intFim && slotEnd > intInicio) continue;
      }
      generated.push(`${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`);
    }

    return generated.filter((slot) => {
      const slotStart = new Date(selectedDate);
      const [h, m] = slot.split(":").map(Number);
      slotStart.setHours(h, m, 0, 0);
      const slotEnd = addMinutes(slotStart, duracao);

      for (const ag of freshAgendamentos) {
        if (ag.status === "cancelado") continue;
        if (selectedProfissional && selectedProfissional.id !== "sem-preferencia" && ag.profissional_id && ag.profissional_id !== selectedProfissional.id) continue;

        const agStart = new Date(ag.data_hora);
        const agEnd = new Date(ag.data_fim);
        const agEndWithBuffer = addMinutes(agEnd, buffer);

        if (isBefore(slotStart, agEndWithBuffer) && isAfter(slotEnd, agStart)) return false;
      }

      for (const bl of (loja?.bloqueios_horario || [])) {
        if (!bl.ativo) continue;
        const blStart = new Date(bl.data_inicio);
        const blEnd = new Date(bl.data_fim);
        if (isBefore(slotStart, blEnd) && isAfter(slotEnd, blStart)) return false;
      }

      if (isSameDay(selectedDate, new Date()) && isBefore(slotStart, new Date())) return false;

      return true;
    });
  }, [selectedDate, selectedServico, horarios, freshAgendamentos, loja, selectedProfissional]);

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

  // --- LOADING / ERROR STATES ---
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </div>
    </div>
  );

  if (prestadorBloqueado) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6 text-center gap-4">
      <div className="bg-card rounded-2xl shadow-xl p-10 max-w-md">
        <CalendarIcon className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-foreground">Loja temporariamente indisponível</h1>
        <p className="text-muted-foreground mt-2">Esta loja está temporariamente fora do ar. Tente novamente mais tarde.</p>
      </div>
    </div>
  );

  if (!loja) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 p-6 text-center gap-4">
      <div className="bg-card rounded-2xl shadow-xl p-10 max-w-md">
        <CalendarIcon className="h-16 w-16 text-muted-foreground mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-foreground">Loja não encontrada</h1>
        <p className="text-muted-foreground mt-2">Esta loja não existe ou não está ativa no momento.</p>
      </div>
    </div>
  );

  const prestadorInfo = loja.prestador_info || {};
  const whatsappNumber = prestadorInfo.whatsapp;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 pb-20">
      {/* ========== BANNER + PROFILE CARD ========== */}
      <div className="relative">
        {/* Banner */}
        <div
          className="h-40 md:h-52 w-full"
          style={{
            background: `linear-gradient(135deg, ${corPrimaria}cc, ${corPrimaria}88, ${corPrimaria}44)`,
          }}
        />

        {/* Profile Card overlapping banner */}
        <div className="max-w-4xl mx-auto px-4 -mt-16 relative z-10">
          <div className="bg-card rounded-2xl shadow-xl p-5 flex flex-col sm:flex-row items-center sm:items-start gap-4">
            {/* Avatar */}
            <div className="relative flex-shrink-0">
              {prestadorInfo.logo_url ? (
                <img
                  src={prestadorInfo.logo_url}
                  alt="Logo"
                  className="h-20 w-20 rounded-2xl object-cover border-4 border-card shadow-md"
                />
              ) : (
                <div
                  className="h-20 w-20 rounded-2xl border-4 border-card shadow-md flex items-center justify-center text-2xl font-bold text-card"
                  style={{ backgroundColor: corPrimaria }}
                >
                  {(prestadorInfo.nome_negocio || "A").charAt(0).toUpperCase()}
                </div>
              )}
              {/* Online badge */}
              <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 border-2 border-card" />
            </div>

            {/* Info */}
            <div className="flex-1 text-center sm:text-left">
              <h1 className="text-xl md:text-2xl font-bold text-foreground">
                {prestadorInfo.nome_negocio || "Agendamento Online"}
              </h1>
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
                <Badge variant="secondary" className="text-xs font-normal">
                  <CalendarIcon className="h-3 w-3 mr-1" /> Agendamento Online
                </Badge>
                {prestadorInfo.endereco && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <MapPin className="h-3 w-3" /> {prestadorInfo.endereco}
                  </span>
                )}
              </div>
              {/* Toggle info */}
              <button
                onClick={() => setShowInfo(!showInfo)}
                className="mt-2 text-xs font-medium flex items-center gap-1 mx-auto sm:mx-0 hover:opacity-80 transition-opacity"
                style={{ color: corPrimaria }}
              >
                <Info className="h-3.5 w-3.5" />
                {showInfo ? "Ocultar informações" : "Ver mais informações"}
              </button>
            </div>
          </div>

          {/* Expanded info */}
          <AnimatePresence>
            {showInfo && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="bg-card rounded-b-2xl shadow-xl -mt-2 px-5 overflow-hidden"
              >
                <div className="pb-5 pt-4 border-t border-border space-y-2 text-sm text-muted-foreground">
                  {prestadorInfo.descricao_negocio && <p>{prestadorInfo.descricao_negocio}</p>}
                  {prestadorInfo.telefone && (
                    <p className="flex items-center gap-2"><Phone className="h-3.5 w-3.5" /> {prestadorInfo.telefone}</p>
                  )}
                  {prestadorInfo.email && (
                    <p className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" /> {prestadorInfo.email}</p>
                  )}
                  {prestadorInfo.instagram && (
                    <a href={`https://instagram.com/${prestadorInfo.instagram.replace("@", "")}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-foreground transition-colors">
                      <ExternalLink className="h-3.5 w-3.5" /> @{prestadorInfo.instagram.replace("@", "")}
                    </a>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ========== STEPPER ========== */}
      <div className="max-w-4xl mx-auto px-4 pt-8 pb-2">
        <div className="flex items-center justify-between relative">
          {/* Connector line */}
          <div className="absolute top-5 left-0 right-0 h-0.5 bg-border mx-8 md:mx-12" />
          <div
            className="absolute top-5 left-0 h-0.5 mx-8 md:mx-12 transition-all duration-500"
            style={{
              backgroundColor: corPrimaria,
              width: `${(step / (STEP_LABELS.length - 1)) * 100}%`,
              maxWidth: "calc(100% - 4rem)",
            }}
          />

          {STEP_LABELS.map((label, i) => {
            const Icon = STEP_ICONS[i];
            const isActive = i <= step;
            const isCurrent = i === step;
            return (
              <div key={i} className="flex flex-col items-center relative z-10 flex-1">
                <div
                  className={`h-10 w-10 rounded-full flex items-center justify-center transition-all duration-300 shadow-sm ${
                    isCurrent
                      ? "scale-110 shadow-md"
                      : isActive
                        ? ""
                        : "bg-card border-2 border-border"
                  }`}
                  style={isActive ? { backgroundColor: corPrimaria, color: "white" } : {}}
                >
                  {i < step ? (
                    <CheckCircle2 className="h-5 w-5" />
                  ) : (
                    <Icon className="h-4 w-4" style={!isActive ? { color: "hsl(var(--muted-foreground))" } : {}} />
                  )}
                </div>
                <span className={`text-[8px] sm:text-[10px] md:text-xs mt-1.5 font-medium transition-colors ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                } block`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ========== CONTENT ========== */}
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-24">
        <AnimatePresence mode="wait">
          <motion.div key={step} variants={getStepVariants(direction)} initial="enter" animate="center" exit="exit" transition={{ duration: 0.25 }}>

            {/* ===== STEP 0: SERVIÇO ===== */}
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">Selecionar Serviço</h2>
                  <p className="text-sm text-muted-foreground mt-1">Escolha o serviço que deseja agendar</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(loja.servicos || []).filter((s: any) => s.ativo).map((s: any) => {
                    const isSelected = selectedServico?.id === s.id;
                    return (
                      <div
                        key={s.id}
                        onClick={() => { setSelectedServico(s); setSelectedProfissional(null); setSelectedDate(undefined); setSelectedSlot(null); }}
                        className={`bg-card rounded-2xl overflow-hidden cursor-pointer transition-all duration-200 hover:shadow-lg hover:scale-[1.02] ${
                          isSelected ? "ring-2 shadow-lg" : "shadow-md"
                        }`}
                        style={isSelected ? { borderColor: corPrimaria } : {}}
                      >
                        {/* Image */}
                        {s.imagem_url ? (
                          <div className="aspect-[16/9] overflow-hidden">
                            <img src={s.imagem_url} alt={s.nome} className="w-full h-full object-cover" />
                          </div>
                        ) : (
                          <div className="aspect-[16/9] flex items-center justify-center" style={{ backgroundColor: (s.cor || corPrimaria) + "15" }}>
                            <Scissors className="h-12 w-12" style={{ color: s.cor || corPrimaria, opacity: 0.6 }} />
                          </div>
                        )}

                        {/* Info */}
                        <div className="p-4 space-y-3">
                          <h3 className="text-lg font-semibold text-foreground">{s.nome}</h3>
                          {s.descricao && (
                            <p className="text-sm text-muted-foreground line-clamp-2">{s.descricao}</p>
                          )}

                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Clock className="h-4 w-4" /> {s.duracao}min
                              </span>
                            </div>
                            <span className="text-lg font-bold" style={{ color: corPrimaria }}>
                              {formatCurrency(s.preco)}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
                              <CheckCircle2 className="h-3 w-3" /> Disponível para agendamento
                            </span>
                          </div>

                          <Button
                            className="w-full rounded-xl text-sm font-semibold"
                            style={{ backgroundColor: corPrimaria }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedServico(s);
                              setSelectedProfissional(null);
                              setSelectedDate(undefined);
                              setSelectedSlot(null);
                              goToStep(1);
                            }}
                          >
                            <CalendarIcon className="h-4 w-4 mr-2" />
                            Agendar Agora
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {selectedServico && (
                  <Button
                    className="w-full md:w-auto md:min-w-[200px] md:mx-auto md:flex rounded-xl"
                    style={{ backgroundColor: corPrimaria }}
                    onClick={() => goToStep(1)}
                  >
                    Continuar <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                )}
              </div>
            )}

            {/* ===== STEP 1: PROFISSIONAL ===== */}
            {step === 1 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">Escolher Profissional</h2>
                  <p className="text-sm text-muted-foreground mt-1">Selecione o profissional de sua preferência</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Sem preferência */}
                  <div
                    className={`bg-card rounded-2xl p-4 cursor-pointer transition-all duration-200 hover:shadow-lg flex items-center gap-4 ${
                      selectedProfissional?.id === "sem-preferencia" ? "ring-2 shadow-lg" : "shadow-md"
                    }`}
                    style={selectedProfissional?.id === "sem-preferencia" ? { borderColor: corPrimaria } : {}}
                    onClick={() => { setSelectedProfissional({ id: "sem-preferencia", nome: "Sem preferência" }); setSelectedDate(undefined); setSelectedSlot(null); }}
                  >
                    <div className="h-14 w-14 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                      <User className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div>
                      <p className="font-semibold text-foreground">Sem preferência</p>
                      <p className="text-xs text-muted-foreground">Qualquer profissional disponível</p>
                    </div>
                  </div>

                  {profissionaisFiltrados.map((p: any) => {
                    const isSelected = selectedProfissional?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        className={`bg-card rounded-2xl p-4 cursor-pointer transition-all duration-200 hover:shadow-lg flex items-center gap-4 ${
                          isSelected ? "ring-2 shadow-lg" : "shadow-md"
                        }`}
                        style={isSelected ? { borderColor: corPrimaria } : {}}
                        onClick={() => { setSelectedProfissional(p); setSelectedDate(undefined); setSelectedSlot(null); }}
                      >
                        {p.foto_perfil_url ? (
                          <img src={p.foto_perfil_url} alt={p.nome} className="h-14 w-14 rounded-xl object-cover flex-shrink-0" />
                        ) : (
                          <div
                            className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: (p.cor || "#10b981") + "22" }}
                          >
                            <User className="h-6 w-6" style={{ color: p.cor || "#10b981" }} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground">{p.nome}</p>
                          {p.descricao && <p className="text-xs text-muted-foreground line-clamp-1">{p.descricao}</p>}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-3 mt-6">
                  <Button variant="outline" onClick={() => goToStep(0)} className="flex-1 rounded-xl h-11">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button
                    className="flex-1 rounded-xl h-11"
                    disabled={!selectedProfissional}
                    onClick={() => goToStep(2)}
                    style={{ backgroundColor: corPrimaria }}
                  >
                    Continuar <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* ===== STEP 2: DATA & HORA ===== */}
            {step === 2 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">Data e Horário</h2>
                  <p className="text-sm text-muted-foreground mt-1">Selecione a data e o horário desejado</p>
                </div>

                <div className="bg-card rounded-2xl shadow-md p-4 md:p-6">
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
                </div>

                {selectedDate && (
                  <div className="bg-card rounded-2xl shadow-md p-4 md:p-6">
                    <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                      <Clock className="h-4 w-4" style={{ color: corPrimaria }} />
                      Horários — {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                    </p>
                    {slots.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-4 text-center">Nenhum horário disponível nesta data.</p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {slots.map((slot) => (
                          <Button
                            key={slot}
                            variant={selectedSlot === slot ? "default" : "outline"}
                            size="sm"
                            onClick={() => setSelectedSlot(slot)}
                            className="rounded-xl text-sm font-medium"
                            style={selectedSlot === slot ? { backgroundColor: corPrimaria } : {}}
                          >
                            {slot}
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                <div className="flex gap-3 mt-6">
                  <Button variant="outline" onClick={() => goToStep(1)} className="flex-1 rounded-xl h-11">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button
                    className="flex-1 rounded-xl h-11"
                    disabled={!selectedSlot}
                    onClick={() => goToStep(3)}
                    style={{ backgroundColor: corPrimaria }}
                  >
                    Continuar <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* ===== STEP 3: DADOS DO CLIENTE ===== */}
            {step === 3 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">Seus Dados</h2>
                  <p className="text-sm text-muted-foreground mt-1">Preencha suas informações para o agendamento</p>
                </div>

                <div className="bg-card rounded-2xl shadow-md p-4 md:p-6 space-y-4">
                  <div>
                    <Label className="text-sm font-medium">Nome completo *</Label>
                    <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Seu nome completo" maxLength={100} className="mt-1 rounded-xl" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Telefone *</Label>
                    <Input value={clienteTelefone} onChange={(e) => setClienteTelefone(formatPhoneBR(e.target.value))} placeholder="(11) 99999-9999" maxLength={16} className="mt-1 rounded-xl" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Email (opcional)</Label>
                    <Input value={clienteEmail} onChange={(e) => setClienteEmail(e.target.value)} placeholder="seu@email.com" type="email" maxLength={255} className="mt-1 rounded-xl" />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Observações (opcional)</Label>
                    <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Alguma observação..." maxLength={500} rows={2} className="mt-1 rounded-xl" />
                  </div>

                  {/* Cupom */}
                  <div>
                    <Label className="text-sm font-medium">Cupom de desconto</Label>
                    <div className="flex gap-2 mt-1">
                      <Input
                        value={cupomCodigo}
                        onChange={(e) => setCupomCodigo(e.target.value.toUpperCase())}
                        placeholder="CODIGO"
                        maxLength={30}
                        className="uppercase rounded-xl"
                      />
                      <Button variant="outline" onClick={aplicarCupom} disabled={cupomLoading || !cupomCodigo.trim()} className="rounded-xl">
                        {cupomLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Tag className="h-4 w-4" />}
                      </Button>
                    </div>
                    {cupomAplicado && (
                      <Badge className="mt-2 text-xs" style={{ backgroundColor: corPrimaria }}>
                        {cupomAplicado.tipo_desconto === "percentual"
                          ? `${cupomAplicado.valor_desconto}% de desconto`
                          : `${formatCurrency(cupomAplicado.valor_desconto)} de desconto`}
                      </Badge>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <Button variant="outline" onClick={() => goToStep(2)} className="flex-1 rounded-xl h-11">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button
                    className="flex-1 rounded-xl h-11"
                    disabled={!clienteNome.trim() || !clienteTelefone.trim()}
                    onClick={() => goToStep(4)}
                    style={{ backgroundColor: corPrimaria }}
                  >
                    Revisar <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            )}

            {/* ===== STEP 4: CONFIRMAR ===== */}
            {step === 4 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">Confirmar Agendamento</h2>
                  <p className="text-sm text-muted-foreground mt-1">Revise os dados e confirme seu agendamento</p>
                </div>

                <div className="bg-card rounded-2xl shadow-md overflow-hidden">
                  {/* Summary items */}
                  <div className="divide-y divide-border">
                    <div className="p-4 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: corPrimaria + "15" }}>
                        <Scissors className="h-5 w-5" style={{ color: corPrimaria }} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-muted-foreground">Serviço</p>
                        <p className="font-semibold text-foreground">{selectedServico?.nome}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">{selectedServico?.duracao}min</p>
                      </div>
                    </div>

                    {selectedProfissional && selectedProfissional.id !== "sem-preferencia" && (
                      <div className="p-4 flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: corPrimaria + "15" }}>
                          <User className="h-5 w-5" style={{ color: corPrimaria }} />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Profissional</p>
                          <p className="font-semibold text-foreground">{selectedProfissional.nome}</p>
                        </div>
                      </div>
                    )}

                    <div className="p-4 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: corPrimaria + "15" }}>
                        <CalendarIcon className="h-5 w-5" style={{ color: corPrimaria }} />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Data e Horário</p>
                        <p className="font-semibold text-foreground">
                          {selectedDate && format(selectedDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} às {selectedSlot}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ backgroundColor: corPrimaria + "15" }}>
                        <ClipboardList className="h-5 w-5" style={{ color: corPrimaria }} />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Cliente</p>
                        <p className="font-semibold text-foreground">{clienteNome}</p>
                        <p className="text-xs text-muted-foreground">{clienteTelefone}</p>
                      </div>
                    </div>
                  </div>

                  {/* Valor */}
                  <div className="p-4 border-t border-border" style={{ backgroundColor: corPrimaria + "08" }}>
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-foreground">Total</span>
                      <div className="text-right">
                        {desconto > 0 && (
                          <span className="line-through text-muted-foreground mr-2 text-sm">{formatCurrency(valorOriginal)}</span>
                        )}
                        <span className="text-xl font-bold" style={{ color: corPrimaria }}>{formatCurrency(valorFinal)}</span>
                      </div>
                    </div>
                    {cupomAplicado && (
                      <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                        <Tag className="h-3 w-3" /> Cupom {cupomAplicado.codigo} aplicado
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex gap-3 mt-6">
                  <Button variant="outline" onClick={() => goToStep(3)} className="flex-1 rounded-xl h-11">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button
                    className="flex-1 rounded-xl h-12 text-base font-semibold"
                    disabled={submitting}
                    onClick={confirmar}
                    style={{ backgroundColor: corPrimaria }}
                  >
                    {submitting ? <Loader2 className="h-5 w-5 animate-spin mr-2" /> : <CheckCircle2 className="h-5 w-5 mr-2" />}
                    Confirmar Agendamento
                  </Button>
                </div>
              </div>
            )}

          </motion.div>
        </AnimatePresence>
      </div>

      {/* ========== WHATSAPP FAB ========== */}
      {whatsappNumber && (
        <a
          href={`https://wa.me/${whatsappNumber.replace(/\D/g, "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-6 right-6 h-14 w-14 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg hover:bg-emerald-600 hover:scale-110 transition-all duration-200 z-50"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
        </a>
      )}
    </div>
  );
}
