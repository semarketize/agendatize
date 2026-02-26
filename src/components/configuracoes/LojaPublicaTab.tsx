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
import { Copy, ExternalLink, Upload, Loader2, Check } from "lucide-react";

export default function LojaPublicaTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [ativa, setAtiva] = useState(false);
  const [exists, setExists] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  const lojaUrl = user ? `${window.location.origin}/agendamento-publico?prestador=${user.id}` : "";

  useEffect(() => {
    if (!user) { setLoading(false); return; }
    supabase.from("loja_publica").select("ativa").eq("prestador_id", user.id).maybeSingle().then(({ data }) => {
      if (data) { setAtiva(data.ativa ?? false); setExists(true); }
      setLoading(false);
    });
  }, [user]);

  const toggleAtiva = async (value: boolean) => {
    if (!user) return;
    setAtiva(value);
    if (exists) {
      await supabase.from("loja_publica").update({ ativa: value }).eq("prestador_id", user.id);
    }
  };

  const publish = async () => {
    if (!user) return;
    setPublishing(true);
    try {
      await publishLojaPublica(user.id);
      setExists(true);
      setAtiva(true);
      toast({ title: "Loja publicada com sucesso!" });
    } catch {
      toast({ title: "Erro ao publicar loja", variant: "destructive" });
    }
    setPublishing(false);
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
          <Switch checked={ativa} onCheckedChange={toggleAtiva} disabled={!exists} />
          <Label>Loja {ativa ? "Ativa" : "Inativa"}</Label>
          {!exists && <span className="text-xs text-muted-foreground">(publique primeiro)</span>}
        </div>

        <Button onClick={publish} disabled={publishing} className="w-full md:w-auto">
          {publishing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
          {exists ? "Atualizar Loja" : "Publicar Loja"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Ao publicar, os dados de perfil, serviços, profissionais e horários serão agregados e disponibilizados publicamente.
        </p>
      </CardContent>
    </Card>
  );
}
