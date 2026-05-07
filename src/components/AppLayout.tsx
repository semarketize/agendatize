import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/AppSidebar";
import { Outlet, Navigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, ShieldOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNotificacaoRealtime } from "@/components/NotificacaoRealtime";

export function AppLayout() {
  const { user, loading: authLoading } = useAuth();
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

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full agendatize-bg">
        <AppSidebar novosAgendamentos={novosCount} onResetNovos={resetCount} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 flex items-center border-b border-border/50 bg-card/50 backdrop-blur-sm px-4 md:px-6">
            <SidebarTrigger className="mr-4 md:hidden" />
          </header>
          <main className="flex-1 p-4 md:p-6 overflow-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
