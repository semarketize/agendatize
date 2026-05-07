import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  MessageSquare, Plus, Pencil, Trash2, Eye, Copy, Loader2, Check, Variable,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Template {
  id: string;
  name: string;
  category: string;
  body: string;
}

const CATEGORIES = [
  { value: "confirmacao", label: "Confirmação" },
  { value: "lembrete", label: "Lembrete" },
  { value: "reativacao", label: "Reativação" },
  { value: "promocao", label: "Promoção" },
  { value: "aniversario", label: "Aniversário" },
  { value: "pos_atendimento", label: "Pós-atendimento" },
  { value: "outro", label: "Outro" },
];

const VARIABLES = [
  { key: "{nome}", label: "Nome do cliente", sample: "Maria Silva" },
  { key: "{primeiro_nome}", label: "Primeiro nome", sample: "Maria" },
  { key: "{telefone}", label: "Telefone", sample: "(11) 99999-9999" },
  { key: "{servico}", label: "Nome do serviço", sample: "Corte Feminino" },
  { key: "{data}", label: "Data do agendamento", sample: "15/06/2026" },
  { key: "{hora}", label: "Horário", sample: "14:30" },
  { key: "{valor}", label: "Valor do serviço", sample: "R$ 120,00" },
  { key: "{profissional}", label: "Profissional", sample: "Ana" },
  { key: "{nome_negocio}", label: "Nome do negócio", sample: "Studio Beauty" },
  { key: "{endereco}", label: "Endereço", sample: "Rua das Flores, 123" },
  { key: "{total_gasto}", label: "Gasto total", sample: "R$ 1.250,00" },
  { key: "{ticket_medio}", label: "Ticket médio", sample: "R$ 125,00" },
  { key: "{dias_inativo}", label: "Dias inativo", sample: "15" },
];

const DEFAULT_TEMPLATES: Omit<Template, "id">[] = [
  {
    name: "Confirmação de agendamento",
    category: "confirmacao",
    body: "Olá {nome}! ✅ Seu agendamento em *{nome_negocio}* foi confirmado.\n\n📅 {data} às {hora}\n💇 Serviço: {servico}\n💰 Valor: {valor}\n\n{endereco}\n\nQualquer dúvida, é só chamar! 😊",
  },
  {
    name: "Lembrete 1 dia antes",
    category: "lembrete",
    body: "Olá {nome}! 📅 Lembrete: seu agendamento em *{nome_negocio}* é amanhã!\n\n⏰ {hora}\n💇 {servico}\nCom: {profissional}\n\nTe esperamos! 😊",
  },
  {
    name: "Reativação de cliente",
    category: "reativacao",
    body: "Olá {nome}! 😊 Sentimos sua falta em *{nome_negocio}*!\n\nFaz tempo que não nos vemos. Que tal agendar um horário?\n\nTemos novidades esperando por você! ✨",
  },
  {
    name: "Promoção especial",
    category: "promocao",
    body: "🎉 Promoção especial em *{nome_negocio}*!\n\nOlá {nome}, preparamos algo especial para você.\n\nAgende esta semana e aproveite condições exclusivas!\n\n📲 Agende agora mesmo!",
  },
  {
    name: "Feliz aniversário",
    category: "aniversario",
    body: "🎂 Feliz aniversário, {nome}! 🎉\n\nA equipe *{nome_negocio}* deseja um dia incrível para você!\n\nPreparamos um presente especial — agende e confira! 🎁",
  },
  {
    name: "Pós-atendimento",
    category: "pos_atendimento",
    body: "Olá {nome}! 😊\n\nEsperamos que tenha gostado do atendimento em *{nome_negocio}*!\n\nSua opinião é muito importante para nós. Nos conte como foi! ⭐",
  },
];

