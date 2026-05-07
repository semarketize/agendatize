import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Outlet, Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotificacaoRealtime } from "@/components/NotificacaoRealtime";

const PAGE_TITLES: Record<string, { title: string; subtitle: string }> = {
  "/dashboard": { title: "Dashboard", subtitle: "Visão geral do seu negócio" },
  "/agendamentos": { title: "Agendamentos", subtitle: "Gerencie todos os seus agendamentos" },
  "/servicos": { title: "Serviços", subtitle: "Catálogo de serviços oferecidos" },
  "/profissionais": { title: "Equipe", subtitle: "Gerencie sua equipe de profissionais" },
  "/clientes": { title: "Clientes", subtitle: "CRM e gestão de clientes" },
  "/relatorios": { title: "Relatórios", subtitle: "Métricas e desempenho do negócio" },
  "/whatsapp": { title: "WhatsApp", subtitle: "Conversas e automações" },
  "/configuracoes": { title: "Configurações", subtitle: "Personalize seu sistema" },
  "/preview-loja": { title: "Preview da Loja", subtitle: "Visualize sua página de agendamento" },
};

export function AppLayout() {
  const { user, loading: authLoading } = useAuth();
  const location = useLocation();
  const [checkingOnboarding, setCheckingOnboarding] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [bloqueado, setBloqueado] = useState(false);
  const [motivoBloqueio, setMotivoBloqueio] = useState<string | null>(null);
  const { novosCount, resetCount } = useNotificacaoRealtime();

  useEffect(() => {
    if (authLoading || !user) {
      setCheckingOnboarding(false);
      return;
    }
    supabase
      .from("profiles")
      .select("nome_negocio, bloqueado, motivo_bloqueio")
      .eq("id", user.id)
      .single()
      .then(({ data }) => {
        setNeedsOnboarding(!data?.nome_negocio);
        setBloqueado(!!data?.bloqueado);
        setMotivoBloqueio(data?.motivo_bloqueio || null);
        setCheckingOnboarding(false);
      });
  }, [user, authLoading]);

  if (authLoading || checkingOnboarding) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  if (bloqueado) {
    return (
      <div className="min-h-screen flex items-center justify-center agendatize-bg p-4">
        <div className="max-w-md w-full text-center space-y-6">
          <div className="mx-auto w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
            <ShieldOff className="h-8 w-8 text-destructive" />
          </div>
          <h1 className="text-2xl font-bold text-foreground">Conta Suspensa</h1>
          <p className="text-muted-foreground">
            Sua conta foi temporariamente suspensa. Entre em contato com o suporte para mais informações.
          </p>
          {motivoBloqueio && (
            <div className="rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive">
              <strong>Motivo:</strong> {motivoBloqueio}
            </div>
          )}
          <Button variant="outline" onClick={() => supabase.auth.signOut()}>
            Sair
          </Button>
        </div>
      </div>
    );
  }

  if (needsOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }

  const pageInfo = PAGE_TITLES[location.pathname];

  return (
    <SidebarProvider>
      <div className="h-screen flex w-full agendatize-bg overflow-hidden">
        <AppSidebar novosAgendamentos={novosCount} onResetNovos={resetCount} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center border-b border-border/50 bg-card/80 backdrop-blur-sm px-4 md:px-6 gap-4">
            <SidebarTrigger className="md:hidden" />
            {pageInfo && (
              <div className="hidden md:flex items-baseline gap-2 min-w-0">
                <h2 className="text-base font-semibold text-foreground truncate">{pageInfo.title}</h2>
                <span className="text-xs text-muted-foreground truncate hidden lg:block">{pageInfo.subtitle}</span>
              </div>
            )}
          </header>
          <main className="flex-1 overflow-auto">
            <div className="p-4 md:p-6 max-w-[1400px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
