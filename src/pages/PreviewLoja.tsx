import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { publishLojaPublica, getSlugForPrestador } from "@/utils/lojaPublicaUtils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Monitor, Smartphone, ExternalLink, Copy, Check, RefreshCw, Eye } from "lucide-react";
import { toast } from "sonner";

export default function PreviewLoja() {
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<"desktop" | "mobile">("desktop");
  const [linkCopied, setLinkCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [iframeKey, setIframeKey] = useState(0);
  const [lojaSlug, setLojaSlug] = useState<string | null>(null);

  useEffect(() => {
    if (user?.id) getSlugForPrestador(user.id).then(setLojaSlug);
  }, [user?.id]);

  const publicUrl = lojaSlug ? `/agendamento/${lojaSlug}` : `/agendamento-publico?prestador=${user?.id}`;
  const fullPublicUrl = `${window.location.origin}${publicUrl}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(fullPublicUrl);
    setLinkCopied(true);
    toast.success("Link copiado!");
    setTimeout(() => setLinkCopied(false), 2000);
  };

  const handleSync = async () => {
    if (!user?.id) return;
    setSyncing(true);
    try {
      const newSlug = await publishLojaPublica(user.id);
      if (newSlug) setLojaSlug(newSlug);
      setIframeKey((k) => k + 1);
      toast.success("Loja atualizada!");
    } catch {
      toast.error("Erro ao atualizar loja");
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
        <div className="flex items-center gap-2">
          <Eye className="h-5 w-5 text-primary" />
          <h1 className="text-lg font-semibold text-foreground">Preview da Loja</h1>
          <Badge variant="secondary">Preview</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Viewport toggle */}
          <div className="flex rounded-md border border-border">
            <Button
              variant={viewMode === "desktop" ? "default" : "ghost"}
              size="sm"
              className="rounded-r-none"
              onClick={() => setViewMode("desktop")}
            >
              <Monitor className="h-4 w-4" />
            </Button>
            <Button
              variant={viewMode === "mobile" ? "default" : "ghost"}
              size="sm"
              className="rounded-l-none"
              onClick={() => setViewMode("mobile")}
            >
              <Smartphone className="h-4 w-4" />
            </Button>
          </div>

          <Button variant="outline" size="sm" onClick={handleSync} disabled={syncing}>
            <RefreshCw className={`h-4 w-4 ${syncing ? "animate-spin" : ""}`} />
            Atualizar
          </Button>

          <Button variant="outline" size="sm" onClick={handleCopyLink}>
            {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {linkCopied ? "Copiado!" : "Copiar Link"}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open(publicUrl, "_blank")}
          >
            <ExternalLink className="h-4 w-4" />
            Abrir
          </Button>
        </div>
      </div>

      {/* Preview iframe */}
      <div className="flex justify-center rounded-lg border border-border bg-muted/30 p-4">
        <div
          className="overflow-hidden rounded-lg border border-border bg-background shadow-lg transition-all duration-300"
          style={{ width: viewMode === "mobile" ? 375 : "100%", height: "calc(100vh - 220px)" }}
        >
          <iframe
            key={iframeKey}
            src={publicUrl}
            className="h-full w-full border-0"
            title="Preview da Loja"
          />
        </div>
      </div>
    </div>
  );
}
