import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Loader2, WifiOff, RefreshCw, QrCode, MessageSquare, Phone, Save, FileText, RotateCcw } from "lucide-react";
import { toast } from "sonner";

const DEFAULT_TEMPLATES: Record<string, string> = {
  confirmacao: "Olá {cliente_nome}! Seu agendamento em *{nome_negocio}* foi confirmado. 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
  lembrete_1d: "Lembrete: seu agendamento em *{nome_negocio}* é amanhã! 📅 {data} às {hora}.\nServiço: {servico}.{endereco_line}",
  lembrete_1h: "Falta apenas 1 hora para seu agendamento em *{nome_negocio}*! ⏰ {hora}.{endereco_line}",
  lembrete_15m: "Seu agendamento em *{nome_negocio}* começa em 15 minutos! ⏰ {hora}.{endereco_line}",
};

const TEMPLATE_KEYS = [
  { key: "confirmacao", label: "Confirmação de Agendamento", desc: "Enviada logo após o cliente confirmar" },
  { key: "lembrete_1d", label: "Lembrete — 1 dia antes", desc: "Enviada ~24h antes do horário" },
  { key: "lembrete_1h", label: "Lembrete — 1 hora antes", desc: "Enviada ~1h antes do horário" },
  { key: "lembrete_15m", label: "Lembrete — 15 minutos antes", desc: "Enviada ~15min antes do horário" },
];

const VARIABLES_HELP = [
  { var: "{cliente_nome}", desc: "Nome do cliente" },
  { var: "{nome_negocio}", desc: "Nome do seu negócio" },
  { var: "{data}", desc: "Data do agendamento (ex: 07/05/2026)" },
  { var: "{hora}", desc: "Horário (ex: 14:30)" },
  { var: "{servico}", desc: "Nome do serviço" },
  { var: "{endereco_line}", desc: "Endereço (exibido se cadastrado)" },
];

