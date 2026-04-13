import { useState, useRef } from "react";
import { Navigate } from "react-router-dom";
import { formatPhoneBR } from "@/utils/phoneMask";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { compressImage } from "@/utils/imageCompression";
import { Upload, ArrowRight, ArrowLeft, Check, Loader2, Store, Phone, Palette } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

interface OnboardingData {
  nome_negocio: string;
  descricao_negocio: string;
  logo_url: string;
  whatsapp: string;
  endereco: string;
  instagram: string;
  facebook: string;
  cor_primaria: string;
  cor_secundaria: string;
  cor_fundo: string;
}

const initial: OnboardingData = {
  nome_negocio: "",
  descricao_negocio: "",
  logo_url: "",
  whatsapp: "",
  endereco: "",
  instagram: "",
  facebook: "",
  cor_primaria: "#3b82f6",
  cor_secundaria: "#6366f1",
  cor_fundo: "#f8fafc",
};

const steps = [
  { title: "Dados do Negócio", desc: "Conte-nos sobre o seu negócio", icon: Store },
  { title: "Contato", desc: "Como seus clientes vão te encontrar", icon: Phone },
  { title: "Aparência", desc: "Personalize a sua loja", icon: Palette },
];

export default function Onboarding() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<OnboardingData>(initial);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const set = (k: keyof OnboardingData) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }


  const handleLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploading(true);
    try {
      const result = await compressImage(file);
      const path = `${user.id}/logo.jpg`;
      const { error } = await supabase.storage.from("logos").upload(path, result.blob, { upsert: true, contentType: "image/jpeg" });
      if (error) throw error;
      const { data: urlData } = supabase.storage.from("logos").getPublicUrl(path);
      setForm((f) => ({ ...f, logo_url: urlData.publicUrl + "?t=" + Date.now() }));
    } catch {
      toast({ title: "Erro ao enviar logo", variant: "destructive" });
    }
    setUploading(false);
  };

  const canAdvance = () => {
    if (step === 0) return form.nome_negocio.trim().length > 0;
    if (step === 1) return form.whatsapp.trim().length > 0;
    return true;
  };

  const finish = async () => {
    if (!user) return;
    setSaving(true);
    try {
      const { error } = await supabase.from("profiles").update(form).eq("id", user.id);
      if (error) throw error;

      // Create default schedule
      const { data: existing } = await supabase
        .from("configuracao_horario")
        .select("id")
        .eq("prestador_id", user.id)
        .limit(1);

      if (!existing || existing.length === 0) {
        const defaults = Array.from({ length: 7 }, (_, i) => ({
          prestador_id: user.id,
          dia_semana: i,
          ativo: i >= 1 && i <= 5,
          horario_inicio: "08:00",
          horario_fim: "18:00",
          intervalo_inicio: "12:00",
          intervalo_fim: "13:00",
          tempo_buffer: 15,
          profissional_id: null,
        }));
        await supabase.from("configuracao_horario").insert(defaults);
      }

      toast({ title: "Bem-vindo ao Agendatize! 🎉" });
      navigate("/dashboard", { replace: true });
    } catch {
      toast({ title: "Erro ao salvar", variant: "destructive" });
    }
    setSaving(false);
  };

  const StepIcon = steps[step].icon;

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-lg space-y-6">
        {/* Progress */}
        <div className="flex items-center justify-center gap-2">
          {steps.map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <div
                className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                  i <= step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                }`}
              >
                {i < step ? <Check className="h-4 w-4" /> : i + 1}
              </div>
              {i < steps.length - 1 && (
                <div className={`w-12 h-0.5 ${i < step ? "bg-primary" : "bg-muted"}`} />
              )}
            </div>
          ))}
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="border-0 shadow-lg">
              <CardHeader className="text-center">
                <div className="mx-auto mb-2 h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <StepIcon className="h-6 w-6 text-primary" />
                </div>
                <CardTitle>{steps[step].title}</CardTitle>
                <CardDescription>{steps[step].desc}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {step === 0 && (
                  <>
                    <div className="flex items-center gap-4">
                      <div
                        className="relative h-20 w-20 shrink-0 rounded-full border-2 border-dashed border-muted-foreground/30 overflow-hidden flex items-center justify-center bg-muted cursor-pointer"
                        onClick={() => fileRef.current?.click()}
                      >
                        {uploading ? (
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        ) : form.logo_url ? (
                          <img src={form.logo_url} alt="Logo" className="h-full w-full object-cover" />
                        ) : (
                          <Upload className="h-6 w-6 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1">
                        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}>
                          {form.logo_url ? "Trocar Logo" : "Enviar Logo"}
                        </Button>
                        <p className="text-xs text-muted-foreground mt-1">Recomendado: 800x800px · JPG/PNG</p>
                      </div>
                      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleLogo} />
                    </div>
                    <div className="space-y-2">
                      <Label>Nome do Negócio *</Label>
                      <Input value={form.nome_negocio} onChange={set("nome_negocio")} placeholder="Ex: Salão da Maria" />
                    </div>
                    <div className="space-y-2">
                      <Label>Descrição</Label>
                      <Textarea value={form.descricao_negocio} onChange={set("descricao_negocio")} rows={3} placeholder="Descreva brevemente seu negócio..." />
                    </div>
                  </>
                )}

                {step === 1 && (
                  <>
                    <div className="space-y-2">
                      <Label>WhatsApp *</Label>
                      <Input value={form.whatsapp} onChange={(e) => setForm(prev => ({ ...prev, whatsapp: formatPhoneBR(e.target.value) }))} placeholder="(11) 99999-9999" maxLength={16} />
                      <p className="text-xs text-muted-foreground">
                        Seus clientes usarão este número para confirmar agendamentos via WhatsApp.
                      </p>
                    </div>
                    <div className="space-y-2">
                      <Label>Endereço</Label>
                      <Input value={form.endereco} onChange={set("endereco")} placeholder="Rua, número, bairro" />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Instagram</Label>
                        <Input value={form.instagram} onChange={set("instagram")} placeholder="@meunegocio" />
                      </div>
                      <div className="space-y-2">
                        <Label>Facebook</Label>
                        <Input value={form.facebook} onChange={set("facebook")} placeholder="facebook.com/..." />
                      </div>
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <div className="grid grid-cols-1 gap-4">
                      <div className="space-y-2">
                        <Label>Cor Primária</Label>
                        <div className="flex gap-3 items-center">
                          <input type="color" value={form.cor_primaria} onChange={set("cor_primaria")} className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={form.cor_primaria} onChange={set("cor_primaria")} className="w-28" />
                        </div>
                        <p className="text-xs text-muted-foreground">Botões e destaques</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Cor Secundária</Label>
                        <div className="flex gap-3 items-center">
                          <input type="color" value={form.cor_secundaria} onChange={set("cor_secundaria")} className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={form.cor_secundaria} onChange={set("cor_secundaria")} className="w-28" />
                        </div>
                        <p className="text-xs text-muted-foreground">Ícones e bordas ativas</p>
                      </div>
                      <div className="space-y-2">
                        <Label>Cor de Fundo</Label>
                        <div className="flex gap-3 items-center">
                          <input type="color" value={form.cor_fundo} onChange={set("cor_fundo")} className="h-10 w-14 rounded-lg border border-input cursor-pointer" />
                          <Input value={form.cor_fundo} onChange={set("cor_fundo")} className="w-28" />
                        </div>
                        <p className="text-xs text-muted-foreground">Fundo da página de agendamento</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Preview</Label>
                      <div className="rounded-lg border p-4 space-y-3" style={{ backgroundColor: form.cor_fundo }}>
                        <div className="flex items-center gap-2">
                          <div className="h-8 w-8 rounded-lg flex items-center justify-center text-white text-xs font-bold" style={{ backgroundColor: form.cor_primaria }}>A</div>
                          <div className="h-3 w-24 rounded bg-foreground/10" />
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" style={{ backgroundColor: form.cor_primaria, color: "#fff" }}>Agendar</Button>
                          <Button size="sm" variant="outline" style={{ borderColor: form.cor_secundaria, color: form.cor_secundaria }}>Detalhes</Button>
                        </div>
                        <div className="h-2 w-32 rounded bg-foreground/10" />
                      </div>
                    </div>
                  </>
                )}

                <div className="flex justify-between pt-4">
                  {step > 0 ? (
                    <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
                      <ArrowLeft className="h-4 w-4 mr-1" /> Voltar
                    </Button>
                  ) : (
                    <div />
                  )}
                  {step < 2 ? (
                    <Button onClick={() => setStep((s) => s + 1)} disabled={!canAdvance()}>
                      Próximo <ArrowRight className="h-4 w-4 ml-1" />
                    </Button>
                  ) : (
                    <Button onClick={finish} disabled={saving}>
                      {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Check className="h-4 w-4 mr-2" />}
                      Finalizar
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
