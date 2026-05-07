import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet, SheetContent, SheetHeader, SheetTitle,
} from "@/components/ui/sheet";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Users, Search, Star, TrendingUp, AlertTriangle, UserX,
  MessageCircle, Calendar, Phone, Mail, Clock, DollarSign,
  Tag, StickyNote, Loader2, ArrowUpDown, X,
} from "lucide-react";
import { formatCurrency, formatDateTime } from "@/utils/dateUtils";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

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

const STATUS_CONFIG = {
  ativo: { label: "Ativo", color: "bg-emerald-100 text-emerald-800", icon: TrendingUp },
  em_risco: { label: "Em risco", color: "bg-amber-100 text-amber-800", icon: AlertTriangle },
  inativo: { label: "Inativo", color: "bg-red-100 text-red-800", icon: UserX },
};

const PRESET_TAGS = ["VIP", "Fiel", "Novo", "Reclamação", "Indicação", "Corporativo"];

type SortField = "ultimo_agendamento" | "total_gasto" | "total_agendamentos";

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

  // Fetch service names for history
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
    return [...list].sort((a, b) => {
      if (sortBy === "total_gasto") return (b.total_gasto || 0) - (a.total_gasto || 0);
      if (sortBy === "total_agendamentos") return (b.total_agendamentos || 0) - (a.total_agendamentos || 0);
      return new Date(b.ultimo_agendamento || 0).getTime() - new Date(a.ultimo_agendamento || 0).getTime();
    });
  }, [clients, statusFilter, search, sortBy]);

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

  const toggleTag = (tag: string) => {
    setEditingTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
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

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Clientes</h1>
        <p className="text-muted-foreground text-sm">Gerencie sua base de clientes e identifique oportunidades</p>
      </div>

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
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-success to-emerald-500 flex items-center justify-center shadow-sm shrink-0">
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
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-warning to-amber-500 flex items-center justify-center shadow-sm shrink-0">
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

      {/* Tabs: Todos / Reativação */}
      <Tabs defaultValue="todos">
        <TabsList>
          <TabsTrigger value="todos">Todos os Clientes</TabsTrigger>
          <TabsTrigger value="reativacao" className="gap-1">
            <AlertTriangle className="h-3.5 w-3.5" />
            Reativação
          </TabsTrigger>
        </TabsList>

        <TabsContent value="todos" className="space-y-4 mt-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou telefone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos</SelectItem>
                <SelectItem value="ativo">Ativos</SelectItem>
                <SelectItem value="em_risco">Em risco</SelectItem>
                <SelectItem value="inativo">Inativos</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortField)}>
              <SelectTrigger className="w-48">
                <ArrowUpDown className="h-4 w-4 mr-1" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ultimo_agendamento">Último agendamento</SelectItem>
                <SelectItem value="total_gasto">Maior gasto</SelectItem>
                <SelectItem value="total_agendamentos">Mais visitas</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Client list */}
          {renderClientList(filtered)}
        </TabsContent>

        <TabsContent value="reativacao" className="space-y-4 mt-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
            <h3 className="font-semibold text-amber-800 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              Clientes que precisam de atenção
            </h3>
            <p className="text-sm text-amber-700 mt-1">
              Estes clientes não agendam há mais de 30 dias. Envie uma mensagem para reativá-los!
            </p>
          </div>
          {renderClientList(
            clients
              .filter((c) => c.status_cliente === "em_risco" || c.status_cliente === "inativo")
              .sort((a, b) => (b.dias_desde_ultimo || 0) - (a.dias_desde_ultimo || 0))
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
                    <p className="text-xl font-bold">{selectedClient.total_agendamentos}</p>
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
                  {selectedClient.total_cancelamentos > 0 && (
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Cancelamentos</p>
                      <p className="text-xl font-bold text-destructive">{selectedClient.total_cancelamentos}</p>
                    </div>
                  )}
                </div>

                {/* Quick actions */}
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => {
                      navigate("/whatsapp");
                      setSelectedClient(null);
                    }}
                  >
                    <MessageCircle className="h-4 w-4" />
                    WhatsApp
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1"
                    onClick={() => {
                      navigate("/agendamentos");
                      setSelectedClient(null);
                    }}
                  >
                    <Calendar className="h-4 w-4" />
                    Agendar
                  </Button>
                </div>

                {/* Tags */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Tag className="h-4 w-4" /> Tags
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {PRESET_TAGS.map((tag) => (
                      <Badge
                        key={tag}
                        variant={editingTags.includes(tag) ? "default" : "outline"}
                        className="cursor-pointer text-xs"
                        onClick={() => toggleTag(tag)}
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </div>

                {/* Notes */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1">
                    <StickyNote className="h-4 w-4" /> Anotações
                  </p>
                  <Textarea
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="Adicione observações sobre este cliente..."
                    rows={3}
                    className="text-sm"
                  />
                  <Button
                    size="sm"
                    onClick={() => saveNote.mutate()}
                    disabled={saveNote.isPending}
                  >
                    {saveNote.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                    Salvar
                  </Button>
                </div>

                {/* Appointment history */}
                <div className="space-y-2">
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Clock className="h-4 w-4" /> Histórico de Agendamentos
                  </p>
                  <ScrollArea className="max-h-60">
                    <div className="space-y-2">
                      {clientHistory.map((ag: any) => (
                        <div key={ag.id} className="rounded border p-2 text-sm flex items-center justify-between">
                          <div>
                            <p className="font-medium">{servicoMap[ag.servico_id] || "Serviço"}</p>
                            <p className="text-xs text-muted-foreground">{formatDateTime(ag.data_hora)}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">{ag.valor_final ? formatCurrency(ag.valor_final) : "—"}</p>
                            <Badge variant="outline" className="text-[10px]">
                              {agStatusLabel[ag.status] || ag.status}
                            </Badge>
                          </div>
                        </div>
                      ))}
                      {clientHistory.length === 0 && (
                        <p className="text-xs text-muted-foreground text-center py-4">Nenhum agendamento</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );

  function renderClientList(list: ClientSummary[]) {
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
        {/* Desktop table header */}
        <div className="hidden md:grid grid-cols-[1fr_120px_100px_100px_100px_80px_80px] gap-2 px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          <span>Cliente</span>
          <span>Última visita</span>
          <span>Visitas</span>
          <span>Total gasto</span>
          <span>Ticket médio</span>
          <span>Nota</span>
          <span>Status</span>
        </div>

        {list.map((client) => (
          <button
            key={client.cliente_telefone}
            onClick={() => setSelectedClient(client)}
            className="w-full text-left rounded-lg border bg-card hover:bg-muted/50 transition-colors p-3"
          >
            {/* Mobile layout */}
            <div className="md:hidden space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium">{client.cliente_nome || "Sem nome"}</p>
                  <p className="text-xs text-muted-foreground">{client.cliente_telefone}</p>
                </div>
                {statusBadge(client.status_cliente)}
              </div>
              <div className="flex gap-4 text-xs text-muted-foreground">
                <span>{client.total_agendamentos} visitas</span>
                <span>{formatCurrency(client.total_gasto || 0)}</span>
                <span>{client.dias_desde_ultimo}d atrás</span>
              </div>
            </div>

            {/* Desktop layout */}
            <div className="hidden md:grid grid-cols-[1fr_120px_100px_100px_100px_80px_80px] gap-2 items-center">
              <div>
                <p className="font-medium text-sm">{client.cliente_nome || "Sem nome"}</p>
                <p className="text-xs text-muted-foreground">{client.cliente_telefone}</p>
              </div>
              <span className="text-sm">{client.dias_desde_ultimo}d atrás</span>
              <span className="text-sm">{client.total_agendamentos}</span>
              <span className="text-sm">{formatCurrency(client.total_gasto || 0)}</span>
              <span className="text-sm">{formatCurrency(client.ticket_medio || 0)}</span>
              <span className="text-sm">
                {client.nota_media > 0 ? (
                  <span className="flex items-center gap-0.5">
                    <Star className="h-3 w-3 text-amber-400 fill-amber-400" />
                    {client.nota_media}
                  </span>
                ) : "—"}
              </span>
              {statusBadge(client.status_cliente)}
            </div>
          </button>
        ))}
      </div>
    );
  }
}