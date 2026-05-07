import { useState } from "react";
import { Plus, Search, Mail, Phone, Percent, DollarSign, Users } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useProfissionais, type Profissional } from "@/hooks/useProfissionais";
import { useServicos } from "@/hooks/useServicos";
import ProfissionalModal from "@/components/profissionais/ProfissionalModal";

export default function Profissionais() {
  const { data: profissionais = [], isLoading } = useProfissionais();
  const { data: servicos = [] } = useServicos();
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<Profissional | null>(null);

  const filtered = profissionais.filter((p) =>
    p.nome.toLowerCase().includes(search.toLowerCase())
  );

  const getServicoNome = (id: string) => servicos.find((s) => s.id === id)?.nome || "";

  const getInitials = (name: string) =>
    name.split(" ").map((n) => n[0]).slice(0, 2).join("").toUpperCase();

  const openNew = () => { setSelected(null); setModalOpen(true); };
  const openEdit = (p: Profissional) => { setSelected(p); setModalOpen(true); };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Minha Equipe</h1>
          <p className="text-sm text-muted-foreground">Gerencie seus profissionais e comissões</p>
        </div>
        <Button onClick={openNew} className="bg-gradient-to-r from-primary to-secondary hover:opacity-90 shadow-sm">
          <Plus className="h-4 w-4 mr-2" /> Adicionar Profissional
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar profissional..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="border-0 shadow-sm">
              <CardContent className="p-5 flex items-start gap-4">
                <div className="w-14 h-14 rounded-full bg-muted animate-pulse" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-28 bg-muted animate-pulse rounded" />
                  <div className="h-4 w-40 bg-muted animate-pulse rounded" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-16 text-center">
            <Users className="h-16 w-16 mx-auto mb-4 text-muted-foreground/30" />
            <h3 className="text-lg font-semibold text-foreground mb-1">Nenhum profissional cadastrado</h3>
            <p className="text-sm text-muted-foreground mb-4">Adicione membros da sua equipe para gerenciar a agenda.</p>
            <Button variant="outline" onClick={openNew}>
              <Plus className="mr-2 h-4 w-4" /> Adicionar Profissional
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => (
            <Card
              key={p.id}
              onClick={() => openEdit(p)}
              className="border-0 shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all duration-200 cursor-pointer"
              style={{ borderLeft: `3px solid ${p.cor || "#10b981"}` }}
            >
              <CardContent className="p-5">
                <div className="flex items-start gap-4">
                  {p.foto_perfil_url ? (
                    <img src={p.foto_perfil_url} alt={p.nome} className="w-14 h-14 rounded-full object-cover" />
                  ) : (
                    <div
                      className="w-14 h-14 rounded-full flex items-center justify-center text-white font-bold text-lg shadow-sm"
                      style={{ backgroundColor: p.cor || "#10b981" }}
                    >
                      {getInitials(p.nome)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-foreground truncate">{p.nome}</h3>
                      <Badge className={p.ativo ? "bg-success" : "bg-muted-foreground"}>
                        {p.ativo ? "Ativo" : "Inativo"}
                      </Badge>
                    </div>
                    {p.descricao && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{p.descricao}</p>}
                  </div>
                </div>

                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {p.email && <div className="flex items-center gap-1"><Mail className="h-3 w-3" />{p.email}</div>}
                  {p.telefone && <div className="flex items-center gap-1"><Phone className="h-3 w-3" />{p.telefone}</div>}
                  <div className="flex items-center gap-1">
                    {p.tipo_pagamento === "percentual" ? (
                      <><Percent className="h-3 w-3" /> {p.percentual_comissao || 0}% de comissão</>
                    ) : (
                      <><DollarSign className="h-3 w-3" /> R$ {Number(p.valor_fixo || 0).toFixed(2)} fixo</>
                    )}
                  </div>
                </div>

                {p.servicos_ids && p.servicos_ids.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {p.servicos_ids.slice(0, 3).map((sid) => (
                      <Badge key={sid} variant="secondary" className="text-[10px]">
                        {getServicoNome(sid) || "..."}
                      </Badge>
                    ))}
                    {p.servicos_ids.length > 3 && (
                      <Badge variant="secondary" className="text-[10px]">+{p.servicos_ids.length - 3}</Badge>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <ProfissionalModal open={modalOpen} onOpenChange={setModalOpen} profissional={selected} />
      )}
    </div>
  );
}
