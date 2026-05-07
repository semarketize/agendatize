import { useIsMobile } from "@/hooks/use-mobile";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatCurrency } from "@/utils/dateUtils";
import { Clock, CalendarIcon, Star, Scissors, ChevronLeft, ChevronRight } from "lucide-react";
import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  servico: any;
  open: boolean;
  onClose: () => void;
  onAgendar: () => void;
  corPrimaria: string;
  corSecundaria?: string;
  prestadorId: string;
}

export default function ServicoDetalhesPublico({ servico, open, onClose, onAgendar, corPrimaria, corSecundaria = "#6366f1", prestadorId }: Props) {
  const isMobile = useIsMobile();
  const [avaliacoes, setAvaliacoes] = useState<any[]>([]);
  const [imgIndex, setImgIndex] = useState(0);

  const allImages = [
    ...(servico?.imagem_url ? [servico.imagem_url] : []),
    ...(servico?.imagens_adicionais || []),
  ];

  useEffect(() => {
    if (!open || !servico?.id || !prestadorId) return;
    setImgIndex(0);
    supabase
      .rpc("get_public_avaliacoes", { p_prestador_id: prestadorId })
      .then(({ data }) => {
        const sorted = (data as any[] || []).sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 5);
        setAvaliacoes(sorted);
      });
  }, [open, servico?.id, prestadorId]);

  if (!servico) return null;

  const content = (
    <div className="space-y-5">
      {/* Gallery */}
      {allImages.length > 0 ? (
        <div className="relative rounded-xl overflow-hidden aspect-[16/9] bg-muted">
          <img
            src={allImages[imgIndex]}
            alt={servico.nome}
            className="w-full h-full object-cover"
          />
          {allImages.length > 1 && (
            <>
              <button
                onClick={() => setImgIndex((i) => (i - 1 + allImages.length) % allImages.length)}
                className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70 transition-colors"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setImgIndex((i) => (i + 1) % allImages.length)}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70 transition-colors"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                {allImages.map((_, i) => (
                  <span
                    key={i}
                    className={`h-2 w-2 rounded-full transition-colors ${i === imgIndex ? "bg-white" : "bg-white/50"}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      ) : (
        <div
          className="rounded-xl aspect-[16/9] flex items-center justify-center"
          style={{ backgroundColor: (servico.cor || corPrimaria) + "10" }}
        >
          <Scissors className="h-16 w-16" style={{ color: servico.cor || corPrimaria, opacity: 0.4 }} />
        </div>
      )}

      {/* Price & Duration */}
      <div className="flex items-center justify-between">
        <span className="text-2xl font-bold" style={{ color: corPrimaria }}>
          {formatCurrency(servico.preco)}
        </span>
        <Badge variant="secondary" className="text-sm gap-1.5 px-3 py-1" style={{ borderColor: corSecundaria + "40" }}>
          <Clock className="h-3.5 w-3.5" style={{ color: corSecundaria }} />
          {servico.duracao} min
        </Badge>
      </div>

      {/* Description */}
      {servico.descricao && (
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-1">Descrição</h4>
          <p className="text-sm text-muted-foreground whitespace-pre-line">{servico.descricao}</p>
        </div>
      )}

      {/* Reviews */}
      {avaliacoes.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-foreground mb-2">Avaliações</h4>
          <div className="space-y-3">
            {avaliacoes.map((a, i) => (
              <div key={i} className="bg-muted/50 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`h-3.5 w-3.5 ${n <= a.nota ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/30"}`}
                      />
                    ))}
                  </div>
                  <span className="text-xs font-medium text-foreground">{a.cliente_nome}</span>
                </div>
                {a.comentario && (
                  <p className="text-xs text-muted-foreground">{a.comentario}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CTA */}
      <Button
        className="w-full rounded-xl text-sm font-semibold h-11"
        style={{ backgroundColor: corPrimaria }}
        onClick={() => {
          onClose();
          onAgendar();
        }}
      >
        <CalendarIcon className="h-4 w-4 mr-2" />
        Agendar Este Serviço
      </Button>
    </div>
  );

  if (isMobile) {
    return (
      <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
        <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-2xl pb-8">
          <SheetHeader className="mb-4">
            <SheetTitle className="text-lg">{servico.nome}</SheetTitle>
            <SheetDescription className="sr-only">Detalhes do serviço</SheetDescription>
          </SheetHeader>
          {content}
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">{servico.nome}</DialogTitle>
          <DialogDescription className="sr-only">Detalhes do serviço</DialogDescription>
        </DialogHeader>
        {content}
      </DialogContent>
    </Dialog>
  );
}
