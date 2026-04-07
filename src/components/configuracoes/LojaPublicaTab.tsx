import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { publishLojaPublica, generateSlug } from "@/utils/lojaPublicaUtils";
import { Copy, ExternalLink, Loader2, Check, Info, Pencil } from "lucide-react";

export default function LojaPublicaTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [ativa, setAtiva] = useState(false);
  const [exists, setExists] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [slug, setSlug] = useState("");
  const [editingSlug, setEditingSlug] = useState(false);
  const [slugInput, setSlugInput] = useState("");
  const [slugSaving, setSlugSaving] = useState(false);

  const lojaUrl = slug
    ? `${window.location.origin}/agendamento/${slug}`
    : user ? `${window.location.origin}/agendamento-publico?prestador=${user.id}` : "";

  useEffect(() => {
    if (!user) { setLoading(false); return; }

    const init = async () => {
      const { data } = await supabase
        .from("loja_publica")
        .select("ativa, slug")
        .eq("prestador_id", user.id)
        .maybeSingle();

      if (data) {
        setAtiva(data.ativa ?? false);
        setSlug((data as any).slug || "");
        setExists(true);
      } else {
        try {
          const newSlug = await publishLojaPublica(user.id);
          setExists(true);
          setAtiva(true);
          setSlug(newSlug);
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

  const startEditSlug = () => {
    setSlugInput(slug);
    setEditingSlug(true);
  };

  const saveSlug = async () => {
    if (!user) return;
    const normalized = generateSlug(slugInput);
    if (!normalized) {
      toast({ title: "Slug inválido", variant: "destructive" });
      return;
    }

    setSlugSaving(true);
    // Check uniqueness
    const { data: conflict } = await supabase
      .from("loja_publica")
      .select("id")
      .eq("slug", normalized)
      .neq("prestador_id", user.id)
      .maybeSingle();

    if (conflict) {
      toast({ title: "Este link já está em uso", description: "Escolha outro nome para sua loja.", variant: "destructive" });
      setSlugSaving(false);
      return;
    }

    const { error } = await supabase
      .from("loja_publica")
      .update({ slug: normalized })
      .eq("prestador_id", user.id);

    if (error) {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    } else {
      setSlug(normalized);
      setEditingSlug(false);
      toast({ title: "Link atualizado!" });
    }
    setSlugSaving(false);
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

        {/* Editable slug */}
        <div className="space-y-2">
          <Label>Personalizar URL</Label>
          {editingSlug ? (
            <div className="flex gap-2 items-center">
              <span className="text-xs text-muted-foreground whitespace-nowrap">{window.location.origin}/agendamento/</span>
              <Input
                value={slugInput}
                onChange={(e) => setSlugInput(e.target.value)}
                className="font-mono text-xs"
                placeholder="minha-loja"
              />
              <Button size="sm" onClick={saveSlug} disabled={slugSaving}>
                {slugSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : "Salvar"}
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditingSlug(false)}>Cancelar</Button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-sm font-mono text-muted-foreground">/agendamento/{slug || "..."}</span>
              <Button variant="ghost" size="sm" onClick={startEditSlug}>
                <Pencil className="h-3 w-3 mr-1" /> Editar
              </Button>
            </div>
          )}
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
