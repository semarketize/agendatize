import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, Wifi, WifiOff, MessageSquare, RefreshCw, TestTube } from "lucide-react";
import { toast } from "sonner";

export default function AdminWhatsApp() {
  const queryClient = useQueryClient();
  const [showModal, setShowModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState("");
  const [instanceId, setInstanceId] = useState("");
  const [instanceToken, setInstanceToken] = useState("");
  const [instanceName, setInstanceName] = useState("");

  // Fetch all instances with user info
  const { data: instances, isLoading } = useQuery({
    queryKey: ["admin-zapi-instances"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("zapi_instances")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

  // Fetch all users (profiles)
  const { data: users } = useQuery({
    queryKey: ["admin-users-for-zapi"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, nome_negocio, email")
        .order("nome_negocio");
      if (error) throw error;
      return data;
    },
  });

  // Users that don't have an instance yet
  const usersWithoutInstance = users?.filter(
    (u) => !instances?.some((i) => i.user_id === u.id)
  );

  const createMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("zapi_instances").insert({
        user_id: selectedUser,
        instance_id: instanceId.trim(),
        instance_token: instanceToken.trim(),
        instance_name: instanceName.trim() || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Instância vinculada com sucesso!");
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
      setShowModal(false);
      setSelectedUser("");
      setInstanceId("");
      setInstanceToken("");
      setInstanceName("");
    },
    onError: (err: any) => {
      toast.error(`Erro: ${err.message}`);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("zapi_instances").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Instância removida");
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
    },
  });

  const testConnection = async (userId: string) => {
    try {
      const { data, error } = await supabase.functions.invoke("zapi-proxy", {
        body: { action: "get-status", user_id: userId },
      });
      if (error) throw error;
      if (data?.connected) {
        toast.success("Conexão ativa!");
      } else {
        toast.warning("Instância não conectada. O usuário precisa escanear o QR Code.");
      }
      queryClient.invalidateQueries({ queryKey: ["admin-zapi-instances"] });
    } catch (err: any) {
      toast.error(`Erro ao testar: ${err.message}`);
    }
  };

  const getUserName = (userId: string) => {
    const u = users?.find((u) => u.id === userId);
    return u?.nome_negocio || u?.full_name || u?.email || userId.slice(0, 8);
  };

  // Fetch message log stats
  const { data: logStats } = useQuery({
    queryKey: ["admin-zapi-log-stats"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("zapi_message_log")
        .select("user_id, status")
        .order("sent_at", { ascending: false })
        .limit(500);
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-foreground">WhatsApp (Z-API)</h1>
        <Button onClick={() => setShowModal(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Vincular Instância
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : !instances || instances.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p>Nenhuma instância Z-API vinculada ainda.</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {instances.map((inst: any) => {
            const stats = logStats?.[inst.user_id];
            return (
              <Card key={inst.id}>
                <CardContent className="py-4">
                  <div className="flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-3">
                      {inst.connected ? (
                        <div className="h-3 w-3 rounded-full bg-green-500 animate-online-pulse" />
                      ) : (
                        <div className="h-3 w-3 rounded-full bg-red-400" />
                      )}
                      <div>
                        <p className="font-semibold">{getUserName(inst.user_id)}</p>
                        <p className="text-xs text-muted-foreground">
                          {inst.instance_name || `ID: ${inst.instance_id.slice(0, 12)}...`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={inst.connected ? "default" : "secondary"}>
                        {inst.connected ? "Conectado" : "Desconectado"}
                      </Badge>
                      {stats && (
                        <span className="text-xs text-muted-foreground">
                          {stats.sent} enviadas{stats.failed > 0 ? ` · ${stats.failed} falhas` : ""}
                        </span>
                      )}
                      <Button variant="outline" size="sm" onClick={() => testConnection(inst.user_id)}>
                        <TestTube className="h-4 w-4 mr-1" />
                        Testar
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => {
                          if (confirm("Remover esta instância?")) deleteMutation.mutate(inst.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Modal to add instance */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Vincular Instância Z-API</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Usuário</Label>
              <Select value={selectedUser} onValueChange={setSelectedUser}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione o usuário" />
                </SelectTrigger>
                <SelectContent>
                  {usersWithoutInstance?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nome_negocio || u.full_name || u.email}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Instance ID (Z-API)</Label>
              <Input
                value={instanceId}
                onChange={(e) => setInstanceId(e.target.value)}
                placeholder="Ex: 3C2A1B4D5E6F..."
              />
            </div>
            <div>
              <Label>Token da Instância (Z-API)</Label>
              <Input
                value={instanceToken}
                onChange={(e) => setInstanceToken(e.target.value)}
                placeholder="Token fornecido pela Z-API"
              />
            </div>
            <div>
              <Label>Nome (opcional)</Label>
              <Input
                value={instanceName}
                onChange={(e) => setInstanceName(e.target.value)}
                placeholder="Ex: WhatsApp da Barbearia X"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)}>Cancelar</Button>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!selectedUser || !instanceId || !instanceToken || createMutation.isPending}
            >
              {createMutation.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              Vincular
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}