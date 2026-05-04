import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Copy, Key, Trash2, Plus, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface ApiKey {
  id: string;
  name: string;
  key_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export default function IntegracoesTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewKey, setShowNewKey] = useState(false);
  const [newKeyValue, setNewKeyValue] = useState("");
  const [generating, setGenerating] = useState(false);

  const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID || "yxwcrxluwffumglbmats";
  const endpointUrl = `https://${projectRef}.supabase.co/functions/v1/app-context`;

  const loadKeys = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("external_api_keys")
      .select("id, name, key_prefix, scopes, last_used_at, revoked_at, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setKeys((data as ApiKey[]) ?? []);
    setLoading(false);
  }, [user]);

  useEffect(() => { loadKeys(); }, [loadKeys]);

  async function generateKey() {
    if (!user) return;
    setGenerating(true);
    try {
      const arr = new Uint8Array(32);
      crypto.getRandomValues(arr);
      const hex = [...arr].map((b) => b.toString(16).padStart(2, "0")).join("");
      const rawKey = `mktz_${hex}`;
      const prefix = rawKey.slice(0, 12);

      // SHA-256 hash
      const hashBuf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawKey));
      const keyHash = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");

      const { error } = await supabase.from("external_api_keys").insert({
        user_id: user.id,
        name: "Marketize",
        key_hash: keyHash,
        key_prefix: prefix,
        scopes: ["read:summary"],
      });

      if (error) throw error;

      setNewKeyValue(rawKey);
      setShowNewKey(true);
      loadKeys();
    } catch (err: any) {
      toast({ title: "Erro ao gerar chave", description: err.message, variant: "destructive" });
    } finally {
      setGenerating(false);
    }
  }

  async function revokeKey(id: string) {
    const { error } = await supabase
      .from("external_api_keys")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id);
    if (error) {
      toast({ title: "Erro ao revogar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Chave revogada" });
      loadKeys();
    }
  }

  function copyToClipboard(text: string) {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  }

  const activeKeys = keys.filter((k) => !k.revoked_at);
  const revokedKeys = keys.filter((k) => k.revoked_at);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Integração Marketize
          </CardTitle>
          <CardDescription>
            Conecte sua conta ao Marketize para sincronizar dados de agendamentos, clientes e serviços.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Instructions */}
          <div className="rounded-lg border border-border bg-muted/50 p-4 space-y-3 text-sm">
            <p className="font-medium">Como conectar:</p>
            <ol className="list-decimal list-inside space-y-1 text-muted-foreground">
              <li>Clique em <strong>"Gerar API Key"</strong> abaixo</li>
              <li>Copie a chave gerada (ela só será exibida uma vez)</li>
              <li>No Marketize, vá em <strong>Configurações → Meus Apps → Agendatize → Conectar</strong></li>
              <li>Cole a URL do endpoint e a chave API</li>
            </ol>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-muted-foreground font-mono break-all">{endpointUrl}</span>
              <Button size="icon" variant="ghost" className="h-6 w-6 shrink-0" onClick={() => copyToClipboard(endpointUrl)}>
                <Copy className="h-3 w-3" />
              </Button>
            </div>
          </div>

          {/* Generate button */}
          <Button onClick={generateKey} disabled={generating}>
            <Plus className="h-4 w-4 mr-1" />
            {generating ? "Gerando..." : "Gerar API Key"}
          </Button>

          {/* Active keys */}
          {activeKeys.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Chaves ativas</p>
              {activeKeys.map((k) => (
                <div key={k.id} className="flex items-center justify-between rounded-lg border border-border p-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm">{k.key_prefix}...</span>
                      <Badge variant="outline" className="text-xs">{k.name}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Criada em {new Date(k.created_at).toLocaleDateString("pt-BR")}
                      {k.last_used_at && ` · Último uso: ${new Date(k.last_used_at).toLocaleDateString("pt-BR")}`}
                    </p>
                  </div>
                  <Button size="sm" variant="destructive" onClick={() => revokeKey(k.id)}>
                    <Trash2 className="h-3 w-3 mr-1" /> Revogar
                  </Button>
                </div>
              ))}
            </div>
          )}

          {/* Revoked keys */}
          {revokedKeys.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Chaves revogadas</p>
              {revokedKeys.map((k) => (
                <div key={k.id} className="flex items-center justify-between rounded-lg border border-border/50 p-3 opacity-50">
                  <div className="space-y-1">
                    <span className="font-mono text-sm line-through">{k.key_prefix}...</span>
                    <p className="text-xs text-muted-foreground">
                      Revogada em {new Date(k.revoked_at!).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          {loading && <p className="text-sm text-muted-foreground">Carregando...</p>}
        </CardContent>
      </Card>

      {/* New Key Modal */}
      <Dialog open={showNewKey} onOpenChange={setShowNewKey}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sua API Key foi gerada!</DialogTitle>
            <DialogDescription>
              Copie agora — ela <strong>não será exibida novamente</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input readOnly value={newKeyValue} className="font-mono text-xs" />
              <Button variant="outline" onClick={() => copyToClipboard(newKeyValue)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Cole esta chave no Marketize em <strong>Configurações → Meus Apps → Agendatize</strong>.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}