export default function WhatsAppTemplates() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [editorOpen, setEditorOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null);
  const [previewTemplate, setPreviewTemplate] = useState<Template | null>(null);

  // Form state
  const [name, setName] = useState("");
  const [category, setCategory] = useState("outro");
  const [body, setBody] = useState("");

  // We store templates in zapi_instances.message_templates JSON
  // But for a more flexible approach, let's use localStorage + a simple in-memory store
  // since templates are user-specific and lightweight
  const storageKey = `wpp_templates_${user?.id}`;

  const { data: templates = [] } = useQuery<Template[]>({
    queryKey: ["wpp-templates", user?.id],
    queryFn: () => {
      const raw = localStorage.getItem(storageKey);
      if (raw) return JSON.parse(raw) as Template[];
      // Seed with defaults
      const seeded = DEFAULT_TEMPLATES.map((t, i) => ({ ...t, id: `default-${i}` }));
      localStorage.setItem(storageKey, JSON.stringify(seeded));
      return seeded;
    },
    enabled: !!user?.id,
  });

  const persist = (next: Template[]) => {
    localStorage.setItem(storageKey, JSON.stringify(next));
    queryClient.setQueryData(["wpp-templates", user?.id], next);
  };

  const openNew = () => {
    setEditingTemplate(null);
    setName("");
    setCategory("outro");
    setBody("");
    setEditorOpen(true);
  };

  const openEdit = (t: Template) => {
    setEditingTemplate(t);
    setName(t.name);
    setCategory(t.category);
    setBody(t.body);
    setEditorOpen(true);
  };

  const handleSave = () => {
    if (!name.trim() || !body.trim()) {
      toast.error("Preencha nome e mensagem");
      return;
    }
    if (editingTemplate) {
      persist(templates.map((t) =>
        t.id === editingTemplate.id ? { ...t, name, category, body } : t
      ));
      toast.success("Template atualizado!");
    } else {
      const newTemplate: Template = {
        id: `tpl-${Date.now()}`,
        name,
        category,
        body,
      };
      persist([...templates, newTemplate]);
      toast.success("Template criado!");
    }
    setEditorOpen(false);
  };

  const handleDelete = (id: string) => {
    persist(templates.filter((t) => t.id !== id));
    toast.success("Template removido!");
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success("Copiado!");
  };

  const replaceVars = (text: string) => {
    let result = text;
    VARIABLES.forEach((v) => {
      result = result.split(v.key).join(v.sample);
    });
    return result;
  };

  const insertVariable = (varKey: string) => {
    setBody((prev) => prev + varKey);
  };

  const categoryLabel = (cat: string) =>
    CATEGORIES.find((c) => c.value === cat)?.label || cat;

  const categoryColor = (cat: string): string => {
    const map: Record<string, string> = {
      confirmacao: "bg-emerald-100 text-emerald-800",
      lembrete: "bg-blue-100 text-blue-800",
      reativacao: "bg-amber-100 text-amber-800",
      promocao: "bg-purple-100 text-purple-800",
      aniversario: "bg-pink-100 text-pink-800",
      pos_atendimento: "bg-cyan-100 text-cyan-800",
    };
    return map[cat] || "bg-muted text-muted-foreground";
  };

  // Count variables in body
  const countVars = (text: string) => {
    return VARIABLES.filter((v) => text.includes(v.key)).length;
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Templates de Mensagens</h3>
          <p className="text-sm text-muted-foreground">Crie e gerencie templates reutilizáveis para WhatsApp</p>
        </div>
        <Button onClick={openNew} className="gap-1">
          <Plus className="h-4 w-4" /> Novo Template
        </Button>
      </div>

      {/* Variable reference */}
      <Card className="border-0 shadow-sm">
        <CardContent className="p-4">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-1">
            <Variable className="h-3.5 w-3.5" /> Variáveis disponíveis
          </p>
          <div className="flex flex-wrap gap-1.5">
            {VARIABLES.map((v) => (
              <Badge
                key={v.key}
                variant="outline"
                className="text-xs cursor-help font-mono"
                title={`${v.label} — Ex: ${v.sample}`}
              >
                {v.key}
              </Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Template list */}
      {templates.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
          <p>Nenhum template criado</p>
        </div>
      ) : (
        <div className="grid gap-3">
          {templates.map((tpl) => (
            <Card key={tpl.id} className="border-0 shadow-sm hover:shadow-md transition-all">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="font-semibold text-sm">{tpl.name}</p>
                      <Badge className={cn("text-[10px]", categoryColor(tpl.category))}>
                        {categoryLabel(tpl.category)}
                      </Badge>
                      {countVars(tpl.body) > 0 && (
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {countVars(tpl.body)} vars
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground line-clamp-2 whitespace-pre-line">
                      {tpl.body}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Pré-visualizar"
                      onClick={() => { setPreviewTemplate(tpl); setPreviewOpen(true); }}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Copiar"
                      onClick={() => handleCopy(tpl.body)}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      title="Editar"
                      onClick={() => openEdit(tpl)}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      title="Excluir"
                      onClick={() => handleDelete(tpl.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Editor dialog */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingTemplate ? "Editar Template" : "Novo Template"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Nome do template *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex: Confirmação de agendamento" />
            </div>
            <div>
              <Label>Categoria</Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Mensagem *</Label>
              <Textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Olá {nome}! Seu agendamento foi confirmado..."
                rows={6}
                className="font-mono text-sm"
              />
              <div className="flex flex-wrap gap-1 mt-2">
                {VARIABLES.map((v) => (
                  <Badge
                    key={v.key}
                    variant="outline"
                    className="text-[10px] cursor-pointer hover:bg-primary hover:text-primary-foreground font-mono transition-colors"
                    onClick={() => insertVariable(v.key)}
                    title={`Inserir ${v.label}`}
                  >
                    + {v.key}
                  </Badge>
                ))}
              </div>
            </div>

            {/* Live preview */}
            {body.trim() && (
              <div>
                <Label className="text-xs text-muted-foreground">Pré-visualização</Label>
                <div className="rounded-lg bg-[#e5ddd5] dark:bg-[#1a2e1a] p-3 mt-1">
                  <div className="bg-[#dcf8c6] dark:bg-[#056162] rounded-lg p-3 max-w-[85%] ml-auto shadow-sm">
                    <p className="text-sm whitespace-pre-line text-[#111b21] dark:text-[#e9edef]">
                      {replaceVars(body)}
                    </p>
                    <p className="text-[10px] text-right mt-1 opacity-60">14:30 ✓✓</p>
                  </div>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditorOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave}>{editingTemplate ? "Salvar Alterações" : "Criar Template"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Eye className="h-4 w-4" /> Pré-visualização
            </DialogTitle>
          </DialogHeader>
          {previewTemplate && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <p className="font-medium text-sm">{previewTemplate.name}</p>
                <Badge className={cn("text-[10px]", categoryColor(previewTemplate.category))}>
                  {categoryLabel(previewTemplate.category)}
                </Badge>
              </div>

              {/* WhatsApp-style preview */}
              <div className="rounded-lg bg-[#e5ddd5] dark:bg-[#1a2e1a] p-4">
                <div className="bg-[#dcf8c6] dark:bg-[#056162] rounded-lg p-3 max-w-[90%] ml-auto shadow-sm">
                  <p className="text-sm whitespace-pre-line text-[#111b21] dark:text-[#e9edef]">
                    {replaceVars(previewTemplate.body)}
                  </p>
                  <p className="text-[10px] text-right mt-1 opacity-60">14:30 ✓✓</p>
                </div>
              </div>

              {/* Variables used */}
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-2">Variáveis utilizadas</p>
                <div className="space-y-1">
                  {VARIABLES.filter((v) => previewTemplate.body.includes(v.key)).map((v) => (
                    <div key={v.key} className="flex items-center justify-between text-sm">
                      <code className="text-xs bg-muted px-1.5 py-0.5 rounded font-mono">{v.key}</code>
                      <span className="text-xs text-muted-foreground">{v.label} → <span className="font-medium text-foreground">{v.sample}</span></span>
                    </div>
                  ))}
                  {countVars(previewTemplate.body) === 0 && (
                    <p className="text-xs text-muted-foreground">Nenhuma variável utilizada</p>
                  )}
                </div>
              </div>

              <Button
                className="w-full"
                variant="outline"
                onClick={() => handleCopy(previewTemplate.body)}
              >
                <Copy className="h-4 w-4 mr-1" /> Copiar Mensagem
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}