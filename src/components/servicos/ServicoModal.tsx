import { useState, useCallback, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sparkles, Upload, Trash2, Loader2 } from "lucide-react";
import { useCreateServico, useUpdateServico, useDeleteServico, type Servico } from "@/hooks/useServicos";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { compressImage } from "@/utils/imageCompression";
import CompressionToast from "@/components/CompressionToast";
import { toast } from "@/hooks/use-toast";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  servico?: Servico | null;
}

export default function ServicoModal({ open, onOpenChange, servico }: Props) {
  const { user } = useAuth();
  const createMutation = useCreateServico();
  const updateMutation = useUpdateServico();
  const deleteMutation = useDeleteServico();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [nome, setNome] = useState(servico?.nome || "");
  const [descricao, setDescricao] = useState(servico?.descricao || "");
  const [duracao, setDuracao] = useState(servico?.duracao?.toString() || "30");
  const [preco, setPreco] = useState(servico?.preco?.toString() || "0");
  const [cor, setCor] = useState(servico?.cor || "#3b82f6");
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);
  const [imagemUrl, setImagemUrl] = useState(servico?.imagem_url || "");
  const [uploading, setUploading] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<{ originalSize: number; compressedSize: number; reductionPercent: number } | null>(null);

  const isEditing = !!servico;

  const descLength = descricao.length;
  const descColor = descLength > 200 ? "text-destructive" : descLength >= 180 ? "text-warning" : "text-success";

  const handleImageUpload = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const { originalSize, compressedSize, reductionPercent, blob } = await compressImage(file);
      setCompressionInfo({ originalSize, compressedSize, reductionPercent });

      const fileName = `${user!.id}/${Date.now()}.jpg`;
      const { error: uploadError } = await supabase.storage.from("servicos").upload(fileName, blob, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from("servicos").getPublicUrl(fileName);
      setImagemUrl(publicUrl);
    } catch (e: any) {
      toast({ title: "Erro no upload", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }, [user]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith("image/")) handleImageUpload(file);
  }, [handleImageUpload]);

  const handleGenerateAI = async () => {
    if (!nome.trim()) {
      toast({ title: "Preencha o nome do serviço primeiro", variant: "destructive" });
      return;
    }
    setGeneratingAI(true);
    try {
      const { data, error } = await supabase.functions.invoke("generate-description", {
        body: { nome, descricao_atual: descricao },
      });
      if (error) throw error;
      if (data?.descricao) setDescricao(data.descricao);
    } catch (e: any) {
      toast({ title: "Erro ao gerar descrição", description: e.message, variant: "destructive" });
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleSave = async () => {
    if (!nome.trim()) {
      toast({ title: "Nome é obrigatório", variant: "destructive" });
      return;
    }
    const payload = {
      nome, descricao: descricao || null, duracao: parseInt(duracao) || 30,
      preco: parseFloat(preco) || 0, cor, ativo, imagem_url: imagemUrl || null,
    };
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: servico.id, ...payload });
      } else {
        await createMutation.mutateAsync({ ...payload, prestador_id: user!.id });
      }
      toast({ title: isEditing ? "Serviço atualizado!" : "Serviço criado!" });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Erro ao salvar", description: e.message, variant: "destructive" });
    }
  };

  const handleDelete = async () => {
    if (!servico) return;
    try {
      await deleteMutation.mutateAsync(servico.id);
      toast({ title: "Serviço excluído" });
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Erro ao excluir", description: e.message, variant: "destructive" });
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <>
      {compressionInfo && (
        <CompressionToast {...compressionInfo} onDismiss={() => setCompressionInfo(null)} />
      )}
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{isEditing ? "Editar Serviço" : "Novo Serviço"}</DialogTitle>
            <DialogDescription>Preencha os dados do serviço</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome *</Label>
              <Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex: Corte Feminino" />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <Label>Descrição</Label>
                <div className="flex items-center gap-2">
                  <span className={`text-xs font-medium ${descColor}`}>{descLength}/200</span>
                  <Button
                    type="button" size="sm" variant="ghost"
                    className="bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 h-7 text-xs"
                    onClick={handleGenerateAI} disabled={generatingAI}
                  >
                    {generatingAI ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    Gerar com IA
                  </Button>
                </div>
              </div>
              <Textarea
                value={descricao}
                onChange={(e) => { if (e.target.value.length <= 200) setDescricao(e.target.value); }}
                placeholder="Descreva o serviço..."
                rows={3}
              />
            </div>

            <div>
              <Label>Imagem</Label>
              <div
                onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 border-2 border-dashed rounded-xl p-4 text-center cursor-pointer hover:border-primary transition-colors"
              >
                {imagemUrl ? (
                  <img src={imagemUrl} alt="Preview" className="w-full h-32 object-cover rounded-lg" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Upload className="h-8 w-8" />
                    <span className="text-sm">Arraste ou clique para enviar</span>
                    <span className="text-xs">Recomendado: 800x450px (16:9)</span>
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
              <div>
                <Label>Duração (min)</Label>
                <Input type="number" value={duracao} onChange={(e) => setDuracao(e.target.value)} min="5" step="5" />
              </div>
              <div>
                <Label>Preço (R$)</Label>
                <Input type="number" value={preco} onChange={(e) => setPreco(e.target.value)} min="0" step="0.01" />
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
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving ? "Salvando..." : "Salvar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
