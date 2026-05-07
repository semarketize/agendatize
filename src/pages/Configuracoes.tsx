import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSearchParams } from "react-router-dom";
import { User, Clock, Tag, Store, Stethoscope, Puzzle, MessageCircle } from "lucide-react";
import PerfilTab from "@/components/configuracoes/PerfilTab";
import HorariosTab from "@/components/configuracoes/HorariosTab";
import CuponsTab from "@/components/configuracoes/CuponsTab";
import LojaPublicaTab from "@/components/configuracoes/LojaPublicaTab";
import DiagnosticoTab from "@/components/configuracoes/DiagnosticoTab";
import IntegracoesTab from "@/components/configuracoes/IntegracoesTab";
import WhatsAppTab from "@/components/configuracoes/WhatsAppTab";

export default function Configuracoes() {
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "perfil";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Configurações</h1>
        <p className="text-sm text-muted-foreground">Personalize seu sistema e preferências</p>
      </div>
      <Tabs defaultValue={initialTab}>
        <TabsList className="flex-wrap h-auto gap-1 bg-muted/50 p-1">
          <TabsTrigger value="perfil" className="gap-1.5 text-xs"><User className="h-3.5 w-3.5" /> Perfil</TabsTrigger>
          <TabsTrigger value="horarios" className="gap-1.5 text-xs"><Clock className="h-3.5 w-3.5" /> Horários</TabsTrigger>
          <TabsTrigger value="cupons" className="gap-1.5 text-xs"><Tag className="h-3.5 w-3.5" /> Cupons</TabsTrigger>
          <TabsTrigger value="loja" className="gap-1.5 text-xs"><Store className="h-3.5 w-3.5" /> Loja Pública</TabsTrigger>
          <TabsTrigger value="diagnostico" className="gap-1.5 text-xs"><Stethoscope className="h-3.5 w-3.5" /> Diagnóstico</TabsTrigger>
          <TabsTrigger value="integracoes" className="gap-1.5 text-xs"><Puzzle className="h-3.5 w-3.5" /> Integrações</TabsTrigger>
          <TabsTrigger value="whatsapp" className="gap-1.5 text-xs"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</TabsTrigger>
        </TabsList>
        <TabsContent value="perfil"><PerfilTab /></TabsContent>
        <TabsContent value="horarios"><HorariosTab /></TabsContent>
        <TabsContent value="cupons"><CuponsTab /></TabsContent>
        <TabsContent value="loja"><LojaPublicaTab /></TabsContent>
        <TabsContent value="diagnostico"><DiagnosticoTab /></TabsContent>
        <TabsContent value="integracoes"><IntegracoesTab /></TabsContent>
        <TabsContent value="whatsapp"><WhatsAppTab /></TabsContent>
      </Tabs>
    </div>
  );
}
