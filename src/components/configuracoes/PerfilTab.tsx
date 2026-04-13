import { useEffect, useRef, useState } from "react";
import { formatPhoneBR } from "@/utils/phoneMask";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/utils/imageCompression";
import CompressionToast from "@/components/CompressionToast";
import { Upload, Save, Loader2, Trash2 } from "lucide-react";

interface ProfileData {
  nome_negocio: string;
  descricao_negocio: string;
  cor_primaria: string;
  cor_secundaria: string;
  cor_fundo: string;
  endereco: string;
  whatsapp: string;
  instagram: string;
  facebook: string;
  logo_url: string;
  banner_url: string;
  politica_cancelamento: string;
  termos_uso: string;
  politica_privacidade: string;
}

const empty: ProfileData = {
  nome_negocio: "",
  descricao_negocio: "",
  cor_primaria: "#3b82f6",
  cor_secundaria: "#6366f1",
  cor_fundo: "#f8fafc",
  endereco: "",
  whatsapp: "",
  instagram: "",
  facebook: "",
  logo_url: "",
  banner_url: "",
  politica_cancelamento: "24h",
  termos_uso: "",
  politica_privacidade: "",
};

export default function PerfilTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<ProfileData>(empty);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [compression, setCompression] = useState<{ original: number; compressed: number; percent: number } | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    supabase
      .from("profiles")
      .select("nome_negocio, descricao_negocio, cor_primaria, cor_secundaria, cor_fundo, endereco, whatsapp, instagram, facebook, logo_url, banner_url, politica_cancelamento, termos_uso, politica_privacidade")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        if (data) setForm({ ...empty, ...Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v ?? ""])) });
        setLoading(false);
      });
  }, [user]);

  const set = (k: keyof ProfileData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const result = await compressImage(file);
      setCompression({ original: result.originalSize, compressed: result.compressedSize, percent: result.reductionPercent });
      const path = `${user.id}/logo.jpg`;
      const { error } = await supabase.storage.from("logos").upload(path, result.blob, { upsert: true, contentType: "image/jpeg" });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("logos").getPublicUrl(path);
      setForm((f) => ({ ...f, logo_url: urlData.publicUrl + "?t=" + Date.now() }));
      toast({ title: "Logo atualizada!" });
    } catch {
      toast({ title: "Erro ao enviar logo", variant: "destructive" });
    }
  };

  const handleBanner = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    try {
      const result = await compressImage(file, 1400, 0.8);
      setCompression({ original: result.originalSize, compressed: result.compressedSize, percent: result.reductionPercent });
      const path = `${user.id}/banner.jpg`;
      const { error } = await supabase.storage.from("logos").upload(path, result.blob, { upsert: true, contentType: "image/jpeg" });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("logos").getPublicUrl(path);
      setForm((f) => ({ ...f, banner_url: urlData.publicUrl + "?t=" + Date.now() }));
      toast({ title: "Banner atualizado!" });
    } catch {
      toast({ title: "Erro ao enviar banner", variant: "destructive" });
    }
  };

  const removeLogo = async () => {
    if (!user) return;
    try {
      await supabase.storage.from("logos").remove([`${user.id}/logo.jpg`]);
      setForm((f) => ({ ...f, logo_url: "" }));
      toast({ title: "Logo removida!" });
    } catch {
      toast({ title: "Erro ao remover logo", variant: "destructive" });
    }
  };

  const removeBanner = async () => {
    if (!user) return;
    try {
      await supabase.storage.from("logos").remove([`${user.id}/banner.jpg`]);
      setForm((f) => ({ ...f, banner_url: "" }));
      toast({ title: "Banner removido!" });
    } catch {
      toast({ title: "Erro ao remover banner", variant: "destructive" });
    }
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").update(form).eq("id", user.id);
    setSaving(false);
    toast(error ? { title: "Erro ao salvar", variant: "destructive" } : { title: "Perfil salvo com sucesso!" });
  };

  if (loading) return <div className="flex justify-center p-12"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>;

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader><CardTitle>Perfil do Negócio</CardTitle></CardHeader>
      <CardContent className="space-y-6">
        {compression && <CompressionToast originalSize={compression.original} compressedSize={compression.compressed} reductionPercent={compression.percent} onDismiss={() => setCompression(null)} />}

        <div className="flex items-center gap-6">
          <div className="relative h-24 w-24 rounded-full border-2 border-dashed border-muted-foreground/30 overflow-hidden flex items-center justify-center bg-muted cursor-pointer" onClick={() => fileRef.current?.click()}>
            {form.logo_url ? <img src={form.logo_url} alt="Logo" className="h-full w-full object-cover" /> : <Upload className="h-8 w-8 text-muted-foreground" />}
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Enviar Logo</Button>
              {form.logo_url && (
                <Button variant="destructive" size="sm" onClick={removeLogo}>
                  <Trash2 className="h-4 w-4 mr-1" /> Remover
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">Recomendado: 800x800px · JPG/PNG, comprimida automaticamente</p>
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogo} />
        </div>

        {/* Banner Upload */}
        <div className="space-y-2">
          <Label>Banner da Loja</Label>
          <div
            className="relative w-full rounded-xl border-2 border-dashed border-muted-foreground/30 overflow-hidden bg-muted cursor-pointer group"
            style={{ aspectRatio: "3/1" }}
            onClick={() => bannerRef.current?.click()}
          >
            {form.banner_url ? (
              <img src={form.banner_url} alt="Banner" className="h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                <Upload className="h-8 w-8" />
                <span className="text-sm">Clique para enviar um banner (proporção 3:1)</span>
              </div>
            )}
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
              <span className="text-white text-sm font-medium opacity-0 group-hover:opacity-100 transition-opacity">Alterar Banner</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <p className="text-xs text-muted-foreground flex-1">Recomendado: 1400x470px. Será exibido no topo da página de agendamento.</p>
            {form.banner_url && (
              <Button variant="destructive" size="sm" onClick={removeBanner} type="button">
                <Trash2 className="h-4 w-4 mr-1" /> Remover Banner
              </Button>
            )}
          </div>
          <input ref={bannerRef} type="file" accept="image/*" className="hidden" onChange={handleBanner} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>Nome do Negócio</Label>
            <Input value={form.nome_negocio} onChange={set("nome_negocio")} placeholder="Meu Salão" />
          </div>
          <div className="space-y-2">
            <Label>Descrição</Label>
            <Textarea value={form.descricao_negocio} onChange={set("descricao_negocio")} rows={3} placeholder="Descreva seu negócio..." />
          </div>
          <div className="space-y-2">
            <Label>Endereço</Label>
            <Input value={form.endereco} onChange={set("endereco")} placeholder="Rua, número, bairro" />
          </div>
          <div className="space-y-2">
            <Label>WhatsApp</Label>
            <Input value={form.whatsapp} onChange={(e) => setForm(prev => ({ ...prev, whatsapp: formatPhoneBR(e.target.value) }))} placeholder="(11) 99999-9999" maxLength={16} />
          </div>
          <div className="space-y-2">
            <Label>Instagram</Label>
            <Input value={form.instagram} onChange={set("instagram")} placeholder="@meunegocio" />
          </div>
          <div className="space-y-2">
            <Label>Facebook</Label>
            <Input value={form.facebook} onChange={set("facebook")} placeholder="facebook.com/meunegocio" />
          </div>
        </div>

        {/* Cores da Página de Agendamento */}
        <div className="space-y-4">
          <Label className="text-base font-semibold">Cores da Página de Agendamento</Label>
          <p className="text-xs text-muted-foreground -mt-2">Personalize as cores que seus clientes verão na página de agendamento.</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label className="text-sm">Cor Primária</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={form.cor_primaria} onChange={set("cor_primaria")} className="h-10 w-14 rounded border border-input cursor-pointer" />
                <Input value={form.cor_primaria} onChange={set("cor_primaria")} className="w-28" />
              </div>
              <p className="text-xs text-muted-foreground">Botões e destaques</p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Cor Secundária</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={form.cor_secundaria} onChange={set("cor_secundaria")} className="h-10 w-14 rounded border border-input cursor-pointer" />
                <Input value={form.cor_secundaria} onChange={set("cor_secundaria")} className="w-28" />
              </div>
              <p className="text-xs text-muted-foreground">Ícones e bordas ativas</p>
            </div>
            <div className="space-y-2">
              <Label className="text-sm">Cor de Fundo</Label>
              <div className="flex gap-2 items-center">
                <input type="color" value={form.cor_fundo} onChange={set("cor_fundo")} className="h-10 w-14 rounded border border-input cursor-pointer" />
                <Input value={form.cor_fundo} onChange={set("cor_fundo")} className="w-28" />
              </div>
              <p className="text-xs text-muted-foreground">Fundo da página</p>
            </div>
          </div>
          {/* Mini preview */}
          <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: form.cor_fundo }}>
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: form.cor_primaria }}>A</div>
              <div className="h-3 w-24 rounded bg-foreground/10" />
            </div>
            <div className="flex gap-2">
              <div className="h-8 px-3 rounded-lg text-white text-xs flex items-center" style={{ backgroundColor: form.cor_primaria }}>Agendar</div>
              <div className="h-8 px-3 rounded-lg border-2 text-xs flex items-center" style={{ borderColor: form.cor_secundaria, color: form.cor_secundaria }}>Detalhes</div>
            </div>
            <div className="h-2 w-32 rounded bg-foreground/10" />
          </div>
        </div>

        {/* Política de Cancelamento */}
        <div className="space-y-2">
          <Label>Política de Cancelamento</Label>
          <Select value={form.politica_cancelamento} onValueChange={(v) => setForm((f) => ({ ...f, politica_cancelamento: v }))}>
            <SelectTrigger className="w-full md:w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2h">Até 2h antes</SelectItem>
              <SelectItem value="6h">Até 6h antes</SelectItem>
              <SelectItem value="12h">Até 12h antes</SelectItem>
              <SelectItem value="24h">Até 24h antes</SelectItem>
              <SelectItem value="48h">Até 48h antes</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">Prazo mínimo para o cliente cancelar/reagendar.</p>
        </div>

        {/* LGPD */}
        <div className="grid grid-cols-1 gap-4">
          <div className="space-y-2">
            <Label>Termos de Uso</Label>
            <Textarea value={form.termos_uso} onChange={set("termos_uso")} rows={4} placeholder="Insira seus termos de uso aqui..." />
          </div>
          <div className="space-y-2">
            <Label>Política de Privacidade</Label>
            <Textarea value={form.politica_privacidade} onChange={set("politica_privacidade")} rows={4} placeholder="Insira sua política de privacidade aqui..." />
          </div>
        </div>

        <Button onClick={save} disabled={saving} className="w-full md:w-auto">
          {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
          Salvar Perfil
        </Button>
      </CardContent>
    </Card>
  );
}
