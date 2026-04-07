import { useState, useCallback, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Sparkles, Upload, Trash2, Loader2, X, Plus, ImageIcon } from "lucide-react";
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
  const additionalFileInputRef = useRef<HTMLInputElement>(null);

  const [nome, setNome] = useState(servico?.nome || "");
  const [descricao, setDescricao] = useState(servico?.descricao || "");
  const [duracao, setDuracao] = useState(servico?.duracao?.toString() || "30");
  const [preco, setPreco] = useState(servico?.preco?.toString() || "0");
  const [cor, setCor] = useState(servico?.cor || "#3b82f6");
  const [ativo, setAtivo] = useState(servico?.ativo ?? true);
  const [categoria, setCategoria] = useState(servico?.categoria || "");
  const [imagemUrl, setImagemUrl] = useState(servico?.imagem_url || "");
  const [imagensAdicionais, setImagensAdicionais] = useState<string[]>(servico?.imagens_adicionais || []);
  const [uploading, setUploading] = useState(false);
  const [uploadingAdditional, setUploadingAdditional] = useState(false);
  const [generatingAI, setGeneratingAI] = useState(false);
  const [compressionInfo, setCompressionInfo] = useState<{ originalSize: number; compressedSize: number; reductionPercent: number } | null>(null);

  const isEditing = !!servico;
  const totalImages = (imagemUrl ? 1 : 0) + imagensAdicionais.length;
  const canAddMore = totalImages < 5;

  const descLength = descricao.length;
  const descColor = descLength > 200 ? "text-destructive" : descLength >= 180 ? "text-warning" : "text-success";

  const uploadImage = useCallback(async (file: File): Promise<string> => {
    const { originalSize, compressedSize, reductionPercent, blob } = await compressImage(file);
    setCompressionInfo({ originalSize, compressedSize, reductionPercent });

    const fileName = `${user!.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const { error: uploadError } = await supabase.storage.from("servicos").upload(fileName, blob, { contentType: "image/jpeg", upsert: true });
    if (uploadError) throw uploadError;

    const { data: { publicUrl } } = supabase.storage.from("servicos").getPublicUrl(fileName);
    return publicUrl;
  }, [user]);

  const handleImageUpload = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadImage(file);
      setImagemUrl(url);
    } catch (e: any) {
      toast({ title: "Erro no upload", description: e.message, variant: "destructive" });
    } finally {
      setUploading(false);
    }
  }, [uploadImage]);

  const handleAdditionalImageUpload = useCallback(async (file: File) => {
    if (!canAddMore) return;
    setUploadingAdditional(true);
    try {
      const url = await uploadImage(file);
      setImagensAdicionais(prev => [...prev, url]);
    } catch (e: any) {
      toast({ title: "Erro no upload", description: e.message, variant: "destructive" });
    } finally {
      setUploadingAdditional(false);
    }
  }, [uploadImage, canAddMore]);

  const removeAdditionalImage = (index: number) => {
    setImagensAdicionais(prev => prev.filter((_, i) => i !== index));
  };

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
      imagens_adicionais: imagensAdicionais.length > 0 ? imagensAdicionais : [],
      categoria: categoria.trim() || null,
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
              <div className="flex items-center justify-between mb-1">
                <Label>Imagem principal</Label>
                <span className="text-xs text-muted-foreground">{totalImages}/5 imagens</span>
              </div>
              <div
                onDragOver={(e) => e.preventDefault()} onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 border-2 border-dashed rounded-xl p-4 text-center cursor-pointer hover:border-primary transition-colors"
              >
                {imagemUrl ? (
                  <div className="relative">
                    <img src={imagemUrl} alt="Preview" className="w-full h-32 object-cover rounded-lg" />
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setImagemUrl(""); }}
                      className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-1 hover:opacity-80"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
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

            <div>
              <Label>Imagens adicionais</Label>
              <div className="grid grid-cols-4 gap-2 mt-1">
                {imagensAdicionais.map((url, i) => (
                  <div key={i} className="relative group aspect-square rounded-lg overflow-hidden border border-border">
                    <img src={url} alt={`Adicional ${i + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeAdditionalImage(i)}
                      className="absolute top-1 right-1 bg-destructive text-destructive-foreground rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
                {canAddMore && (
                  <button
                    type="button"
                    onClick={() => additionalFileInputRef.current?.click()}
                    disabled={uploadingAdditional}
                    className="aspect-square rounded-lg border-2 border-dashed border-border hover:border-primary transition-colors flex flex-col items-center justify-center gap-1 text-muted-foreground disabled:opacity-50"
                  >
                    {uploadingAdditional ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <>
                        <Plus className="h-5 w-5" />
                        <span className="text-[10px]">Adicionar</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <input ref={additionalFileInputRef} type="file" accept="image/*" className="hidden" onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleAdditionalImageUpload(f);
                e.target.value = "";
              }} />
            </div>

            <div>
              <Label>Categoria</Label>
              <Input
                value={categoria}
                onChange={(e) => setCategoria(e.target.value)}
                placeholder="Ex: Cabelo, Barba, Unhas..."
                list="categorias-sugestoes"
              />
              <datalist id="categorias-sugestoes">
                {["Cabelo", "Barba", "Unhas", "Maquiagem", "Estética", "Massagem", "Depilação"].map(c => (
                  <option key={c} value={c} />
                ))}
              </datalist>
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