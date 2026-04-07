import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { formatPhoneBR } from "@/utils/phoneMask";
import { useSearchParams, useNavigate, useParams } from "react-router-dom";
import { getLojaBySlug } from "@/utils/lojaPublicaUtils";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Calendar } from "@/components/ui/calendar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { formatCurrency } from "@/utils/dateUtils";
import { format, addDays, addMinutes, isBefore, isAfter, isSameDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2, Clock, User, CheckCircle2, ChevronLeft, ChevronRight,
  Scissors, Calendar as CalendarIcon, Tag, MessageCircle, ClipboardList,
  MapPin, Phone, Mail, Info, ExternalLink, ShieldCheck, ChevronDown, Star, Eye
} from "lucide-react";
import ServicoDetalhesPublico from "@/components/servicos/ServicoDetalhesPublico";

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

const ALL_STEP_ICONS = [Scissors, User, CalendarIcon, ClipboardList, CheckCircle2];
const ALL_STEP_LABELS = ["Serviço", "Profissional", "Data & Hora", "Seus Dados", "Confirmar"];

export default function AgendamentoPublico() {
  const [searchParams] = useSearchParams();
  const { slug: routeSlug } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const prestadorIdParam = searchParams.get("prestador");

  const [loading, setLoading] = useState(true);
  const [loja, setLoja] = useState<LojaData | null>(null);
  const [step, setStepRaw] = useState(0);
  const [direction, setDirection] = useState(1);
  const [showInfo, setShowInfo] = useState(false);
  const [moreOptionsOpen, setMoreOptionsOpen] = useState(false);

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
  const [aceiteTermos, setAceiteTermos] = useState(false);
  const [avaliacoes, setAvaliacoes] = useState<any[]>([]);
  const [mediaAvaliacoes, setMediaAvaliacoes] = useState<number>(0);
  const [servicoDetalhes, setServicoDetalhes] = useState<any>(null);
  const [categoriaFiltro, setCategoriaFiltro] = useState<string | null>(null);

  const [freshAgendamentos, setFreshAgendamentos] = useState<any[]>([]);
  const [prestadorBloqueado, setPrestadorBloqueado] = useState(false);

  // Client recognition
  const [clienteHistorico, setClienteHistorico] = useState<any[]>([]);
  const [clienteReconhecido, setClienteReconhecido] = useState(false);
  const [buscandoCliente, setBuscandoCliente] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Determine if we should skip the professional step
  const shouldSkipProfessional = useMemo(() => {
    if (!loja || !selectedServico) return false;
    const filtered = (loja.profissionais || []).filter((p: any) =>
      p.ativo && p.servicos_ids?.includes(selectedServico.id)
    );
    return filtered.length <= 1;
  }, [loja, selectedServico]);

  // Dynamic steps based on whether professional step is skipped
  const activeSteps = useMemo(() => {
    if (shouldSkipProfessional) {
      return {
        icons: [ALL_STEP_ICONS[0], ALL_STEP_ICONS[2], ALL_STEP_ICONS[3], ALL_STEP_ICONS[4]],
        labels: [ALL_STEP_LABELS[0], ALL_STEP_LABELS[2], ALL_STEP_LABELS[3], ALL_STEP_LABELS[4]],
        total: 4,
      };
    }
    return {
      icons: ALL_STEP_ICONS,
      labels: ALL_STEP_LABELS,
      total: 5,
    };
  }, [shouldSkipProfessional]);

  // Map logical step to actual step index
  const mapStep = useCallback((logicalStep: number) => {
    if (!shouldSkipProfessional) return logicalStep;
    // When skipping prof: logical 0=serviço, 1=data/hora, 2=dados, 3=confirmar
    // Maps to actual: 0, 2, 3, 4
    const map = [0, 2, 3, 4];
    return map[logicalStep] ?? logicalStep;
  }, [shouldSkipProfessional]);

  const unmapStep = useCallback((actualStep: number) => {
    if (!shouldSkipProfessional) return actualStep;
    const map: Record<number, number> = { 0: 0, 2: 1, 3: 2, 4: 3 };
    return map[actualStep] ?? actualStep;
  }, [shouldSkipProfessional]);

  const goToStep = (next: number) => {
    setDirection(next > step ? 1 : -1);
    setStepRaw(next);
  };

  const goNext = () => {
    if (shouldSkipProfessional && step === 0) {
      // Auto-select the single professional or none
      const filtered = (loja?.profissionais || []).filter((p: any) =>
        p.ativo && p.servicos_ids?.includes(selectedServico?.id)
      );
      if (filtered.length === 1) {
        setSelectedProfissional(filtered[0]);
      } else {
        setSelectedProfissional({ id: "sem-preferencia", nome: "Sem preferência" });
      }
      goToStep(2); // skip to date/time
    } else {
      goToStep(step + 1);
    }
  };

  const goPrev = () => {
    if (shouldSkipProfessional && step === 2) {
      goToStep(0); // skip back over professional
    } else {
      goToStep(step - 1);
    }
  };

  // Resolve resolvedPrestadorId from slug or query param
  const [resolvedPrestadorId, setResolvedPrestadorId] = useState<string | null>(prestadorIdParam);

  useEffect(() => {
    (async () => {
      // If we have a slug route, look up by slug
      if (routeSlug) {
        const lojaData = await getLojaBySlug(routeSlug);
        if (lojaData) {
          setResolvedPrestadorId(lojaData.prestador_id);
          setLoja(lojaData as any);
          setLoading(false);
          return;
        }
        setLoja(null);
        setLoading(false);
        return;
      }

      // If we have a UUID param, redirect to slug URL if available
      if (prestadorIdParam) {
        const { data: lojaData } = await supabase
          .from("loja_publica")
          .select("*")
          .eq("prestador_id", prestadorIdParam)
          .eq("ativa", true)
          .maybeSingle();

        if (lojaData?.slug) {
          navigate(`/agendamento/${lojaData.slug}`, { replace: true });
          return;
        }

        if (lojaData) {
          setLoja(lojaData as any);
        }
        setResolvedPrestadorId(prestadorIdParam);
        setLoading(false);
        return;
      }

      setLoading(false);
    })();
  }, [routeSlug, prestadorIdParam]);

  // Check if prestador is blocked
  useEffect(() => {
    if (!resolvedPrestadorId) return;
    (async () => {
      const { data: profile } = await supabase
        .from("profiles")
        .select("bloqueado")
        .eq("id", resolvedPrestadorId)
        .maybeSingle();
      if (profile?.bloqueado) {
        setPrestadorBloqueado(true);
      }
    })();
  }, [resolvedPrestadorId]);

  useEffect(() => {
    if (!resolvedPrestadorId || !selectedDate) return;
    const dayStart = new Date(selectedDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(selectedDate);
    dayEnd.setHours(23, 59, 59, 999);
    supabase
      .from("agendamentos")
      .select("data_hora, data_fim, profissional_id, status")
      .eq("prestador_id", resolvedPrestadorId)
      .gte("data_hora", dayStart.toISOString())
      .lte("data_hora", dayEnd.toISOString())
      .neq("status", "cancelado")
      .then(({ data }) => setFreshAgendamentos(data || []));
  }, [resolvedPrestadorId, selectedDate]);

  // Load reviews
  useEffect(() => {
    if (!resolvedPrestadorId) return;
    supabase
      .from("avaliacoes")
      .select("nota, comentario, cliente_nome, created_at")
      .eq("prestador_id", resolvedPrestadorId)
      .order("created_at", { ascending: false })
      .limit(10)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setAvaliacoes(data);
          setMediaAvaliacoes(data.reduce((sum, a) => sum + a.nota, 0) / data.length);
        }
      });
  }, [resolvedPrestadorId]);

  const corPrimaria = loja?.prestador_info?.cor_primaria || "#3b82f6";

  const profissionaisFiltrados = useMemo(() => {
    if (!loja || !selectedServico) return [];
    return (loja.profissionais || []).filter((p: any) =>
      p.ativo && p.servicos_ids?.includes(selectedServico.id)
    );
  }, [loja, selectedServico]);

  const allHorarios = useMemo(() => {
    if (!loja?.configuracoes_horario_json) return [];
    try { return JSON.parse(loja.configuracoes_horario_json); } catch { return []; }
  }, [loja]);

  // Use professional-specific schedules if available, fallback to general
  const horarios = useMemo(() => {
    if (!selectedProfissional || selectedProfissional.id === "sem-preferencia") {
      return allHorarios.filter((h: any) => !h.profissional_id);
    }
    const profHorarios = allHorarios.filter((h: any) => h.profissional_id === selectedProfissional.id);
    return profHorarios.length > 0 ? profHorarios : allHorarios.filter((h: any) => !h.profissional_id);
  }, [allHorarios, selectedProfissional]);

  // Compute slots for a given date (used for both selected date and availability dots)
  const computeSlotsForDate = useCallback((date: Date, agendamentos: any[]) => {
    if (!selectedServico || !horarios.length) return [];
    const dayOfWeek = date.getDay();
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
      const slotStart = new Date(date);
      const [h, m] = slot.split(":").map(Number);
      slotStart.setHours(h, m, 0, 0);
      const slotEnd = addMinutes(slotStart, duracao);

      for (const ag of agendamentos) {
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

      if (isSameDay(date, new Date()) && isBefore(slotStart, new Date())) return false;

      return true;
    });
  }, [selectedServico, horarios, loja, selectedProfissional]);

  const slots = useMemo(() => {
    if (!selectedDate) return [];
    return computeSlotsForDate(selectedDate, freshAgendamentos);
  }, [selectedDate, computeSlotsForDate, freshAgendamentos]);

  // Availability dots: pre-compute for next 30 days using snapshot agendamentos
  const [availabilityMap, setAvailabilityMap] = useState<Record<string, number>>({});

  useEffect(() => {
    if (step !== 2 || !selectedServico || !horarios.length || !resolvedPrestadorId) return;
    // Fetch agendamentos for next 30 days
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    const to = addDays(from, 30);
    
    supabase
      .from("agendamentos")
      .select("data_hora, data_fim, profissional_id, status")
      .eq("prestador_id", resolvedPrestadorId)
      .gte("data_hora", from.toISOString())
      .lte("data_hora", to.toISOString())
      .neq("status", "cancelado")
      .then(({ data }) => {
        const allAg = data || [];
        const map: Record<string, number> = {};
        for (let i = 0; i <= 30; i++) {
          const d = addDays(new Date(), i);
          d.setHours(0, 0, 0, 0);
          const dayKey = format(d, "yyyy-MM-dd");
          const dayAg = allAg.filter((a: any) => {
            const agDate = new Date(a.data_hora);
            return isSameDay(agDate, d);
          });
          const slotsCount = computeSlotsForDate(d, dayAg).length;
          map[dayKey] = slotsCount;
        }
        setAvailabilityMap(map);
      });
  }, [step, selectedServico, horarios, resolvedPrestadorId, computeSlotsForDate]);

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
    if (!cupomCodigo.trim() || !resolvedPrestadorId) return;
    setCupomLoading(true);
    try {
      const { data, error } = await supabase
        .from("cupons")
        .select("*")
        .eq("prestador_id", resolvedPrestadorId)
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
    if (!clienteNome.trim() || !clienteTelefone.trim() || !selectedSlot || !selectedDate || !selectedServico || !resolvedPrestadorId) {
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

      const { data: inserted, error } = await supabase.from("agendamentos").insert({
        prestador_id: resolvedPrestadorId,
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
        aceite_termos: aceiteTermos,
      }).select("token_cancelamento, token_avaliacao").single();

      if (error) throw error;

      if (cupomAplicado) {
        await supabase.from("cupons").update({
          usos_atuais: (cupomAplicado.usos_atuais || 0) + 1,
        }).eq("id", cupomAplicado.id);
      }

      // Save client data to localStorage for future visits
      try {
        localStorage.setItem(`cliente_dados_${resolvedPrestadorId}`, JSON.stringify({
          telefone: clienteTelefone.trim(),
          nome: clienteNome.trim(),
          email: clienteEmail.trim() || "",
        }));
      } catch {}

      navigate("/agendamento-confirmado", {
        state: {
          servico: selectedServico,
          profissional: profId ? selectedProfissional : null,
          dataHora: dataHora.toISOString(),
          valorFinal,
          desconto,
          prestadorInfo: loja?.prestador_info,
          lojaSlug: routeSlug || null,
          tokenCancelamento: inserted?.token_cancelamento || null,
          tokenAvaliacao: inserted?.token_avaliacao || null,
        },
      });
    } catch (err: any) {
      toast({ title: "Erro ao confirmar agendamento", description: err?.message, variant: "destructive" });
    }
    setSubmitting(false);
  };

  // Auto-advance when professional is selected
  useEffect(() => {
    if (step === 1 && selectedProfissional) {
      const timer = setTimeout(() => goToStep(2), 400);
      return () => clearTimeout(timer);
    }
  }, [selectedProfissional, step]);

  // Load client data from localStorage when entering step 3
  useEffect(() => {
    if (step === 3 && resolvedPrestadorId) {
      try {
        const saved = localStorage.getItem(`cliente_dados_${resolvedPrestadorId}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.telefone && !clienteTelefone) setClienteTelefone(parsed.telefone);
          if (parsed.nome && !clienteNome) setClienteNome(parsed.nome);
          if (parsed.email && !clienteEmail) setClienteEmail(parsed.email);
        }
      } catch {}
    }
  }, [step, resolvedPrestadorId]);

  // Debounced search for client history by phone
  useEffect(() => {
    if (step !== 3 || !resolvedPrestadorId) return;
    const phone = clienteTelefone.replace(/\D/g, "");
    if (phone.length < 10) {
      setClienteHistorico([]);
      setClienteReconhecido(false);
      return;
    }

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setBuscandoCliente(true);
      try {
        const { data } = await supabase
          .from("agendamentos")
          .select("cliente_nome, cliente_email, data_hora, status, servico_id")
          .eq("prestador_id", resolvedPrestadorId)
          .eq("cliente_telefone", clienteTelefone)
          .order("data_hora", { ascending: false })
          .limit(3);

        if (data && data.length > 0) {
          setClienteReconhecido(true);
          if (!clienteNome) setClienteNome(data[0].cliente_nome || "");
          if (!clienteEmail && data[0].cliente_email) setClienteEmail(data[0].cliente_email);
          
          // Enrich with service names from loja data
          const enriched = data.map((ag: any) => {
            const servico = (loja?.servicos || []).find((s: any) => s.id === ag.servico_id);
            return { ...ag, servico_nome: servico?.nome || "Serviço" };
          });
          setClienteHistorico(enriched);
        } else {
          setClienteReconhecido(false);
          setClienteHistorico([]);
        }
      } catch {
        setClienteReconhecido(false);
      }
      setBuscandoCliente(false);
    }, 500);

    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [clienteTelefone, step, resolvedPrestadorId]);

  // --- Sticky summary builder ---
  const summaryParts = useMemo(() => {
    const parts: string[] = [];
    if (selectedServico) parts.push(selectedServico.nome);
    if (selectedProfissional && selectedProfissional.id !== "sem-preferencia") parts.push(selectedProfissional.nome);
    if (selectedDate) parts.push(format(selectedDate, "dd MMM", { locale: ptBR }));
    if (selectedSlot) parts.push(selectedSlot);
    if (selectedServico) parts.push(formatCurrency(valorFinal));
    return parts;
  }, [selectedServico, selectedProfissional, selectedDate, selectedSlot, valorFinal]);

  // Current logical step index for display
  const logicalStepIndex = unmapStep(step);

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

  // Calendar day render with availability dots
  const renderDay = (day: Date) => {
    const key = format(day, "yyyy-MM-dd");
    const count = availabilityMap[key];
    let dotColor = "";
    if (count !== undefined && count > 0) {
      dotColor = count >= 4 ? "bg-emerald-500" : "bg-amber-400";
    }
    return (
      <div className="relative flex flex-col items-center">
        <span>{day.getDate()}</span>
        {dotColor && (
          <span className={`absolute -bottom-1 h-1.5 w-1.5 rounded-full ${dotColor}`} />
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-50 pb-20 booking-bg-pattern">
      {/* ========== BANNER + PROFILE CARD ========== */}
      <div className="relative">
        <div
          className="h-40 md:h-52 w-full relative overflow-hidden"
          style={
            prestadorInfo.banner_url
              ? {}
              : { background: `linear-gradient(135deg, ${corPrimaria}cc, ${corPrimaria}88, ${corPrimaria}44)` }
          }
        >
          {prestadorInfo.banner_url ? (
            <>
              <img
                src={prestadorInfo.banner_url}
                alt="Banner"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-black/30" />
            </>
          ) : (
            <svg className="absolute inset-0 w-full h-full opacity-10" viewBox="0 0 800 400" preserveAspectRatio="none">
              <circle cx="150" cy="80" r="120" fill="white" />
              <circle cx="650" cy="300" r="180" fill="white" />
              <circle cx="400" cy="-50" r="200" fill="white" />
            </svg>
          )}
        </div>

        <div className="max-w-4xl mx-auto px-4 -mt-16 relative z-10">
          <div className="glassmorphism rounded-2xl shadow-xl p-5 flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <div className="relative flex-shrink-0">
              {prestadorInfo.logo_url ? (
                <img
                  src={prestadorInfo.logo_url}
                  alt="Logo"
                  className="h-20 w-20 rounded-2xl object-cover border-4 border-white/50 shadow-md"
                />
              ) : (
                <div
                  className="h-20 w-20 rounded-2xl border-4 border-white/50 shadow-md flex items-center justify-center text-2xl font-bold text-white"
                  style={{ backgroundColor: corPrimaria }}
                >
                  {(prestadorInfo.nome_negocio || "A").charAt(0).toUpperCase()}
                </div>
              )}
              <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-emerald-500 border-2 border-white animate-online-pulse" />
            </div>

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
                {mediaAvaliacoes > 0 && (
                  <span className="text-xs text-muted-foreground flex items-center gap-1">
                    <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                    {mediaAvaliacoes.toFixed(1)} ({avaliacoes.length} {avaliacoes.length === 1 ? "avaliação" : "avaliações"})
                  </span>
                )}
              </div>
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

          <AnimatePresence>
            {showInfo && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="glassmorphism rounded-b-2xl shadow-xl -mt-2 px-5 overflow-hidden"
              >
                <div className="pb-5 pt-4 border-t border-white/20 space-y-2 text-sm text-muted-foreground">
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

      {/* ========== STICKY SUMMARY ========== */}
      {step > 0 && summaryParts.length > 0 && (
        <div className="sticky top-0 z-30 glassmorphism border-b border-white/20 shadow-sm">
          <div className="max-w-4xl mx-auto px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-foreground overflow-x-auto whitespace-nowrap">
              {summaryParts.map((part, i) => (
                <span key={i} className="flex items-center gap-1">
                  {i > 0 && <span className="text-muted-foreground">·</span>}
                  <span className={i === summaryParts.length - 1 ? "font-bold" : "font-medium"} style={i === summaryParts.length - 1 ? { color: corPrimaria } : {}}>
                    {part}
                  </span>
                </span>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ========== STEPPER ========== */}
      <div className="max-w-4xl mx-auto px-4 pt-8 pb-2">
        <div className="flex items-center justify-between relative">
          <div className="absolute top-5 left-0 right-0 h-0.5 bg-border/50 mx-8 md:mx-12" />
          <div
            className="absolute top-5 left-0 h-1 mx-8 md:mx-12 transition-all duration-700 rounded-full"
            style={{
              background: `linear-gradient(90deg, ${corPrimaria}, ${corPrimaria}99)`,
              width: `${(logicalStepIndex / (activeSteps.total - 1)) * 100}%`,
              maxWidth: "calc(100% - 4rem)",
            }}
          />

          {activeSteps.labels.map((label, i) => {
            const Icon = activeSteps.icons[i];
            const isActive = i <= logicalStepIndex;
            const isCurrent = i === logicalStepIndex;
            return (
              <div key={i} className="flex flex-col items-center relative z-10 flex-1">
                <motion.div
                  className={`h-10 w-10 rounded-full flex items-center justify-center transition-all duration-300 ${
                    isCurrent
                      ? "scale-110 shadow-lg animate-pulse-ring"
                      : isActive
                        ? "shadow-md"
                        : "bg-card border-2 border-border shadow-sm"
                  }`}
                  style={{
                    ...(isActive ? { backgroundColor: corPrimaria, color: "white" } : {}),
                    ...(isCurrent ? { "--pulse-color": corPrimaria + "50" } as any : {}),
                  }}
                >
                  {i < logicalStepIndex ? (
                    <motion.div initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 400, damping: 15 }}>
                      <CheckCircle2 className="h-5 w-5" />
                    </motion.div>
                  ) : (
                    <Icon className="h-4 w-4" style={!isActive ? { color: "hsl(var(--muted-foreground))" } : {}} />
                  )}
                </motion.div>
                <span className={`text-[8px] sm:text-[10px] md:text-xs mt-1.5 font-medium transition-colors ${
                  isActive ? "text-foreground" : "text-muted-foreground"
                } block`}>
                  {label}
                </span>
              </div>
            );
          })}
        </div>
        <p className="text-center text-xs text-muted-foreground mt-3">
          Etapa {logicalStepIndex + 1} de {activeSteps.total}
        </p>
      </div>

      {/* ========== CONTENT ========== */}
      <div className="max-w-4xl mx-auto px-4 pt-6 pb-24">
        <AnimatePresence mode="wait">
          <motion.div key={step} variants={getStepVariants(direction)} initial="enter" animate="center" exit="exit" transition={{ type: "spring", stiffness: 300, damping: 30 }}>

             {/* ===== STEP 0: SERVIÇO ===== */}
            {step === 0 && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-xl md:text-2xl font-bold text-foreground">Selecionar Serviço</h2>
                  <p className="text-sm text-muted-foreground mt-1">Escolha o serviço que deseja agendar</p>
                </div>

                {/* Category filter */}
                {(() => {
                  const activeSvcs = (loja.servicos || []).filter((s: any) => s.ativo);
                  const cats = [...new Set(activeSvcs.map((s: any) => s.categoria).filter(Boolean))] as string[];
                  if (cats.length < 2) return null;
                  return (
                    <div className="flex flex-wrap gap-2">
                      <Badge
                        variant={!categoriaFiltro ? "default" : "outline"}
                        className="cursor-pointer px-3 py-1.5 text-sm transition-all"
                        style={!categoriaFiltro ? { backgroundColor: corPrimaria, color: "white" } : {}}
                        onClick={() => setCategoriaFiltro(null)}
                      >
                        Todos
                      </Badge>
                      {cats.map(cat => (
                        <Badge
                          key={cat}
                          variant={categoriaFiltro === cat ? "default" : "outline"}
                          className="cursor-pointer px-3 py-1.5 text-sm transition-all"
                          style={categoriaFiltro === cat ? { backgroundColor: corPrimaria, color: "white" } : {}}
                          onClick={() => setCategoriaFiltro(categoriaFiltro === cat ? null : cat)}
                        >
                          {cat}
                        </Badge>
                      ))}
                    </div>
                  );
                })()}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(loja.servicos || []).filter((s: any) => s.ativo && (!categoriaFiltro || s.categoria === categoriaFiltro)).map((s: any, idx: number) => {
                    const isSelected = selectedServico?.id === s.id;
                    return (
                      <motion.div
                        key={s.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.1, type: "spring", stiffness: 300, damping: 25 }}
                        whileHover={{ y: -4 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => setServicoDetalhes(s)}
                        className={`glassmorphism rounded-2xl overflow-hidden cursor-pointer transition-shadow duration-300 ${
                          isSelected ? "shadow-2xl" : "shadow-md hover:shadow-xl"
                        }`}
                        style={isSelected ? { boxShadow: `0 0 0 2px ${corPrimaria}, 0 8px 30px -8px ${corPrimaria}40` } : {}}
                      >
                        {s.imagem_url ? (
                          <div className="aspect-[16/9] overflow-hidden relative">
                            <img src={s.imagem_url} alt={s.nome} className="w-full h-full object-cover transition-transform duration-500 hover:scale-105" />
                            <div className="absolute inset-0 bg-gradient-to-t from-black/30 to-transparent" />
                          </div>
                        ) : (
                          <div className="aspect-[16/9] flex items-center justify-center relative" style={{ backgroundColor: (s.cor || corPrimaria) + "10" }}>
                            <Scissors className="h-12 w-12" style={{ color: s.cor || corPrimaria, opacity: 0.5 }} />
                          </div>
                        )}

                        <div className="p-4 space-y-3">
                          <h3 className="text-lg font-semibold text-foreground">{s.nome}</h3>

                          {/* Price & Duration - prominent */}
                          <div className="flex items-center justify-between">
                            <span className="text-xl font-bold" style={{ color: corPrimaria }}>
                              {formatCurrency(s.preco)}
                            </span>
                            <Badge variant="secondary" className="text-xs gap-1 px-2.5 py-1">
                              <Clock className="h-3.5 w-3.5" />
                              {s.duracao} min
                            </Badge>
                          </div>

                          {s.descricao && (
                            <p className="text-sm text-muted-foreground line-clamp-2">{s.descricao}</p>
                          )}

                          {/* Ver detalhes link */}
                          <button
                            onClick={(e) => { e.stopPropagation(); setServicoDetalhes(s); }}
                            className="text-xs font-medium flex items-center gap-1 hover:opacity-80 transition-opacity"
                            style={{ color: corPrimaria }}
                          >
                            <Eye className="h-3.5 w-3.5" /> Ver detalhes
                          </button>

                          <Button
                            className="w-full rounded-xl text-sm font-semibold transition-all duration-200 hover:shadow-lg"
                            style={{ backgroundColor: corPrimaria }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedServico(s);
                              setSelectedProfissional(null);
                              setSelectedDate(undefined);
                              setSelectedSlot(null);
                              setTimeout(() => {
                                const filtered = (loja.profissionais || []).filter((p: any) =>
                                  p.ativo && p.servicos_ids?.includes(s.id)
                                );
                                if (filtered.length <= 1) {
                                  if (filtered.length === 1) {
                                    setSelectedProfissional(filtered[0]);
                                  } else {
                                    setSelectedProfissional({ id: "sem-preferencia", nome: "Sem preferência" });
                                  }
                                  goToStep(2);
                                } else {
                                  goToStep(1);
                                }
                              }, 0);
                            }}
                          >
                            <CalendarIcon className="h-4 w-4 mr-2" />
                            Agendar Agora
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Details modal */}
                <ServicoDetalhesPublico
                  servico={servicoDetalhes}
                  open={!!servicoDetalhes}
                  onClose={() => setServicoDetalhes(null)}
                  corPrimaria={corPrimaria}
                  prestadorId={resolvedPrestadorId || ""}
                  onAgendar={() => {
                    const s = servicoDetalhes;
                    setSelectedServico(s);
                    setSelectedProfissional(null);
                    setSelectedDate(undefined);
                    setSelectedSlot(null);
                    setTimeout(() => {
                      const filtered = (loja.profissionais || []).filter((p: any) =>
                        p.ativo && p.servicos_ids?.includes(s.id)
                      );
                      if (filtered.length <= 1) {
                        if (filtered.length === 1) {
                          setSelectedProfissional(filtered[0]);
                        } else {
                          setSelectedProfissional({ id: "sem-preferencia", nome: "Sem preferência" });
                        }
                        goToStep(2);
                      } else {
                        goToStep(1);
                      }
                    }, 100);
                  }}
                />

                {selectedServico && (
                  <Button
                    className="w-full md:w-auto md:min-w-[200px] md:mx-auto md:flex rounded-xl"
                    style={{ backgroundColor: corPrimaria }}
                    onClick={goNext}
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
                  <motion.div
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0 }}
                    whileTap={{ scale: 0.97 }}
                    className="glassmorphism rounded-2xl p-4 cursor-pointer transition-all duration-300 hover:shadow-lg flex items-center gap-4"
                    style={selectedProfissional?.id === "sem-preferencia" ? { boxShadow: `0 0 0 2px ${corPrimaria}, 0 4px 20px -4px ${corPrimaria}30` } : {}}
                    onClick={() => { setSelectedProfissional({ id: "sem-preferencia", nome: "Sem preferência" }); setSelectedDate(undefined); setSelectedSlot(null); }}
                  >
                    <div className="h-14 w-14 rounded-xl bg-muted flex items-center justify-center flex-shrink-0">
                      <User className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <div className="flex-1">
                      <p className="font-semibold text-foreground">Sem preferência</p>
                      <p className="text-xs text-muted-foreground">Qualquer profissional disponível</p>
                    </div>
                    {selectedProfissional?.id === "sem-preferencia" && (
                      <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500 }}>
                        <CheckCircle2 className="h-5 w-5" style={{ color: corPrimaria }} />
                      </motion.div>
                    )}
                  </motion.div>

                  {profissionaisFiltrados.map((p: any, idx: number) => {
                    const isSelected = selectedProfissional?.id === p.id;
                    return (
                      <motion.div
                        key={p.id}
                        initial={{ opacity: 0, y: 15 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: (idx + 1) * 0.1 }}
                        whileTap={{ scale: 0.97 }}
                        className="glassmorphism rounded-2xl p-4 cursor-pointer transition-all duration-300 hover:shadow-lg flex items-center gap-4"
                        style={isSelected ? { boxShadow: `0 0 0 2px ${corPrimaria}, 0 4px 20px -4px ${corPrimaria}30` } : {}}
                        onClick={() => { setSelectedProfissional(p); setSelectedDate(undefined); setSelectedSlot(null); }}
                      >
                        {p.foto_perfil_url ? (
                          <img src={p.foto_perfil_url} alt={p.nome} className="h-14 w-14 rounded-xl object-cover flex-shrink-0 ring-2 ring-offset-2" style={{ ["--tw-ring-color" as any]: p.cor || corPrimaria }} />
                        ) : (
                          <div
                            className="h-14 w-14 rounded-xl flex items-center justify-center flex-shrink-0"
                            style={{ backgroundColor: (p.cor || "#10b981") + "22" }}
                          >
                            <User className="h-6 w-6" style={{ color: p.cor || "#10b981" }} />
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-foreground">{p.nome}</p>
                          {p.descricao && <p className="text-xs text-muted-foreground line-clamp-1">{p.descricao}</p>}
                        </div>
                        {isSelected && (
                          <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500 }}>
                            <CheckCircle2 className="h-5 w-5" style={{ color: corPrimaria }} />
                          </motion.div>
                        )}
                      </motion.div>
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

                <div className="glassmorphism rounded-2xl shadow-lg p-4 md:p-6 border border-border/30">
                  <div className="flex items-center gap-4 mb-3 text-xs text-muted-foreground justify-center">
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500 inline-block" /> Muitos horários</span>
                    <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400 inline-block" /> Poucos horários</span>
                  </div>
                  <div className="flex justify-center">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(d) => { setSelectedDate(d); setSelectedSlot(null); }}
                      disabled={disabledDays}
                      locale={ptBR}
                      fromDate={new Date()}
                      toDate={addDays(new Date(), 30)}
                      components={{
                        DayContent: ({ date }) => renderDay(date),
                      }}
                    />
                  </div>
                </div>

                {selectedDate && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="glassmorphism rounded-2xl shadow-lg p-4 md:p-6 border border-border/30"
                  >
                    <p className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                      <Clock className="h-4 w-4" style={{ color: corPrimaria }} />
                      Horários — {format(selectedDate, "dd 'de' MMMM", { locale: ptBR })}
                    </p>
                    {slots.length === 0 ? (
                      <p className="text-sm text-muted-foreground py-4 text-center">Nenhum horário disponível nesta data.</p>
                    ) : (
                      <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2">
                        {slots.map((slot, idx) => {
                          const isSlotSelected = selectedSlot === slot;
                          return (
                            <motion.div
                              key={slot}
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              transition={{ delay: idx * 0.03 }}
                              whileTap={{ scale: 0.93 }}
                            >
                              <Button
                                variant={isSlotSelected ? "default" : "outline"}
                                size="sm"
                                onClick={() => setSelectedSlot(slot)}
                                className={`rounded-xl text-sm font-medium w-full transition-all duration-200 ${!isSlotSelected ? "hover:shadow-md" : ""}`}
                                style={isSlotSelected ? { backgroundColor: corPrimaria, boxShadow: `0 4px 14px -4px ${corPrimaria}60` } : {}}
                              >
                                {isSlotSelected && <CheckCircle2 className="h-3 w-3 mr-1" />}
                                {slot}
                              </Button>
                            </motion.div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}

                <div className="flex gap-3 mt-6">
                  <Button variant="outline" onClick={goPrev} className="flex-1 rounded-xl h-11">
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

                {/* Welcome back card */}
                <AnimatePresence>
                  {clienteReconhecido && clienteHistorico.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: -10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ type: "spring", stiffness: 300, damping: 25 }}
                      className="glassmorphism rounded-2xl p-4 border border-border/30"
                      style={{ borderLeftWidth: 4, borderLeftColor: corPrimaria }}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <div className="h-8 w-8 rounded-full flex items-center justify-center text-white" style={{ backgroundColor: corPrimaria }}>
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-semibold text-sm text-foreground">Bem-vindo de volta! 👋</p>
                          <p className="text-xs text-muted-foreground">Encontramos seus agendamentos anteriores</p>
                        </div>
                      </div>
                      <div className="space-y-1.5 mt-3">
                        {clienteHistorico.map((ag: any, idx: number) => (
                          <div key={idx} className="flex items-center justify-between text-xs py-1.5 px-2 rounded-lg bg-muted/50">
                            <span className="font-medium text-foreground">{ag.servico_nome}</span>
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <span>{format(new Date(ag.data_hora), "dd/MM/yy", { locale: ptBR })}</span>
                              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                                {ag.status === "realizado" ? "✓ Realizado" : ag.status === "cancelado" ? "Cancelado" : ag.status === "confirmado" ? "Confirmado" : "Agendado"}
                              </Badge>
                            </div>
                          </div>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {buscandoCliente && (
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Loader2 className="h-3 w-3 animate-spin" /> Buscando seus dados...
                  </div>
                )}

                <div className="glassmorphism rounded-2xl shadow-lg p-4 md:p-6 space-y-4 border border-border/30">
                  <div>
                    <Label className="text-sm font-medium">Nome completo *</Label>
                    <Input value={clienteNome} onChange={(e) => setClienteNome(e.target.value)} placeholder="Seu nome completo" maxLength={100} className="mt-1 rounded-xl focus:ring-2 focus:ring-offset-1 transition-shadow" style={{ ["--tw-ring-color" as any]: corPrimaria + "60" }} />
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Telefone *</Label>
                    <Input value={clienteTelefone} onChange={(e) => setClienteTelefone(formatPhoneBR(e.target.value))} placeholder="(11) 99999-9999" maxLength={16} className="mt-1 rounded-xl focus:ring-2 focus:ring-offset-1 transition-shadow" style={{ ["--tw-ring-color" as any]: corPrimaria + "60" }} />
                  </div>

                  <div className="border-t border-border/30 pt-4" />

                  <div className="rounded-xl border border-dashed p-3 space-y-2" style={{ borderColor: corPrimaria + "40", backgroundColor: corPrimaria + "05" }}>
                    <Label className="text-sm font-medium flex items-center gap-1.5">
                      <Tag className="h-3.5 w-3.5" style={{ color: corPrimaria }} /> Cupom de desconto
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        value={cupomCodigo}
                        onChange={(e) => setCupomCodigo(e.target.value.toUpperCase())}
                        placeholder="Digite seu cupom"
                        maxLength={30}
                        className="uppercase rounded-xl"
                      />
                      <Button variant="outline" onClick={aplicarCupom} disabled={cupomLoading || !cupomCodigo.trim()} className="rounded-xl">
                        {cupomLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Aplicar"}
                      </Button>
                    </div>
                    {cupomAplicado && (
                      <Badge className="text-xs" style={{ backgroundColor: corPrimaria }}>
                        {cupomAplicado.tipo_desconto === "percentual"
                          ? `${cupomAplicado.valor_desconto}% de desconto`
                          : `${formatCurrency(cupomAplicado.valor_desconto)} de desconto`}
                      </Badge>
                    )}
                  </div>

                  <Collapsible open={moreOptionsOpen} onOpenChange={setMoreOptionsOpen}>
                    <CollapsibleTrigger asChild>
                      <button className="flex items-center gap-2 text-sm font-medium hover:opacity-80 transition-opacity w-full py-2" style={{ color: corPrimaria }}>
                        <ChevronDown className={`h-4 w-4 transition-transform duration-300 ${moreOptionsOpen ? "rotate-180" : ""}`} />
                        {moreOptionsOpen ? "Ocultar opções" : "Mais opções (email, observações)"}
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="space-y-4 pt-2 animate-accordion-down">
                      <div>
                        <Label className="text-sm font-medium">Email (opcional)</Label>
                        <Input value={clienteEmail} onChange={(e) => setClienteEmail(e.target.value)} placeholder="seu@email.com" type="email" maxLength={255} className="mt-1 rounded-xl" />
                      </div>
                      <div>
                        <Label className="text-sm font-medium">Observações (opcional)</Label>
                        <Textarea value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Alguma observação..." maxLength={500} rows={2} className="mt-1 rounded-xl" />
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                </div>

                {/* LGPD Checkbox */}
                {routeSlug && (
                  <div className="flex items-start gap-2 mt-4">
                    <Checkbox
                      id="aceite-termos"
                      checked={aceiteTermos}
                      onCheckedChange={(v) => setAceiteTermos(!!v)}
                      className="mt-0.5"
                    />
                    <label htmlFor="aceite-termos" className="text-xs text-muted-foreground leading-tight cursor-pointer">
                      Li e aceito os{" "}
                      <a href={`/termos/${routeSlug}`} target="_blank" rel="noopener noreferrer" className="underline font-medium" style={{ color: corPrimaria }}>
                        Termos de Uso e Política de Privacidade
                      </a>
                    </label>
                  </div>
                )}

                <div className="flex gap-3 mt-6">
                  <Button variant="outline" onClick={() => goToStep(2)} className="flex-1 rounded-xl h-11">
                    <ChevronLeft className="h-4 w-4 mr-1" /> Voltar
                  </Button>
                  <Button
                    className="flex-1 rounded-xl h-11"
                    disabled={!clienteNome.trim() || !clienteTelefone.trim() || (!!routeSlug && !aceiteTermos)}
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

                <div className="glassmorphism rounded-2xl shadow-lg overflow-hidden border border-border/30">
                  <div className="divide-y divide-border/30">
                    <div className="p-4 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${corPrimaria}, ${corPrimaria}bb)` }}>
                        <Scissors className="h-5 w-5" />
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
                        <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${corPrimaria}, ${corPrimaria}bb)` }}>
                          <User className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground">Profissional</p>
                          <p className="font-semibold text-foreground">{selectedProfissional.nome}</p>
                        </div>
                      </div>
                    )}

                    <div className="p-4 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${corPrimaria}, ${corPrimaria}bb)` }}>
                        <CalendarIcon className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Data e Horário</p>
                        <p className="font-semibold text-foreground">
                          {selectedDate && format(selectedDate, "dd 'de' MMMM 'de' yyyy", { locale: ptBR })} às {selectedSlot}
                        </p>
                      </div>
                    </div>

                    <div className="p-4 flex items-center gap-3">
                      <div className="h-10 w-10 rounded-xl flex items-center justify-center flex-shrink-0 text-white" style={{ background: `linear-gradient(135deg, ${corPrimaria}, ${corPrimaria}bb)` }}>
                        <ClipboardList className="h-5 w-5" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Cliente</p>
                        <p className="font-semibold text-foreground">{clienteNome}</p>
                        <p className="text-xs text-muted-foreground">{clienteTelefone}</p>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 border-t border-border/30" style={{ background: `linear-gradient(135deg, ${corPrimaria}08, ${corPrimaria}15)` }}>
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
                    className="flex-1 rounded-xl h-12 text-base font-semibold btn-shimmer"
                    disabled={submitting}
                    onClick={confirmar}
                    style={{
                      background: `linear-gradient(90deg, ${corPrimaria}, ${corPrimaria}dd, ${corPrimaria})`,
                      backgroundSize: "200% 100%",
                      color: "white",
                    }}
                  >
                    <span className="flex items-center gap-2">
                      {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
                      Confirmar Agendamento
                    </span>
                  </Button>
                </div>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="text-center text-xs text-muted-foreground flex items-center justify-center gap-1"
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Sem compromisso — cancele a qualquer momento
                </motion.p>
              </div>
            )}

          </motion.div>
        </AnimatePresence>
      </div>

      {/* ========== WHATSAPP FAB ========== */}
      {whatsappNumber && (
        <motion.a
          initial={{ scale: 0, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ delay: 1, type: "spring", stiffness: 300 }}
          href={`https://wa.me/${whatsappNumber.replace(/\D/g, "")}`}
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-6 right-6 h-14 w-14 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg hover:bg-emerald-600 hover:scale-110 transition-all duration-200 z-50 hover:shadow-xl"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-7 w-7">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
          </svg>
        </motion.a>
      )}
    </div>
  );
}
