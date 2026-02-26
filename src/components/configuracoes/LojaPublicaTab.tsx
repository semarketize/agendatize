import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { publishLojaPublica } from "@/utils/lojaPublicaUtils";
import { Copy, ExternalLink, Loader2, Check, Info } from "lucide-react";

export default function LojaPublicaTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [ativa, setAtiva] = useState(false);
  const [exists, setExists] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  const lojaUrl = user ? `${window.location.origin}/agendamento-publico?prestador=${user.id}` : "";

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const init = async () => {
      const { data } = await supabase
        .from("loja_publica")
        .select("ativa")
        .eq("prestador_id", user.id)
        .maybeSingle();

      if (data) {
        setAtiva(data.ativa ?? false);
        setExists(true);
      } else {
        // Auto-create on first visit
        try {
          await publishLojaPublica(user.id);
          setExists(true);
          setAtiva(true);
        } catch {
          // silent fail
        }
      }
      setLoading(false);
    };

    init();
  }, [user]);

  const toggleAtiva = async (value: boolean) => {
    if (!user) return;
    setAtiva(value);
    if (exists) {
      await supabase.from("loja_publica").update({ ativa: value }).eq("prestador_id", user.id);
    }
  };

  const copyLink = () => {
    navigator.clipboard.writeText(lojaUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast({ title: "Link copiado!" });
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader><CardTitle>Loja Pública</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        <div className="space-y-2">
          <Label>Link da Loja</Label>
          <div className="flex gap-2">
            <Input value={lojaUrl} readOnly className="font-mono text-xs" />
            <Button variant="outline" size="icon" onClick={copyLink}>
              {copied ? <Check className="h-4 w-4 text-primary" /> : <Copy className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="icon" onClick={() => window.open(lojaUrl, "_blank")}>
              <ExternalLink className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Switch checked={ativa} onCheckedChange={toggleAtiva} />
          <Label>Loja {ativa ? "Ativa" : "Inativa"}</Label>
        </div>

        <div className="flex items-start gap-2 rounded-lg border border-border bg-muted/50 p-3">
          <Info className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
          <p className="text-sm text-muted-foreground">
            A loja é atualizada automaticamente quando você altera serviços, profissionais ou horários.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
