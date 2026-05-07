import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Trash2, MessageSquare, TestTube, Search, Wifi, WifiOff, Save, RotateCcw, Settings2, BarChart3, FileText } from "lucide-react";
import { toast } from "sonner";

const DEFAULT_TEMPLATES: Record<string, string> = {
  confirmacao: "Olá {cliente_nome}! Seu agendamento em *{nome_negocio}* foi confirmado. 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
  lembrete_1d: "Lembrete: seu agendamento em *{nome_negocio}* é amanhã! 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
  lembrete_1h: "Falta apenas 1 hora para seu agendamento em *{nome_negocio}*! ⏰ {hora}.{endereco_line}",
  lembrete_15m: "Seu agendamento em *{nome_negocio}* começa em 15 minutos! ⏰ {hora}.{endereco_line}",
};

const TEMPLATE_KEYS = [
  { key: "confirmacao", label: "Confirmação de Agendamento" },
  { key: "lembrete_1d", label: "Lembrete — 1 dia antes" },
  { key: "lembrete_1h", label: "Lembrete — 1 hora antes" },
  { key: "lembrete_15m", label: "Lembrete — 15 minutos" },
];

export default function AdminWhatsApp() {
  const queryClient = useQueryClient();
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [search, setSearch] = useState("");
  const [instanceId, setInstanceId] = useState("");
  const [instanceToken, setInstanceToken] = useState("");
  const [instanceName, setInstanceName] = useState("");
  const [templates, setTemplates] = useState<Record<string, string>>(DEFAULT_TEMPLATES);
  const [templatesDirty, setTemplatesDirty] = useState(false);

  const { data: instances, isLoading } = useQuery({
    queryKey: ["admin-zapi-instances"],
    queryFn: async () => {
      const { data, error } = await supabase.from("zapi_instances").select("*");
      if (error) throw error;
      return data;
    },
  });

  const { data: users } = useQuery({
    queryKey: ["admin-users-for-zapi"],
    queryFn: async () => {
      const { data, error } = await supabase.from("profiles").select("id, full_name, nome_negocio, email").order("nome_negocio");
      if (error) throw error;
      return data;
    },
  });

  const { data: logStats } = useQuery({
    queryKey: ["admin-zapi-log-stats"],
    queryFn: async () => {
      const { data, error } = await supabase.from("zapi_message_log").select("user_id, status").limit(1000);
      if (error) throw error;
      const stats: Record<string, { sent: number; failed: number }> = {};
      (data || []).forEach((l) => {
        if (!stats[l.user_id]) stats[l.user_id] = { sent: 0, failed: 0 };
        if (l.status === "sent") stats[l.user_id].sent++;
        else stats[l.user_id].failed++;
      });
      return stats;
    },
  });

  const getInstanceForUser = (userId: string) => instances?.find((i) => i.user_id === userId);

  const filteredUsers = useMemo(() => {
    if (!users) return [];
    if (!search.trim()) return users;
    const q = search.toLowerCase();
    return users.filter((u) =>
      (u.nome_negocio || "").toLowerCase().includes(q) ||
      (u.full_name || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q)
    );
  }, [users, search]);

  const openUserModal = (user: any) => {
    const inst = getInstanceForUser(user.id);
    setSelectedUser(user);
    setInstanceId("");
    setInstanceToken("");
    setInstanceName("");
    if (inst?.message_templates && typeof inst.message_templates === "object") {
      setTemplates({ ...DEFAULT_TEMPLATES, ...(inst.message_templates as Record<string, string>) });
    } else {
      setTemplates(DEFAULT_TEMPLATES);
    }
    setTemplatesDirty(false);
  };

  const createMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.from("zapi_instances").insert({ user_id: userId, instance_id: instanceId.trim(), instance_token: instanceToken.trim(), instance_name: instanceName.trim() || null });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Instância vinculada com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
      setInstanceId(""); setInstanceToken(""); setInstanceName("");
    },
    onError: (err: any) => toast.error(`Erro: ${err.message}`),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("zapi_instances").delete().eq("id", id as string);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Instância removida");
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
    },
  });

  const saveTemplatesMutation = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.from("zapi_instances").update({ message_templates: templates as any }).eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Templates salvos!");
      setTemplatesDirty(false);
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
    },
    onError: (err: any) => toast.error(`Erro: ${err.message}`),
  });

  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<{ connected: boolean } | null>(null);

  const testConnection = async (userId: string, silent = false) => {
    setTestingConnection(true);
    try {
      const { data, error } = await supabase.functions.invoke("zapi-proxy", { body: { action: "get-status", user_id: userId } });
      if (error) throw error;
      setConnectionStatus({ connected: !!data?.connected });
      if (!silent) {
        data?.connected ? toast.success("Conexão ativa!") : toast.warning("Não conectada. Usuário precisa escanear o QR Code.");
      }
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
    } catch (err: any) {
      if (!silent) toast.error(`Erro ao testar: ${err.message}`);
    } finally {
      setTestingConnection(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h1 className="text-3xl font-bold text-foreground">WhatsApp (Z-API)</h1>
      </div>

      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar por nome, negócio ou email..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading || !users ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredUsers.map((user) => {
            const inst = getInstanceForUser(user.id);
            const stats = logStats?.[user.id];
            const statusLabel = inst ? (inst.connected ? "Conectado" : "Desconectado") : "Sem instância";
            const statusVariant = inst ? (inst.connected ? "default" : "secondary") : "outline";
            return (
              <Card key={user.id} className="cursor-pointer hover:bg-muted/30 transition-colors" onClick={() => openUserModal(user)}>
                <CardContent className="py-4 flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3">
                    {inst ? (
                      inst.connected ? <div className="h-3 w-3 rounded-full bg-green-500" /> : <div className="h-3 w-3 rounded-full bg-red-400" />
                    ) : (
                      <div className="h-3 w-3 rounded-full bg-muted-foreground/30" />
                    )}
                    <div>
                      <p className="font-semibold">{user.nome_negocio || user.full_name || "Sem nome"}</p>
                      <p className="text-xs text-muted-foreground">{user.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusVariant as any}>{statusLabel}</Badge>
                    {stats && (
                      <span className="text-xs text-muted-foreground">
                        {stats.sent} env.{stats.failed > 0 ? ` · ${stats.failed} falhas` : ""}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          {filteredUsers.length === 0 && (
            <Card><CardContent className="py-12 text-center text-muted-foreground">Nenhum usuário encontrado.</CardContent></Card>
          )}
        </div>
      )}

      {/* User modal */}
      <Dialog open={!!selectedUser} onOpenChange={(open) => { if (!open) { setSelectedUser(null); setConnectionStatus(null); } }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selectedUser?.nome_negocio || selectedUser?.full_name || "Usuário"}</DialogTitle>
            <DialogDescription>{selectedUser?.email}</DialogDescription>
          </DialogHeader>

          {selectedUser && (() => {
            const inst = getInstanceForUser(selectedUser.id);
            const stats = logStats?.[selectedUser.id];
            return (
              <Tabs defaultValue="instancia" className="mt-2">
                <TabsList className="w-full">
                  <TabsTrigger value="instancia" className="flex-1 gap-1"><Settings2 className="h-4 w-4" /> Instância</TabsTrigger>
                  <TabsTrigger value="templates" className="flex-1 gap-1" disabled={!inst}><FileText className="h-4 w-4" /> Templates</TabsTrigger>
                  <TabsTrigger value="stats" className="flex-1 gap-1"><BarChart3 className="h-4 w-4" /> Estatísticas</TabsTrigger>
                </TabsList>

                {/* Tab: Instância */}
                <TabsContent value="instancia" className="space-y-4 mt-4">
                  {inst ? (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <Label className="text-muted-foreground text-xs">Instance ID</Label>
                          <p className="font-mono text-sm truncate">{inst.instance_id}</p>
                        </div>
                        <div>
                          <Label className="text-muted-foreground text-xs">Token</Label>
                          <p className="font-mono text-sm">{"•".repeat(12)}{inst.instance_token?.slice(-4)}</p>
                        </div>
                        <div>
                          <Label className="text-muted-foreground text-xs">Nome</Label>
                          <p className="text-sm">{inst.instance_name || "—"}</p>
                        </div>
                        <div>
                          <Label className="text-muted-foreground text-xs">Telefone conectado</Label>
                          <p className="text-sm">{inst.phone_connected || "—"}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 pt-2">
                        <Badge variant={connectionStatus?.connected ?? inst.connected ? "default" : "secondary"}>
                          {connectionStatus?.connected ?? inst.connected ? <><Wifi className="h-3 w-3 mr-1" /> Conectado</> : <><WifiOff className="h-3 w-3 mr-1" /> Desconectado</>}
                        </Badge>
                        <Button variant="outline" size="sm" onClick={() => testConnection(selectedUser.id)} disabled={testingConnection}>
                          {testingConnection ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <TestTube className="h-4 w-4 mr-1" />}
                          Testar Conexão
                        </Button>
                        <Button variant="destructive" size="sm" onClick={() => { if (confirm("Remover instância deste usuário?")) deleteMutation.mutate(inst.id); }}>
                          <Trash2 className="h-4 w-4 mr-1" /> Remover
                        </Button>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-sm text-muted-foreground">Este usuário ainda não possui uma instância Z-API vinculada.</p>
                      <div>
                        <Label>Instance ID (Z-API)</Label>
                        <Input value={instanceId} onChange={(e) => setInstanceId(e.target.value)} placeholder="Ex: 3C2A1B4D5E6F..." />
                      </div>
                      <div>
                        <Label>Token da Instância</Label>
                        <Input value={instanceToken} onChange={(e) => setInstanceToken(e.target.value)} placeholder="Token fornecido pela Z-API" />
                      </div>
                      <div>
                        <Label>Nome (opcional)</Label>
                        <Input value={instanceName} onChange={(e) => setInstanceName(e.target.value)} placeholder="Ex: WhatsApp da Barbearia X" />
                      </div>
                      <Button onClick={() => createMutation.mutate(selectedUser.id)} disabled={!instanceId || !instanceToken || createMutation.isPending}>
                        {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                        Vincular Instância
                      </Button>
                    </div>
                  )}
                </TabsContent>

                {/* Tab: Templates */}
                <TabsContent value="templates" className="space-y-4 mt-4">
                  {TEMPLATE_KEYS.map((t) => (
                    <div key={t.key}>
                      <Label className="text-sm font-medium">{t.label}</Label>
                      <Textarea
                        rows={3}
                        value={templates[t.key] || ""}
                        onChange={(e) => { setTemplates((prev) => ({ ...prev, [t.key]: e.target.value })); setTemplatesDirty(true); }}
                        className="mt-1 font-mono text-xs"
                      />
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">
                    Variáveis: {"{cliente_nome}"}, {"{nome_negocio}"}, {"{data}"}, {"{hora}"}, {"{servico}"}, {"{endereco_line}"}
                  </p>
                  <div className="flex gap-2">
                    <Button onClick={() => saveTemplatesMutation.mutate(selectedUser.id)} disabled={!templatesDirty || saveTemplatesMutation.isPending}>
                      {saveTemplatesMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Save className="h-4 w-4 mr-1" />}
                      Salvar Templates
                    </Button>
                    <Button variant="outline" onClick={() => { setTemplates(DEFAULT_TEMPLATES); setTemplatesDirty(true); }}>
                      <RotateCcw className="h-4 w-4 mr-1" /> Restaurar Padrão
                    </Button>
                  </div>
                </TabsContent>

                {/* Tab: Estatísticas */}
                <TabsContent value="stats" className="mt-4">
                  {stats ? (
                    <div className="grid grid-cols-2 gap-4">
                      <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold">{stats.sent}</p><p className="text-xs text-muted-foreground">Mensagens enviadas</p></CardContent></Card>
                      <Card><CardContent className="py-4 text-center"><p className="text-2xl font-bold text-destructive">{stats.failed}</p><p className="text-xs text-muted-foreground">Falhas</p></CardContent></Card>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-6">Nenhuma mensagem registrada para este usuário.</p>
                  )}
                </TabsContent>
              </Tabs>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}