import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function Termos() {
  const { slug } = useParams();
  const [loading, setLoading] = useState(true);
  const [nomeNegocio, setNomeNegocio] = useState("");
  const [termos, setTermos] = useState("");
  const [privacidade, setPrivacidade] = useState("");

  useEffect(() => {
    if (!slug) return;
    (async () => {
      const { data: loja } = await supabase
        .from("loja_publica")
        .select("prestador_id, prestador_info")
        .eq("slug", slug)
        .maybeSingle();

      if (!loja) { setLoading(false); return; }

      setNomeNegocio((loja.prestador_info as any)?.nome_negocio || "");

      const { data: profile } = await supabase
        .from("profiles")
        .select("termos_uso, politica_privacidade")
        .eq("id", loja.prestador_id)
        .maybeSingle();

      setTermos(profile?.termos_uso || "Nenhum termo de uso cadastrado.");
      setPrivacidade(profile?.politica_privacidade || "Nenhuma política de privacidade cadastrada.");
      setLoading(false);
    })();
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-foreground">{nomeNegocio} — Termos e Privacidade</h1>

        <Tabs defaultValue="termos">
          <TabsList>
            <TabsTrigger value="termos">Termos de Uso</TabsTrigger>
            <TabsTrigger value="privacidade">Política de Privacidade</TabsTrigger>
          </TabsList>
          <TabsContent value="termos" className="mt-4">
            <div className="prose prose-sm max-w-none text-foreground whitespace-pre-wrap">
              {termos}
            </div>
          </TabsContent>
          <TabsContent value="privacidade" className="mt-4">
            <div className="prose prose-sm max-w-none text-foreground whitespace-pre-wrap">
              {privacidade}
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