export default function WhatsAppTab() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [loadingQr, setLoadingQr] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [status, setStatus] = useState<{ connected: boolean; smartphoneConnected?: boolean } | null>(null);
  const [templates, setTemplates] = useState<Record<string, string>>(DEFAULT_TEMPLATES);
  const [templatesDirty, setTemplatesDirty] = useState(false);

  // Fetch instance info
  const { data: instance, isLoading: loadingInstance, refetch: refetchInstance } = useQuery({
    queryKey: ["zapi-instance", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("zapi_instances")
        .select("*")
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  // Fetch message logs
  const { data: logs } = useQuery({
    queryKey: ["zapi-logs", user?.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("zapi_message_log")
        .select("*")
        .eq("user_id", user!.id)
        .order("sent_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      return data;
    },
    enabled: !!user?.id,
  });

  const checkStatus = async () => {
    setCheckingStatus(true);
    try {
      const { data, error } = await supabase.functions.invoke("zapi-proxy", {
        body: { action: "get-status" },
      });
      if (error) throw error;
      setStatus(data);
      refetchInstance();
      if (data?.connected) {
        setQrCode(null);
        toast.success("WhatsApp conectado!");
      }
    } catch (err: any) {
      toast.error("Erro ao verificar status");
    } finally {
      setCheckingStatus(false);
    }
  };

  const fetchQrCode = async () => {
    setLoadingQr(true);
    try {
      const { data, error } = await supabase.functions.invoke("zapi-proxy", {
        body: { action: "get-qrcode" },
      });
      if (error) throw error;
      if (data?.value) {
        setQrCode(data.value);
      } else {
        toast.error("QR Code não disponível. Verifique se a instância está pronta.");
      }
    } catch (err: any) {
      toast.error("Erro ao buscar QR Code");
    } finally {
      setLoadingQr(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await supabase.functions.invoke("zapi-proxy", {
        body: { action: "disconnect" },
      });
      setStatus(null);
      setQrCode(null);
      refetchInstance();
      toast.success("WhatsApp desconectado");
    } catch {
      toast.error("Erro ao desconectar");
    }
  };

  // Auto-poll status when QR code is shown
  useEffect(() => {
    if (!qrCode || !instance) return;
    const interval = setInterval(checkStatus, 8000);
    return () => clearInterval(interval);
  }, [qrCode, instance]);

  // Initial status check
  useEffect(() => {
    if (instance) {
      checkStatus();
    }
  }, [instance?.id]);

  if (loadingInstance) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const isConnected = instance?.connected || status?.connected;

  // Sync templates from instance
  useEffect(() => {
    if (instance?.message_templates) {
      const t = instance.message_templates as Record<string, string>;
      setTemplates({ ...DEFAULT_TEMPLATES, ...t });
      setTemplatesDirty(false);
    }
  }, [instance?.id]);

  const saveTemplatesMutation = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("zapi_instances")
        .update({ message_templates: templates as any })
        .eq("user_id", user!.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Templates salvos com sucesso!");
      setTemplatesDirty(false);
      queryClient.invalidateQueries({ queryKey: ["zapi-instance", user?.id] });
    },
    onError: () => toast.error("Erro ao salvar templates"),
  });

  const tipoLabel: Record<string, string> = {
    confirmacao: "Confirmação",
    lembrete_1d: "Lembrete 1 dia",
    lembrete_1h: "Lembrete 1 hora",
    lembrete_15m: "Lembrete 15 min",
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            WhatsApp Automático
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {!instance ? (
            <div className="text-center py-8 space-y-3">
              <WifiOff className="h-12 w-12 mx-auto text-muted-foreground" />
              <h3 className="text-lg font-semibold">Aguardando Configuração</h3>
              <p className="text-muted-foreground text-sm max-w-md mx-auto">
                Sua instância WhatsApp ainda não foi configurada. Entre em contato com nossa equipe via WhatsApp para ativar o envio automático de mensagens.
              </p>
            </div>
          ) : isConnected ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-green-50 border border-green-200">
                <div className="flex items-center gap-3">
                  <div className="h-3 w-3 rounded-full bg-green-500 animate-online-pulse" />
                  <div>
                    <p className="font-medium text-green-800">WhatsApp Conectado</p>
                    <p className="text-sm text-green-600">
                      {instance.instance_name || "Instância ativa"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={checkStatus}
                    disabled={checkingStatus}
                  >
                    {checkingStatus ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  </Button>
                  <Button variant="destructive" size="sm" onClick={handleDisconnect}>
                    Desconectar
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border p-4 space-y-2">
                <h4 className="font-medium text-sm">Mensagens automáticas ativas:</h4>
                <ul className="text-sm text-muted-foreground space-y-1">
                  <li>✅ Confirmação de agendamento</li>
                  <li>✅ Lembrete 1 dia antes</li>
                  <li>✅ Lembrete 1 hora antes</li>
                  <li>✅ Lembrete 15 minutos antes</li>
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-lg bg-amber-50 border border-amber-200">
                <div className="flex items-center gap-3">
                  <WifiOff className="h-5 w-5 text-amber-600" />
                  <div>
                    <p className="font-medium text-amber-800">WhatsApp Desconectado</p>
                    <p className="text-sm text-amber-600">Escaneie o QR Code para conectar</p>
                  </div>
                </div>
              </div>

              {qrCode ? (
                <div className="flex flex-col items-center gap-4 py-4">
                  <p className="text-sm text-muted-foreground">Abra o WhatsApp no celular → Dispositivos conectados → Conectar dispositivo</p>
                  <img
                    src={`data:image/png;base64,${qrCode}`}
                    alt="QR Code WhatsApp"
                    className="w-64 h-64 border rounded-lg"
                  />
                  <Button variant="outline" size="sm" onClick={fetchQrCode}>
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Atualizar QR Code
                  </Button>
                </div>
              ) : (
                <div className="flex justify-center py-4">
                  <Button onClick={fetchQrCode} disabled={loadingQr}>
                    {loadingQr ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <QrCode className="h-4 w-4 mr-2" />
                    )}
                    Exibir QR Code
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Template editor */}
      {instance && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <FileText className="h-4 w-4" />
              Templates de Mensagens
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
              <p className="text-sm font-medium text-blue-800 mb-1">Variáveis disponíveis:</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1">
                {VARIABLES_HELP.map((v) => (
                  <span key={v.var} className="text-xs text-blue-700">
                    <code className="bg-blue-100 px-1 rounded">{v.var}</code> — {v.desc}
                  </span>
                ))}
              </div>
            </div>

            {TEMPLATE_KEYS.map((t) => (
              <div key={t.key} className="space-y-1.5">
                <Label className="font-medium">{t.label}</Label>
                <p className="text-xs text-muted-foreground">{t.desc}</p>
                <Textarea
                  rows={3}
                  value={templates[t.key] || ""}
                  onChange={(e) => {
                    setTemplates((prev) => ({ ...prev, [t.key]: e.target.value }));
                    setTemplatesDirty(true);
                  }}
                  className="font-mono text-sm"
                />
              </div>
            ))}

            <div className="flex items-center gap-3 pt-2">
              <Button
                onClick={() => saveTemplatesMutation.mutate()}
                disabled={!templatesDirty || saveTemplatesMutation.isPending}
              >
                {saveTemplatesMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Salvar Templates
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setTemplates(DEFAULT_TEMPLATES);
                  setTemplatesDirty(true);
                }}
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Restaurar Padrão
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Message log */}
      {instance && logs && logs.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Phone className="h-4 w-4" />
              Últimas Mensagens Enviadas
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {logs.map((log: any) => (
                <div key={log.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-muted/50 text-sm">
                  <div className="flex items-center gap-2">
                    <Badge variant={log.status === "sent" ? "default" : "destructive"} className="text-[10px]">
                      {log.status === "sent" ? "Enviado" : "Falhou"}
                    </Badge>
                    <span className="text-muted-foreground">{tipoLabel[log.tipo] || log.tipo}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {new Date(log.sent_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}