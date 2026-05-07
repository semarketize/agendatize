import { useState, useMemo, useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Users, Search, Star, TrendingUp, AlertTriangle, UserX,
  MessageCircle, Calendar, Phone, Mail, Clock, DollarSign,
  Tag, StickyNote, Loader2, ArrowUpDown, Download, Send,
  Gift, Award, Filter, Save, Merge, TrendingDown, CalendarPlus,
  Cake, Trophy, Zap, BarChart3, ChevronUp, ChevronDown, Minus,
} from "lucide-react";
import { formatCurrency, formatDateTime } from "@/utils/dateUtils";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import NovoAgendamentoModal from "@/components/dashboard/NovoAgendamentoModal";
import WhatsAppTemplates from "@/components/dashboard/WhatsAppTemplates";

// Format phone with Brazilian mask (XX) XXXXX-XXXX
function formatPhone(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  // Remove country code 55 if present
  const local = digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
  if (local.length === 11) return `(${local.slice(0, 2)}) ${local.slice(2, 7)}-${local.slice(7)}`;
  if (local.length === 10) return `(${local.slice(0, 2)}) ${local.slice(2, 6)}-${local.slice(6)}`;
  return raw;
}

// Extract first name from full name
function firstName(name: string): string {
  return name.split(" ")[0] || name;
}

// Replace all template variables with real data + formatting + fallbacks
function replaceTemplateVars(
  text: string,
  client: ClientSummary | null | undefined,
  biz: { nome_negocio?: string | null; endereco?: string | null; whatsapp?: string | null } | null | undefined,
  opts?: { isSample?: boolean }
): string {
  const nome = client?.cliente_nome || (opts?.isSample ? "Maria Silva" : "Cliente");
  const telefone = client?.cliente_telefone
    ? formatPhone(client.cliente_telefone)
    : (opts?.isSample ? "(11) 99999-9999" : "");
  const nomeNegocio = biz?.nome_negocio || (opts?.isSample ? "Seu Negócio" : "");
  const endereco = biz?.endereco || "";

  let msg = text;
  msg = msg.replace(/{nome}/g, nome);
  msg = msg.replace(/{primeiro_nome}/g, firstName(nome));
  msg = msg.replace(/{telefone}/g, telefone);
  msg = msg.replace(/{nome_negocio}/g, nomeNegocio);
  msg = msg.replace(/{endereco}/g, endereco);
  // CRM-specific variables
  msg = msg.replace(/{total_agendamentos}/g, client?.total_agendamentos?.toString() || "0");
  msg = msg.replace(/{total_gasto}/g, client?.total_gasto ? formatCurrency(client.total_gasto) : "R$ 0,00");
  msg = msg.replace(/{ticket_medio}/g, client?.ticket_medio ? formatCurrency(client.ticket_medio) : "R$ 0,00");
  msg = msg.replace(/{dias_inativo}/g, client?.dias_desde_ultimo?.toString() || "0");
  // Clean up any remaining empty variable lines (e.g. {endereco} was empty)
  msg = msg.replace(/\n\s*\n\s*\n/g, "\n\n");
  return msg.trim();
}

interface WppTemplate {
  id: string;
  name: string;
  category: string;
  body: string;
}

interface ClientSummary {
  cliente_nome: string;
  cliente_telefone: string;
  cliente_email: string | null;
  total_agendamentos: number;
  total_gasto: number;
  ticket_medio: number;
  primeiro_agendamento: string;
  ultimo_agendamento: string;
  dias_desde_ultimo: number;
  nota_media: number;
  total_cancelamentos: number;
  status_cliente: "ativo" | "em_risco" | "inativo";
}

interface ClientNote {
  id: string;
  user_id: string;
  client_phone: string;
  note: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

interface ClientProfile {
  id: string;
  user_id: string;
  client_phone: string;
  birthday: string | null;
  loyalty_visits: number;
  loyalty_threshold: number;
  loyalty_reward_claimed: boolean;
}

interface SavedSegment {
  id: string;
  name: string;
  filters: SegmentFilters;
}

interface SegmentFilters {
  status?: string;
  minGasto?: number;
  maxGasto?: number;
  minVisitas?: number;
  maxVisitas?: number;
  diasInativo?: number;
}

const STATUS_CONFIG = {
  ativo: { label: "Ativo", color: "bg-emerald-100 text-emerald-800", icon: TrendingUp },
  em_risco: { label: "Em risco", color: "bg-amber-100 text-amber-800", icon: AlertTriangle },
  inativo: { label: "Inativo", color: "bg-red-100 text-red-800", icon: UserX },
};

const PRESET_TAGS = ["VIP", "Fiel", "Novo", "Reclamação", "Indicação", "Corporativo"];

type SortField = "ultimo_agendamento" | "total_gasto" | "total_agendamentos" | "score";

function calcScore(c: ClientSummary): number {
  const freqScore = Math.min(c.total_agendamentos / 20, 1) * 40;
  const gastoScore = Math.min(c.total_gasto / 5000, 1) * 35;
  const ratingScore = (c.nota_media / 5) * 15;
  const recencyScore = c.dias_desde_ultimo <= 30 ? 10 : c.dias_desde_ultimo <= 90 ? 5 : 0;
  return Math.round(freqScore + gastoScore + ratingScore + recencyScore);
}

export default function Clientes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [sortBy, setSortBy] = useState<SortField>("ultimo_agendamento");
  const [selectedClient, setSelectedClient] = useState<ClientSummary | null>(null);
  const [noteText, setNoteText] = useState("");
  const [editingTags, setEditingTags] = useState<string[]>([]);

