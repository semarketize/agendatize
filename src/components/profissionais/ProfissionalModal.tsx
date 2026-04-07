import { useState, useCallback, useRef } from "react";
import { formatPhoneBR } from "@/utils/phoneMask";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Upload, Trash2, Loader2 } from "lucide-react";
import { useCreateProfissional, useUpdateProfissional, useDeleteProfissional, type Profissional } from "@/hooks/useProfissionais";
import { useServicos } from "@/hooks/useServicos";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/utils/imageCompression";
import CompressionToast from "@/components/CompressionToast";
import { toast } from "@/hooks/use-toast";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  profissional?: Profissional | null;
}

export default function ProfissionalModal({ open, onOpenChange, profissional }: Props) {
  const { user } = useAuth();
  const { data: servicos = [] } = useServicos();
  const createMutation = useCreateProfissional();
  const updateMutation = useUpdateProfissional();
  const deleteMutation = useDeleteProfissional();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nome, setNome] = useState(profissional?.nome || "");
  const [email, setEmail] = useState(profissional?.email || "");
  const [telefone, setTelefone] = useState(profissional?.telefone || "");
  const [descricao, setDescricao] = useState(profissional?.descricao || "");
  const [ativo, setAtivo] = useState(profissional?.ativo ?? true);
  const [tipoPagamento, setTipoPagamento] = useState<string>(profissional?.tipo_pagamento || "percentual");
  const [percentualComissao, setPercentualComissao] = useState(profissional?.percentual_comissao?.toString() || "");
  const [valorFixo, setValorFixo] = useState(profissional?.valor_fixo?.toString() || "");
  const [servicosIds, setServicosIds] = useState<string[]>(profissional?.servicos_ids || []);
  const [cor, setCor] = useState(profissional?.cor || "#10b981");
  const [fotoUrl, setFotoUrl] = useState(profissional?.foto_perfil_url || "");
  const [uploading, setUploading] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<{ originalSize: number; compressedSize: number; reductionPercent: number } | null>(null);

  const isEditing = !!profissional;

  const toggleServico = (id: string) => {
    setServicosIds((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]);
  };

  const handleImageUpload = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const { originalSize, compressedSize, reductionPercent, blob } = await compressImage(file);
      setCompressionInfo({ originalSize, compressedSize, reductionPercent });
      const fileName = `${user!.id}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage.from("profissionais").upload(fileName, blob, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw uploadError;
      const { data: { publicUrl } } = supabase.storage.from("profissionais").getPublicUrl(fileName);
      setFotoUrl(publicUrl);
    } catch (e: any) {
      toast({ title: "Erro no upload", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }, [user]);

  const handleSave = async () => {
    if (!nome.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }
    const payload = {
      nome, email: email || null, telefone: telefone || null, descricao: descricao || null,
      ativo, tipo_pagamento: tipoPagamento as "fixo" | "percentual", cor,
      percentual_comissao: tipoPagamento === "percentual" ? parseFloat(percentualComissao) || null : null,
      valor_fixo: tipoPagamento === "fixo" ? parseFloat(valorFixo) || null : null,
      servicos_ids: servicosIds, foto_perfil_url: fotoUrl || null,
    };
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: profissional.id, ...payload });
      } else {
        await createMutation.mutateAsync({ ...payload, owner_id: user!.id });
      }
      toast({ title: isEditing ? "Profissional atualizado!" : "Profissional adicionado!" });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Erro ao salvar", description: e.message, variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!profissional) return;
    try {
      await deleteMutation.mutateAsync(profissional.id);
      toast({ title: "Profissional excluído" });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Erro ao excluir", description: e.message, variant: "destructive" });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      {compressionInfo && <CompressionToast {...compressionInfo} onDismiss={() => setCompressionInfo(null)} />}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Editar Profissional" : "Novo Profissional"}</DialogTitle>
            <DialogDescription>Preencha os dados do profissional</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome completo" />
            </div>

            <div>
              <Label>Foto</Label>
              <div
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 border-2 border-dashed rounded-xl p-4 text-center cursor-pointer hover:border-primary transition-colors"
              >
                {fotoUrl ? (
                  <img src={fotoUrl} alt="Foto" className="w-20 h-20 rounded-full object-cover mx-auto" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Upload className="h-6 w-6" />
                    <span className="text-sm">Enviar foto</span>
                    <span className="text-xs">Recomendado: 400x400px</span>
                  </div>
                )}
                {uploading && <Loader2 className="h-5 w-5 animate-spin mx-auto mt-2" />}
              </div>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImageUpload(f);
              }} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div><Label>Email</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              <div><Label>Telefone</Label><Input value={telefone} onChange={(e) => setTelefone(formatPhoneBR(e.target.value))} placeholder="(11) 99999-9999" maxLength={16} /></div>
            </div>

            <div>
              <Label>Descrição</Label>
              <Textarea value={descricao} onChange={(e) => setDescricao(e.target.value)} placeholder="Especialidades..." rows={2} />
            </div>

            <div>
              <Label className="mb-2 block">Tipo de Comissão</Label>
              <RadioGroup value={tipoPagamento} onValueChange={setTipoPagamento} className="flex gap-4">
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="percentual" id="perc" />
                  <Label htmlFor="perc">Percentual (%)</Label>
                </div>
                <div className="flex items-center gap-2">
                  <RadioGroupItem value="fixo" id="fix" />
                  <Label htmlFor="fix">Valor Fixo (R$)</Label>
                </div>
              </RadioGroup>
              <div className="mt-2">
                {tipoPagamento === "percentual" ? (
                  <Input type="number" value={percentualComissao} onChange={(e) => setPercentualComissao(e.target.value)} placeholder="Ex: 40" min="0" max="100" />
                ) : (
                  <Input type="number" value={valorFixo} onChange={(e) => setValorFixo(e.target.value)} placeholder="Ex: 50.00" min="0" step="0.01" />
                )}
              </div>
            </div>

            <div>
              <Label className="mb-2 block">Serviços Vinculados</Label>
              <div className="space-y-2 max-h-40 overflow-y-auto border rounded-lg p-3">
                {servicos.filter(s => s.ativo).map((s) => (
                  <div key={s.id} className="flex items-center gap-2">
                    <Checkbox checked={servicosIds.includes(s.id)} onCheckedChange={() => toggleServico(s.id)} />
                    <span className="text-sm">{s.nome}</span>
                  </div>
                ))}
                {servicos.filter(s => s.ativo).length === 0 && (
                  <p className="text-sm text-muted-foreground">Cadastre serviços primeiro</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 items-end">
              <div>
                <Label>Cor</Label>
                <div className="flex items-center gap-2 mt-1">
                  <input type="color" value={cor} onChange={(e) => setCor(e.target.value)} className="h-10 w-10 rounded cursor-pointer border-0" />
                  <Input value={cor} onChange={(e) => setCor(e.target.value)} className="flex-1" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Switch checked={ativo} onCheckedChange={setAtivo} />
                <Label>Ativo</Label>
              </div>
            </div>
          </div>

          <DialogFooter className="flex-col sm:flex-row gap-2">
            {isEditing && (
              <Button variant="destructive" onClick={handleDelete} disabled={deleteMutation.isPending} className="mr-auto">
                <Trash2 className="h-4 w-4 mr-1" /> Excluir
              </Button>
            )}
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={isSaving}>{isSaving ? "Salvando..." : "Salvar"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
