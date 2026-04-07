import { useState } from "react";
import { Plus, Search, Clock, DollarSign } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useServicos, type Servico } from "@/hooks/useServicos";
import ServicoModal from "@/components/servicos/ServicoModal";
import { formatCurrency } from "@/utils/dateUtils";

export default function Servicos() {
  const { data: servicos = [], isLoading } = useServicos();
  const [search, setSearch] = useState("");
  const [categoriaFiltro, setCategoriaFiltro] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selected, setSelected] = useState<Servico | null>(null);

  const filtered = servicos.filter((s) =>
    s.nome.toLowerCase().includes(search.toLowerCase()) &&
    (!categoriaFiltro || s.categoria === categoriaFiltro)
  );

  const categorias = [...new Set(servicos.map(s => s.categoria).filter(Boolean))] as string[];

  const openNew = () => { setSelected(null); setModalOpen(true); };
  const openEdit = (s: Servico) => { setSelected(s); setModalOpen(true); };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-foreground">Meus Serviços</h1>
        <Button onClick={openNew} className="bg-gradient-to-r from-primary to-secondary hover:opacity-90">
          <Plus className="h-4 w-4 mr-1" /> Novo Serviço
        </Button>
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input placeholder="Buscar serviço..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {categorias.length >= 2 && (
        <div className="flex flex-wrap gap-2">
          <Badge
            variant={!categoriaFiltro ? "default" : "outline"}
            className="cursor-pointer px-3 py-1.5 text-sm"
            onClick={() => setCategoriaFiltro(null)}
          >
            Todos
          </Badge>
          {categorias.map(cat => (
            <Badge
              key={cat}
              variant={categoriaFiltro === cat ? "default" : "outline"}
              className="cursor-pointer px-3 py-1.5 text-sm"
              onClick={() => setCategoriaFiltro(categoriaFiltro === cat ? null : cat)}
            >
              {cat}
            </Badge>
          ))}
        </div>
      )}
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : filtered.length === 0 ? (
        <Card className="border-0 shadow-lg">
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground">Nenhum serviço encontrado. Crie o primeiro!</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <Card
              key={s.id}
              onClick={() => openEdit(s)}
              className="border-0 shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all duration-200 cursor-pointer overflow-hidden"
            >
              <div className="relative h-36">
                {s.imagem_url ? (
                  <img src={s.imagem_url} alt={s.nome} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-primary/20 to-secondary/20 flex items-center justify-center">
                    <span className="text-4xl font-bold text-primary/30">{s.nome[0]}</span>
                  </div>
                )}
                <Badge className={`absolute top-2 right-2 ${s.ativo ? "bg-success" : "bg-muted-foreground"}`}>
                  {s.ativo ? "Ativo" : "Inativo"}
                </Badge>
              </div>
              <CardContent className="p-4 space-y-2">
                <h3 className="font-semibold text-foreground truncate">{s.nome}</h3>
                {s.descricao && <p className="text-xs text-muted-foreground line-clamp-2">{s.descricao}</p>}
                <div className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-1 text-muted-foreground">
                    <Clock className="h-3.5 w-3.5" /> {s.duracao}min
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-foreground">
                    <DollarSign className="h-3.5 w-3.5" /> {formatCurrency(Number(s.preco))}
                  </span>
                </div>
              </CardContent>
              <div className="h-1" style={{ backgroundColor: s.cor || "hsl(var(--primary))" }} />
            </Card>
          ))}
        </div>
      )}

      {modalOpen && (
        <ServicoModal open={modalOpen} onOpenChange={setModalOpen} servico={selected} />
      )}
    </div>
  );
}