  // Bulk messaging
  const [selectedPhones, setSelectedPhones] = useState<Set<string>>(new Set());
  const [bulkMsgOpen, setBulkMsgOpen] = useState(false);
  const [bulkMsg, setBulkMsg] = useState("");
  const [bulkSending, setBulkSending] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");

  // Advanced filters
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advFilters, setAdvFilters] = useState<SegmentFilters>({});
  const [segmentName, setSegmentName] = useState("");

  // Merge
  const [mergeOpen, setMergeOpen] = useState(false);

  // Quick booking
  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookingDate, setBookingDate] = useState<Date | undefined>();

  // Fetch client summary via RPC
  const { data: clients = [], isLoading } = useQuery({
    queryKey: ["client-summary", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_client_summary", {
        p_prestador_id: user!.id,
      });
      if (error) throw error;
      return (data || []) as ClientSummary[];
    },
    enabled: !!user?.id,
  });

  // Fetch client profiles (birthday, loyalty)
  const { data: clientProfiles = [] } = useQuery({
    queryKey: ["client-profiles", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("client_profiles")
        .select("*")
        .eq("user_id", user!.id);
      return (data || []) as ClientProfile[];
    },
    enabled: !!user?.id,
  });

  const profileMap = useMemo(() => {
    const m: Record<string, ClientProfile> = {};
    clientProfiles.forEach((p) => { m[p.client_phone] = p; });
    return m;
  }, [clientProfiles]);

  // Fetch saved segments
  const { data: segments = [] } = useQuery({
    queryKey: ["client-segments", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("client_segments")
        .select("*")
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false });
      return (data || []) as SavedSegment[];
    },
    enabled: !!user?.id,
  });

  // Fetch notes for selected client
  const { data: clientNote } = useQuery({
    queryKey: ["client-note", user?.id, selectedClient?.cliente_telefone],
    queryFn: async () => {
      const { data } = await supabase
        .from("client_notes")
        .select("*")
        .eq("user_id", user!.id)
        .eq("client_phone", selectedClient!.cliente_telefone)
        .maybeSingle();
      return data as ClientNote | null;
    },
    enabled: !!user?.id && !!selectedClient,
  });

  // Fetch appointment history for selected client
  const { data: clientHistory = [] } = useQuery({
    queryKey: ["client-history", user?.id, selectedClient?.cliente_telefone],
    queryFn: async () => {
      const { data } = await supabase
        .from("agendamentos")
        .select("id, data_hora, status, valor_final, servico_id, observacoes")
        .eq("prestador_id", user!.id)
        .eq("cliente_telefone", selectedClient!.cliente_telefone)
        .order("data_hora", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!user?.id && !!selectedClient,
  });

  // Fetch WhatsApp messages for selected client
  const { data: clientMessages = [] } = useQuery({
    queryKey: ["client-messages", user?.id, selectedClient?.cliente_telefone],
    queryFn: async () => {
      const phone = selectedClient!.cliente_telefone.replace(/\D/g, "");
      const { data } = await supabase
        .from("zapi_messages")
        .select("id, direction, body, message_type, media_url, created_at, is_automation")
        .eq("user_id", user!.id)
        .or(`phone.eq.${phone},phone.eq.55${phone},phone.like.%${phone.slice(-9)}%`)
        .order("created_at", { ascending: false })
        .limit(50);
      return data || [];
    },
    enabled: !!user?.id && !!selectedClient,
  });

  // Fetch service names
  const { data: servicos = [] } = useQuery({
    queryKey: ["servicos-names", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("servicos")
        .select("id, nome")
        .eq("prestador_id", user!.id);
      return data || [];
    },
    enabled: !!user?.id,
  });

  const servicoMap = useMemo(() => {
    const m: Record<string, string> = {};
    servicos.forEach((s: any) => { m[s.id] = s.nome; });
    return m;
  }, [servicos]);

  // Fetch Z-API instance
  const { data: zapiInstance } = useQuery({
    queryKey: ["zapi-instance", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("zapi_instances")
        .select("id, instance_id, instance_token, connected")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch business profile for template variables
  const { data: bizProfile } = useQuery({
    queryKey: ["biz-profile", user?.id],
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("nome_negocio, endereco, whatsapp")
        .eq("id", user!.id)
        .maybeSingle();
      return data;
    },
    enabled: !!user?.id,
  });

  // Load saved templates
  const savedTemplates = useMemo<WppTemplate[]>(() => {
    if (!user?.id) return [];
    try {
      const raw = localStorage.getItem(`wpp_templates_${user.id}`);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }, [user?.id, bulkMsgOpen]);

  // Build preview with real client data
  const bulkPreview = useMemo(() => {
    if (!bulkMsg.trim()) return "";
    const firstPhone = Array.from(selectedPhones)[0];
    const client = firstPhone ? clients.find(c => c.cliente_telefone === firstPhone) : null;
    return replaceTemplateVars(bulkMsg, client, bizProfile, { isSample: !client });
  }, [bulkMsg, selectedPhones, clients, bizProfile]);

  // Sync note text when clientNote loads
  useMemo(() => {
    if (clientNote) {
      setNoteText(clientNote.note || "");
      setEditingTags(clientNote.tags || []);
    } else {
      setNoteText("");
      setEditingTags([]);
    }
  }, [clientNote]);

  // Save note mutation
  const saveNote = useMutation({
    mutationFn: async () => {
      if (!selectedClient || !user) return;
      const payload = {
        user_id: user.id,
        client_phone: selectedClient.cliente_telefone,
        note: noteText || null,
        tags: editingTags,
      };
      if (clientNote) {
        await supabase
          .from("client_notes")
          .update({ note: payload.note, tags: payload.tags })
          .eq("id", clientNote.id);
      } else {
        await supabase.from("client_notes").insert(payload);
      }
    },
    onSuccess: () => {
      toast.success("Anotação salva!");
      queryClient.invalidateQueries({ queryKey: ["client-note"] });
    },
    onError: () => toast.error("Erro ao salvar anotação"),
  });

  // Save client profile (birthday/loyalty)
  const saveProfile = useMutation({
    mutationFn: async (data: { phone: string; birthday?: string | null; loyalty_threshold?: number }) => {
      if (!user) return;
      const existing = profileMap[data.phone];
      if (existing) {
        await supabase.from("client_profiles").update({
          birthday: data.birthday ?? existing.birthday,
          loyalty_threshold: data.loyalty_threshold ?? existing.loyalty_threshold,
        }).eq("id", existing.id);
      } else {
        await supabase.from("client_profiles").insert({
          user_id: user.id,
          client_phone: data.phone,
          birthday: data.birthday || null,
          loyalty_threshold: data.loyalty_threshold || 10,
        });
      }
    },
    onSuccess: () => {
      toast.success("Perfil atualizado!");
      queryClient.invalidateQueries({ queryKey: ["client-profiles"] });
    },
  });

  // Save segment
  const saveSegment = useMutation({
    mutationFn: async () => {
      if (!user || !segmentName.trim()) return;
      await supabase.from("client_segments").insert({
        user_id: user.id,
        name: segmentName.trim(),
        filters: advFilters as any,
      });
    },
    onSuccess: () => {
      toast.success("Segmento salvo!");
      setSegmentName("");
      queryClient.invalidateQueries({ queryKey: ["client-segments"] });
    },
  });

  // Filtering & sorting
  const filtered = useMemo(() => {
    let list = clients;
    if (statusFilter !== "todos") {
      list = list.filter((c) => c.status_cliente === statusFilter);
    }
    if (search) {
      const s = search.toLowerCase();
      list = list.filter(
        (c) =>
          c.cliente_nome?.toLowerCase().includes(s) ||
          c.cliente_telefone?.includes(s)
      );
    }
    // Advanced filters
    if (advFilters.status && advFilters.status !== "todos") {
      list = list.filter((c) => c.status_cliente === advFilters.status);
    }
    if (advFilters.minGasto) list = list.filter((c) => c.total_gasto >= advFilters.minGasto!);
    if (advFilters.maxGasto) list = list.filter((c) => c.total_gasto <= advFilters.maxGasto!);
    if (advFilters.minVisitas) list = list.filter((c) => c.total_agendamentos >= advFilters.minVisitas!);
    if (advFilters.maxVisitas) list = list.filter((c) => c.total_agendamentos <= advFilters.maxVisitas!);
    if (advFilters.diasInativo) list = list.filter((c) => c.dias_desde_ultimo >= advFilters.diasInativo!);

    return [...list].sort((a, b) => {
      if (sortBy === "total_gasto") return (b.total_gasto || 0) - (a.total_gasto || 0);
      if (sortBy === "total_agendamentos") return (b.total_agendamentos || 0) - (a.total_agendamentos || 0);
      if (sortBy === "score") return calcScore(b) - calcScore(a);
      return new Date(b.ultimo_agendamento || 0).getTime() - new Date(a.ultimo_agendamento || 0).getTime();
    });
  }, [clients, statusFilter, search, sortBy, advFilters]);

  // KPIs
  const kpis = useMemo(() => {
    const total = clients.length;
    const ativos = clients.filter((c) => c.status_cliente === "ativo").length;
    const emRisco = clients.filter((c) => c.status_cliente === "em_risco").length;
    const inativos = clients.filter((c) => c.status_cliente === "inativo").length;
    const totalGasto = clients.reduce((s, c) => s + (c.total_gasto || 0), 0);
    const ticketMedio = total > 0 ? totalGasto / clients.reduce((s, c) => s + (c.total_agendamentos || 0), 0) : 0;
    return { total, ativos, emRisco, inativos, ticketMedio };
  }, [clients]);

  // Top 10
  const top10 = useMemo(() =>
    [...clients].sort((a, b) => calcScore(b) - calcScore(a)).slice(0, 10),
    [clients]
  );

  // Duplicate detection
  const duplicates = useMemo(() => {
    const groups: Record<string, ClientSummary[]> = {};
    clients.forEach((c) => {
      const phone = c.cliente_telefone.replace(/\D/g, "").slice(-9);
      (groups[phone] ||= []).push(c);
    });
    return Object.values(groups).filter((g) => g.length > 1);
  }, [clients]);

  // Birthday alerts
  const birthdayAlerts = useMemo(() => {
    const today = new Date();
    const month = today.getMonth() + 1;
    const day = today.getDate();
    return clientProfiles.filter((p) => {
      if (!p.birthday) return false;
      const [, m, d] = p.birthday.split("-").map(Number);
      return m === month && Math.abs(d - day) <= 3;
    });
  }, [clientProfiles]);

  const toggleTag = (tag: string) => {
    setEditingTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleSelect = (phone: string) => {
    setSelectedPhones((prev) => {
      const next = new Set(prev);
      if (next.has(phone)) next.delete(phone);
      else next.add(phone);
      return next;
    });
  };

  const selectAll = () => {
    if (selectedPhones.size === filtered.length) {
      setSelectedPhones(new Set());
    } else {
      setSelectedPhones(new Set(filtered.map((c) => c.cliente_telefone)));
    }
  };

  const statusBadge = (status: string) => {
    const cfg = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG];
    if (!cfg) return null;
    return <Badge className={cn("text-xs", cfg.color)}>{cfg.label}</Badge>;
  };

  const agStatusLabel: Record<string, string> = {
    agendado: "Agendado",
    confirmado: "Confirmado",
    realizado: "Realizado",
    cancelado: "Cancelado",
  };

  // Export CSV
  const exportCSV = useCallback(() => {
    const header = "Nome,Telefone,Email,Visitas,Total Gasto,Ticket Médio,Última Visita (dias),Nota,Cancelamentos,Status,Score\n";
    const rows = filtered.map((c) =>
      `"${c.cliente_nome}","${c.cliente_telefone}","${c.cliente_email || ""}",${c.total_agendamentos},${c.total_gasto},${c.ticket_medio},${c.dias_desde_ultimo},${c.nota_media},${c.total_cancelamentos},${c.status_cliente},${calcScore(c)}`
    ).join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `clientes_${format(new Date(), "yyyy-MM-dd")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exportado!");
  }, [filtered]);

  // Bulk WhatsApp send
  const sendBulkMessage = async () => {
    if (!zapiInstance?.connected || !bulkMsg.trim() || selectedPhones.size === 0) {
      toast.error("Configure o WhatsApp e selecione clientes");
      return;
    }
    setBulkSending(true);
    let sent = 0;
    for (const phone of selectedPhones) {
      const cleanPhone = phone.replace(/\D/g, "");
      const fullPhone = cleanPhone.length <= 11 ? `55${cleanPhone}` : cleanPhone;
      try {
        const cl = clients.find((c) => c.cliente_telefone === phone);
        const personalizedMsg = replaceTemplateVars(bulkMsg, cl, bizProfile);
        await supabase.functions.invoke("zapi-send", {
          body: {
            instance_id: zapiInstance.instance_id,
            instance_token: zapiInstance.instance_token,
            phone: fullPhone,
            message: personalizedMsg,
          },
        });
        sent++;
      } catch { /* continue */ }
    }
    setBulkSending(false);
    setBulkMsgOpen(false);
    setBulkMsg("");
    setSelectedPhones(new Set());
    toast.success(`${sent} mensagens enviadas!`);
  };

  // Trend indicator component
  const TrendIndicator = ({ client }: { client: ClientSummary }) => {
    const score = calcScore(client);
    if (client.dias_desde_ultimo <= 15) return <ChevronUp className="h-3.5 w-3.5 text-emerald-500" />;
    if (client.dias_desde_ultimo <= 45) return <Minus className="h-3.5 w-3.5 text-muted-foreground" />;
    return <ChevronDown className="h-3.5 w-3.5 text-destructive" />;
  };

  // Score badge
  const ScoreBadge = ({ client }: { client: ClientSummary }) => {
    const score = calcScore(client);
    const color = score >= 70 ? "bg-emerald-100 text-emerald-800" :
      score >= 40 ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-800";
    return <Badge className={cn("text-[10px] font-mono", color)}>{score}</Badge>;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Clientes</h1>
          <p className="text-muted-foreground text-sm">CRM completo para gestão e retenção de clientes</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          {selectedPhones.size > 0 && (
            <Button variant="outline" size="sm" onClick={() => setBulkMsgOpen(true)} className="gap-1">
              <Send className="h-4 w-4" /> Enviar ({selectedPhones.size})
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={exportCSV} className="gap-1">
            <Download className="h-4 w-4" /> Exportar
          </Button>
          {duplicates.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setMergeOpen(true)} className="gap-1">
              <Merge className="h-4 w-4" /> Duplicados ({duplicates.length})
            </Button>
          )}
        </div>
      </div>

      {/* Birthday alerts */}
      {birthdayAlerts.length > 0 && (
        <div className="rounded-lg border border-pink-200 bg-pink-50 dark:bg-pink-950/20 dark:border-pink-800 p-3 flex items-center gap-3">
          <Cake className="h-5 w-5 text-pink-500 shrink-0" />
          <div className="text-sm">
            <span className="font-medium text-pink-800 dark:text-pink-300">Aniversariantes próximos: </span>
            {birthdayAlerts.map((p) => {
              const c = clients.find((cl) => cl.cliente_telefone === p.client_phone);
              return c?.cliente_nome || p.client_phone;
            }).join(", ")}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-sm shrink-0">
              <Users className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold">{kpis.total}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 flex items-center justify-center shadow-sm shrink-0">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold">{kpis.ativos}</p>
              <p className="text-xs text-muted-foreground">Ativos</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-amber-400 to-amber-500 flex items-center justify-center shadow-sm shrink-0">
              <AlertTriangle className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold">{kpis.emRisco}</p>
              <p className="text-xs text-muted-foreground">Em risco</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-destructive to-destructive/70 flex items-center justify-center shadow-sm shrink-0">
              <UserX className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold">{kpis.inativos}</p>
              <p className="text-xs text-muted-foreground">Inativos</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-0 shadow-sm">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-secondary to-secondary/70 flex items-center justify-center shadow-sm shrink-0">
              <DollarSign className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-2xl font-bold">{formatCurrency(kpis.ticketMedio || 0)}</p>
              <p className="text-xs text-muted-foreground">Ticket Médio</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="todos">
        <TabsList>
          <TabsTrigger value="todos">Todos</TabsTrigger>
          <TabsTrigger value="reativacao" className="gap-1">
            <AlertTriangle className="h-3.5 w-3.5" /> Reativação
          </TabsTrigger>
          <TabsTrigger value="top10" className="gap-1">
            <Trophy className="h-3.5 w-3.5" /> Top 10
          </TabsTrigger>
          <TabsTrigger value="segments" className="gap-1">
            <Filter className="h-3.5 w-3.5" /> Segmentos
          </TabsTrigger>
          <TabsTrigger value="templates" className="gap-1">
            <MessageCircle className="h-3.5 w-3.5" /> Templates
          </TabsTrigger>
        </TabsList>

        <TabsContent value="templates" className="mt-4">
          <WhatsAppTemplates />
        </TabsContent>

        <TabsContent value="todos" className="space-y-4 mt-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder="Buscar por nome ou telefone..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="ativo">Ativos</SelectItem>
                <SelectItem value="em_risco">Em risco</SelectItem>
                <SelectItem value="inativo">Inativos</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortField)}>
              <SelectTrigger className="w-48">
                <ArrowUpDown className="h-4 w-4 mr-1" /><SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ultimo_agendamento">Último agendamento</SelectItem>
                <SelectItem value="total_gasto">Maior gasto</SelectItem>
                <SelectItem value="total_agendamentos">Mais visitas</SelectItem>
                <SelectItem value="score">Maior score</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={() => setAdvancedOpen(!advancedOpen)} className={cn(advancedOpen && "bg-primary text-primary-foreground")}>
              <Filter className="h-4 w-4" />
            </Button>
          </div>

          {/* Advanced filters */}
          {advancedOpen && (
            <Card className="border-0 shadow-sm">
              <CardContent className="pt-4 pb-3">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                  <div>
                    <Label className="text-xs">Gasto mínimo</Label>
                    <Input type="number" placeholder="0" value={advFilters.minGasto || ""} onChange={(e) => setAdvFilters({ ...advFilters, minGasto: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                  <div>
                    <Label className="text-xs">Gasto máximo</Label>
                    <Input type="number" placeholder="∞" value={advFilters.maxGasto || ""} onChange={(e) => setAdvFilters({ ...advFilters, maxGasto: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                  <div>
                    <Label className="text-xs">Min. visitas</Label>
                    <Input type="number" placeholder="0" value={advFilters.minVisitas || ""} onChange={(e) => setAdvFilters({ ...advFilters, minVisitas: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                  <div>
                    <Label className="text-xs">Max. visitas</Label>
                    <Input type="number" placeholder="∞" value={advFilters.maxVisitas || ""} onChange={(e) => setAdvFilters({ ...advFilters, maxVisitas: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                  <div>
                    <Label className="text-xs">Dias inativo ≥</Label>
                    <Input type="number" placeholder="30" value={advFilters.diasInativo || ""} onChange={(e) => setAdvFilters({ ...advFilters, diasInativo: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  <Input placeholder="Nome do segmento..." value={segmentName} onChange={(e) => setSegmentName(e.target.value)} className="max-w-xs" />
                  <Button size="sm" variant="outline" onClick={() => saveSegment.mutate()} disabled={!segmentName.trim()}>
                    <Save className="h-4 w-4 mr-1" /> Salvar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setAdvFilters({}); setAdvancedOpen(false); }}>Limpar</Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Select all */}
          <div className="flex items-center gap-2 px-1">
            <Checkbox checked={selectedPhones.size === filtered.length && filtered.length > 0} onCheckedChange={selectAll} />
            <span className="text-xs text-muted-foreground">Selecionar todos ({filtered.length})</span>
          </div>

          {renderClientList(filtered, true)}
        </TabsContent>

        <TabsContent value="reativacao" className="space-y-4 mt-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-4">
            <h3 className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" /> Clientes que precisam de atenção
            </h3>
            <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
              Clientes inativos há mais de 30 dias. Selecione e envie mensagens de reativação!
            </p>
          </div>
          {renderClientList(
            clients.filter((c) => c.status_cliente === "em_risco" || c.status_cliente === "inativo")
              .sort((a, b) => (b.dias_desde_ultimo || 0) - (a.dias_desde_ultimo || 0)),
            true
          )}
        </TabsContent>

        <TabsContent value="top10" className="space-y-4 mt-4">
          <div className="rounded-lg border border-amber-200 bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-950/20 dark:to-yellow-950/20 dark:border-amber-800 p-4">
            <h3 className="font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-2">
              <Trophy className="h-4 w-4" /> Top 10 Clientes
            </h3>
            <p className="text-sm text-amber-700 dark:text-amber-400 mt-1">
              Ranking baseado em frequência, gasto total e avaliações.
            </p>
          </div>
          {renderClientList(top10, false)}
        </TabsContent>

        <TabsContent value="segments" className="space-y-4 mt-4">
          {segments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Filter className="h-12 w-12 mx-auto mb-2 opacity-30" />
              <p>Nenhum segmento salvo</p>
              <p className="text-xs mt-1">Use os filtros avançados na aba "Todos" e salve como segmento</p>
            </div>
          ) : (
            <div className="grid gap-3">
              {segments.map((seg) => (
                <Card key={seg.id} className="border-0 shadow-sm cursor-pointer hover:bg-muted/50 transition-colors"
                  onClick={() => { setAdvFilters(seg.filters as SegmentFilters); setStatusFilter("todos"); }}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium">{seg.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {Object.entries(seg.filters as Record<string, any>).filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join(" · ")}
                      </p>
                    </div>
                    <Button size="sm" variant="outline" onClick={(e) => {
                      e.stopPropagation();
                      setAdvFilters(seg.filters as SegmentFilters);
                      setStatusFilter("todos");
                    }}>Aplicar</Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Client Detail Sheet */}
      <Sheet open={!!selectedClient} onOpenChange={(o) => !o && setSelectedClient(null)}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
          {selectedClient && (
            <>
              <SheetHeader>
                <SheetTitle className="flex items-center gap-2">
                  {selectedClient.cliente_nome || "Cliente"}
                  {statusBadge(selectedClient.status_cliente)}
                  <ScoreBadge client={selectedClient} />
                </SheetTitle>
              </SheetHeader>

              <div className="space-y-6 mt-6">
                {/* Contact info */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    {selectedClient.cliente_telefone}
                  </div>
                  {selectedClient.cliente_email && (
                    <div className="flex items-center gap-2 text-sm">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      {selectedClient.cliente_email}
                    </div>
                  )}
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Visitas</p>
                    <p className="text-xl font-bold flex items-center gap-1">
                      {selectedClient.total_agendamentos}
                      <TrendIndicator client={selectedClient} />
                    </p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Total gasto</p>
                    <p className="text-xl font-bold">{formatCurrency(selectedClient.total_gasto || 0)}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Ticket médio</p>
                    <p className="text-xl font-bold">{formatCurrency(selectedClient.ticket_medio || 0)}</p>
                  </div>
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Última visita</p>
                    <p className="text-lg font-bold">{selectedClient.dias_desde_ultimo}d atrás</p>
                  </div>
                  {selectedClient.nota_media > 0 && (
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Avaliação</p>
                      <p className="text-xl font-bold flex items-center gap-1">
                        <Star className="h-4 w-4 text-amber-400 fill-amber-400" />
                        {selectedClient.nota_media}
                      </p>
                    </div>
                  )}
                  <div className="rounded-lg border p-3">
                    <p className="text-xs text-muted-foreground">Score</p>
                    <p className="text-xl font-bold flex items-center gap-1">
                      <BarChart3 className="h-4 w-4 text-primary" />
                      {calcScore(selectedClient)}
                    </p>
                  </div>
                </div>

                {/* Loyalty */}
                {(() => {
                  const profile = profileMap[selectedClient.cliente_telefone];
                  const visits = selectedClient.total_agendamentos;
                  const threshold = profile?.loyalty_threshold || 10;
                  const progress = ((visits % threshold) / threshold) * 100;
                  const completed = Math.floor(visits / threshold);
                  return (
                    <div className="space-y-2">
                      <p className="text-sm font-medium flex items-center gap-1">
                        <Award className="h-4 w-4" /> Programa de Fidelidade
                      </p>
                      <div className="rounded-lg border p-3 space-y-2">
                        <div className="flex justify-between text-sm">
                          <span>{visits % threshold} / {threshold} visitas</span>
                          {completed > 0 && <Badge className="bg-amber-100 text-amber-800 text-xs"><Trophy className="h-3 w-3 mr-1" /> {completed}x resgatado</Badge>}
                        </div>
                        <Progress value={progress} className="h-2" />
                        <p className="text-xs text-muted-foreground">
                          {threshold - (visits % threshold)} visitas para próxima recompensa
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Birthday */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Cake className="h-4 w-4" /> Aniversário
                  </p>
                  <Input
                    type="date"
                    value={profileMap[selectedClient.cliente_telefone]?.birthday || ""}
                    onChange={(e) => saveProfile.mutate({ phone: selectedClient.cliente_telefone, birthday: e.target.value || null })}
                    className="max-w-xs"
                  />
                </div>

                {/* Quick actions */}
                <div className="flex gap-2 flex-wrap">
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => {
                    const phone = selectedClient.cliente_telefone.replace(/\D/g, "");
                    const msg = encodeURIComponent(`Olá ${selectedClient.cliente_nome}!`);
                    window.open(`https://wa.me/55${phone}?text=${msg}`, "_blank");
                  }}>
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </Button>
                  <Button variant="outline" size="sm" className="gap-1" onClick={() => {
                    setBookingDate(undefined);
                    setBookingOpen(true);
                  }}>
                    <CalendarPlus className="h-4 w-4" /> Agendar
                  </Button>
                </div>

                {/* Tags */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1"><Tag className="h-4 w-4" /> Tags</p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_TAGS.map((tag) => (
                      <Badge key={tag} variant={editingTags.includes(tag) ? "default" : "outline"} className="cursor-pointer text-xs" onClick={() => toggleTag(tag)}>
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1"><StickyNote className="h-4 w-4" /> Anotações</p>
                  <Textarea value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Observações sobre este cliente..." rows={3} className="text-sm" />
                  <Button size="sm" onClick={() => saveNote.mutate()} disabled={saveNote.isPending}>
                    {saveNote.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                    Salvar
                  </Button>
                </div>

                {/* Unified Timeline */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1"><Clock className="h-4 w-4" /> Timeline</p>
                  <ScrollArea className="max-h-80">
                    <div className="space-y-2">
                      {[
                        ...clientHistory.map((ag: any) => ({
                          type: "agendamento" as const,
                          date: ag.data_hora,
                          data: ag,
                        })),
                        ...clientMessages.map((msg: any) => ({
                          type: "mensagem" as const,
                          date: msg.created_at,
                          data: msg,
                        })),
                      ]
                        .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                        .map((item, idx) => (
                          <div key={idx} className="rounded border p-2 text-sm">
                            {item.type === "agendamento" ? (
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-medium flex items-center gap-1">
                                    <Calendar className="h-3 w-3 text-primary" />
                                    {servicoMap[item.data.servico_id] || "Serviço"}
                                  </p>
                                  <p className="text-xs text-muted-foreground">{formatDateTime(item.data.data_hora)}</p>
                                </div>
                                <div className="text-right">
                                  <p className="font-medium">{item.data.valor_final ? formatCurrency(item.data.valor_final) : "—"}</p>
                                  <Badge variant="outline" className="text-[10px]">{agStatusLabel[item.data.status] || item.data.status}</Badge>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <p className="font-medium flex items-center gap-1">
                                  <MessageCircle className={cn("h-3 w-3", item.data.direction === "outgoing" ? "text-emerald-500" : "text-blue-500")} />
                                  {item.data.direction === "outgoing" ? "Enviada" : "Recebida"}
                                  {item.data.is_automation && <Badge className="text-[9px] bg-purple-100 text-purple-700 ml-1">Auto</Badge>}
                                </p>
                                <p className="text-xs text-muted-foreground mt-0.5">{item.data.body?.substring(0, 120) || "(mídia)"}</p>
                                <p className="text-[10px] text-muted-foreground">{formatDateTime(item.data.created_at)}</p>
                              </div>
                            )}
                          </div>
                        ))}
                      {clientHistory.length === 0 && clientMessages.length === 0 && (
                        <p className="text-xs text-muted-foreground text-center py-4">Nenhum registro</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>

      {/* Quick booking modal */}
      {selectedClient && (
        <NovoAgendamentoModal
          open={bookingOpen}
          onOpenChange={setBookingOpen}
          selectedDate={bookingDate}
        />
      )}

      {/* Bulk message dialog */}
      <Dialog open={bulkMsgOpen} onOpenChange={setBulkMsgOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Enviar Mensagem em Massa</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{selectedPhones.size} clientes selecionados</p>

            <div className="space-y-1">
              <Label className="text-xs font-medium">Usar template salvo</Label>
              <Select
                value={selectedTemplateId}
                onValueChange={(id) => {
                  setSelectedTemplateId(id);
                  const tpl = savedTemplates.find(t => t.id === id);
                  if (tpl) setBulkMsg(tpl.body);
                }}
              >
                <SelectTrigger className="h-9">
                  <SelectValue placeholder="Selecione um template..." />
                </SelectTrigger>
                <SelectContent>
                  {savedTemplates.length === 0 && (
                    <div className="px-3 py-2 text-xs text-muted-foreground">Nenhum template salvo. Crie na aba Templates.</div>
                  )}
                  {savedTemplates.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Mensagem</Label>
              <Textarea
                value={bulkMsg}
                onChange={(e) => { setBulkMsg(e.target.value); setSelectedTemplateId(""); }}
                placeholder="Olá {nome}! Temos uma promoção especial..."
                rows={4}
              />
              <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                Variáveis:{" "}
                {[
                  { k: "{nome}", l: "nome" },
                  { k: "{primeiro_nome}", l: "1º nome" },
                  { k: "{telefone}", l: "telefone" },
                  { k: "{nome_negocio}", l: "negócio" },
                  { k: "{endereco}", l: "endereço" },
                  { k: "{total_gasto}", l: "gasto total" },
                  { k: "{ticket_medio}", l: "ticket médio" },
                  { k: "{dias_inativo}", l: "dias inativo" },
                ].map(v => (
                  <Badge key={v.k} variant="outline" className="text-[10px] cursor-pointer" onClick={() => setBulkMsg(m => m + v.k)}>{v.l}</Badge>
                ))}
              </div>
            </div>

            {bulkMsg.trim() && (
              <div className="space-y-1">
                <Label className="text-xs font-medium">Preview (dados do 1º cliente selecionado)</Label>
                <div className="rounded-lg bg-[#dcf8c6] p-3 text-sm whitespace-pre-wrap text-foreground border">
                  {bulkPreview}
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkMsgOpen(false)}>Cancelar</Button>
            <Button onClick={sendBulkMessage} disabled={bulkSending || !bulkMsg.trim()}>
              {bulkSending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Send className="h-4 w-4 mr-1" />}
              Enviar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merge duplicates dialog */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Clientes Duplicados</DialogTitle>
          </DialogHeader>
          <ScrollArea className="max-h-[60vh]">
            <div className="space-y-4">
              {duplicates.map((group, idx) => (
                <Card key={idx} className="border shadow-sm">
                  <CardContent className="p-3 space-y-2">
                    <p className="text-xs font-medium text-muted-foreground">Possíveis duplicados:</p>
                    {group.map((c) => (
                      <div key={c.cliente_telefone} className="flex items-center justify-between text-sm">
                        <div>
                          <p className="font-medium">{c.cliente_nome}</p>
                          <p className="text-xs text-muted-foreground">{c.cliente_telefone}</p>
                        </div>
                        <span className="text-xs">{c.total_agendamentos} visitas</span>
                      </div>
                    ))}
                    <p className="text-xs text-muted-foreground italic">
                      Para unificar, atualize o telefone na próxima reserva para padronizar o formato.
                    </p>
                  </CardContent>
                </Card>
              ))}
              {duplicates.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">Nenhum duplicado detectado</p>
              )}
            </div>
          </ScrollArea>
        </DialogContent>
      </Dialog>
    </div>
  );

  function renderClientList(list: ClientSummary[], showCheckbox = false) {
    if (list.length === 0) {
      return (
        <div className="text-center py-12 text-muted-foreground">
          <Users className="h-12 w-12 mx-auto mb-2 opacity-30" />
          <p>Nenhum cliente encontrado</p>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        <div className="hidden md:grid grid-cols-[32px_1fr_80px_80px_100px_90px_60px_60px_70px] gap-2 px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          {showCheckbox && <span />}
          {!showCheckbox && <span />}
          <span>Cliente</span>
          <span>Visitas</span>
          <span>Gasto</span>
          <span>Ticket</span>
          <span>Última</span>
          <span>Nota</span>
          <span>Score</span>
          <span>Status</span>
        </div>

        {list.map((client) => {
          const profile = profileMap[client.cliente_telefone];
          const loyaltyProgress = profile ? ((client.total_agendamentos % (profile.loyalty_threshold || 10)) / (profile.loyalty_threshold || 10)) * 100 : null;

          return (
            <div key={client.cliente_telefone} className="flex items-center gap-2">
              {showCheckbox && (
                <Checkbox
                  checked={selectedPhones.has(client.cliente_telefone)}
                  onCheckedChange={() => toggleSelect(client.cliente_telefone)}
                  className="shrink-0"
                />
              )}
              <button
                onClick={() => setSelectedClient(client)}
                className="flex-1 text-left rounded-lg border bg-card hover:bg-muted/50 transition-colors p-3"
              >
                {/* Mobile layout */}
                <div className="md:hidden space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <p className="font-medium">{client.cliente_nome || "Sem nome"}</p>
                      <ScoreBadge client={client} />
                      <TrendIndicator client={client} />
                    </div>
                    {statusBadge(client.status_cliente)}
                  </div>
                  <div className="flex gap-4 text-xs text-muted-foreground">
                    <span>{client.total_agendamentos} visitas</span>
                    <span>{formatCurrency(client.total_gasto || 0)}</span>
                    <span>{client.dias_desde_ultimo}d atrás</span>
                  </div>
                  {loyaltyProgress !== null && (
                    <div className="flex items-center gap-2">
                      <Award className="h-3 w-3 text-amber-500" />
                      <Progress value={loyaltyProgress} className="h-1.5 flex-1" />
                    </div>
                  )}
                </div>

                {/* Desktop layout */}
                <div className="hidden md:grid grid-cols-[1fr_80px_80px_100px_90px_60px_60px_70px] gap-2 items-center">
                  <div className="flex items-center gap-2">
                    <div>
                      <p className="font-medium text-sm">{client.cliente_nome || "Sem nome"}</p>
                      <p className="text-xs text-muted-foreground">{client.cliente_telefone}</p>
                    </div>
                    {loyaltyProgress !== null && loyaltyProgress > 60 && (
                      <Award className="h-4 w-4 text-amber-500 shrink-0" />
                    )}
                    {profile?.birthday && (() => {
                      const today = new Date();
                      const [, m, d] = profile.birthday!.split("-").map(Number);
                      if (m === today.getMonth() + 1 && Math.abs(d - today.getDate()) <= 3) {
                        return <Cake className="h-4 w-4 text-pink-500 shrink-0" />;
                      }
                      return null;
                    })()}
                  </div>
                  <span className="text-sm flex items-center gap-1">{client.total_agendamentos} <TrendIndicator client={client} /></span>
                  <span className="text-sm">{formatCurrency(client.total_gasto || 0)}</span>
                  <span className="text-sm">{formatCurrency(client.ticket_medio || 0)}</span>
                  <span className="text-sm">{client.dias_desde_ultimo}d</span>
                  <span className="text-sm">
                    {client.nota_media > 0 ? (
                      <span className="flex items-center gap-0.5">
                        <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
                        {client.nota_media}
                      </span>
                    ) : "—"}
                  </span>
                  <ScoreBadge client={client} />
                  {statusBadge(client.status_cliente)}
                </div>
              </button>
            </div>
          );
        })}
      </div>
    );
  }
}
