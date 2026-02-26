import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { useCupons, useCreateCupom, useUpdateCupom } from "@/hooks/useCupons";
import { formatCurrency } from "@/utils/dateUtils";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Plus, Pencil, CalendarIcon, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Tables } from "@/integrations/supabase/types";

type Cupom = Tables<"cupons">;

interface FormData {
  codigo: string;
  tipo_desconto: "percentual" | "fixo";
  valor_desconto: number;
  data_validade: Date | undefined;
  usos_maximos: number;
  ativo: boolean;
}

const emptyForm: FormData = { codigo: "", tipo_desconto: "percentual", valor_desconto: 10, data_validade: undefined, usos_maximos: 0, ativo: true };

export default function CuponsTab() {
  const { data: cupons, isLoading } = useCupons();
  const createMut = useCreateCupom();
  const updateMut = useUpdateCupom();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState<FormData>(emptyForm);

  const openNew = () => { setEditId(null); setForm(emptyForm); setOpen(true); };
  const openEdit = (c: Cupom) => {
    setEditId(c.id);
    setForm({
      codigo: c.codigo,
      tipo_desconto: c.tipo_desconto as "percentual" | "fixo",
      valor_desconto: c.valor_desconto,
      data_validade: c.data_validade ? new Date(c.data_validade) : undefined,
      usos_maximos: c.usos_maximos ?? 0,
      ativo: c.ativo ?? true,
    });
    setOpen(true);
  };

  const save = async () => {
    if (!form.codigo.trim()) { toast({ title: "Código é obrigatório", variant: "destructive" }); return; }
    const payload = {
      codigo: form.codigo.toUpperCase(),
      tipo_desconto: form.tipo_desconto,
      valor_desconto: form.valor_desconto,
      data_validade: form.data_validade?.toISOString() ?? null,
      usos_maximos: form.usos_maximos,
      ativo: form.ativo,
    };
    try {
      if (editId) await updateMut.mutateAsync({ id: editId, ...payload });
      else await createMut.mutateAsync(payload);
      setOpen(false);
      toast({ title: editId ? "Cupom atualizado!" : "Cupom criado!" });
    } catch {
      toast({ title: "Erro ao salvar cupom", variant: "destructive" });
    }
  };

  const saving = createMut.isPending || updateMut.isPending;

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Cupons de Desconto</CardTitle>
        <Button size="sm" onClick={openNew}><Plus className="h-4 w-4 mr-1" /> Novo Cupom</Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center p-8"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>
        ) : !cupons?.length ? (
          <p className="text-muted-foreground text-center py-8">Nenhum cupom cadastrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Validade</TableHead>
                  <TableHead>Usos</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {cupons.map((c) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono font-semibold">{c.codigo}</TableCell>
                    <TableCell>{c.tipo_desconto === "percentual" ? "%" : "R$"}</TableCell>
                    <TableCell>{c.tipo_desconto === "percentual" ? `${c.valor_desconto}%` : formatCurrency(c.valor_desconto)}</TableCell>
                    <TableCell>{c.data_validade ? format(new Date(c.data_validade), "dd/MM/yyyy") : "—"}</TableCell>
                    <TableCell>{c.usos_atuais ?? 0}/{c.usos_maximos || "∞"}</TableCell>
                    <TableCell><Badge variant={c.ativo ? "default" : "secondary"}>{c.ativo ? "Ativo" : "Inativo"}</Badge></TableCell>
                    <TableCell><Button variant="ghost" size="icon" onClick={() => openEdit(c)}><Pencil className="h-4 w-4" /></Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editId ? "Editar Cupom" : "Novo Cupom"}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Código</Label>
              <Input value={form.codigo} onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value.toUpperCase() }))} placeholder="DESCONTO10" className="font-mono uppercase" />
            </div>
            <div className="space-y-2">
              <Label>Tipo de Desconto</Label>
              <RadioGroup value={form.tipo_desconto} onValueChange={(v) => setForm((f) => ({ ...f, tipo_desconto: v as "percentual" | "fixo" }))} className="flex gap-4">
                <div className="flex items-center gap-2"><RadioGroupItem value="percentual" id="rp" /><Label htmlFor="rp">Percentual (%)</Label></div>
                <div className="flex items-center gap-2"><RadioGroupItem value="fixo" id="rf" /><Label htmlFor="rf">Valor Fixo (R$)</Label></div>
              </RadioGroup>
            </div>
            <div className="space-y-2">
              <Label>Valor</Label>
              <Input type="number" value={form.valor_desconto} onChange={(e) => setForm((f) => ({ ...f, valor_desconto: Number(e.target.value) }))} min={0} />
            </div>
            <div className="space-y-2">
              <Label>Data de Validade</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="outline" className={cn("w-full justify-start text-left font-normal", !form.data_validade && "text-muted-foreground")}>
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {form.data_validade ? format(form.data_validade, "dd/MM/yyyy", { locale: ptBR }) : "Sem validade"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0"><Calendar mode="single" selected={form.data_validade} onSelect={(d) => setForm((f) => ({ ...f, data_validade: d }))} className="p-3 pointer-events-auto" /></PopoverContent>
              </Popover>
            </div>
            <div className="space-y-2">
              <Label>Usos Máximos (0 = ilimitado)</Label>
              <Input type="number" value={form.usos_maximos} onChange={(e) => setForm((f) => ({ ...f, usos_maximos: Number(e.target.value) }))} min={0} />
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={form.ativo} onCheckedChange={(v) => setForm((f) => ({ ...f, ativo: v }))} />
              <Label>Ativo</Label>
            </div>
            <Button onClick={save} disabled={saving} className="w-full">
              {saving && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
              {editId ? "Atualizar" : "Criar"} Cupom
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
