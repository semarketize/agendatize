import { LayoutDashboard, Users, Store, Calendar, BarChart3, ArrowLeft, Ticket, Bell, FileText, Settings } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { useLocation } from "react-router-dom";
import logoAgendatize from "@/assets/logo_agendatize.png";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

const menuItems = [
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
  { title: "Usuários", url: "/admin/usuarios", icon: Users },
  { title: "Lojas", url: "/admin/lojas", icon: Store },
  { title: "Agendamentos", url: "/admin/agendamentos", icon: Calendar },
  { title: "Cupons", url: "/admin/cupons", icon: Ticket },
  { title: "Notificações", url: "/admin/notificacoes", icon: Bell },
  { title: "Logs", url: "/admin/logs", icon: FileText },
  { title: "Relatórios", url: "/admin/relatorios", icon: BarChart3 },
  { title: "Configurações", url: "/admin/configuracoes", icon: Settings },
];

export function AdminSidebar() {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const location = useLocation();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <img src={logoAgendatize} alt="Agendatize" className="h-8 object-contain" />
        </div>
        {!collapsed && (
          <span className="text-xs font-bold uppercase tracking-wider text-primary mt-1">
            Painel Admin
          </span>
        )}
      </SidebarHeader>

      <SidebarSeparator />

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    asChild
                    isActive={
                      item.url === "/admin"
                        ? location.pathname === "/admin"
                        : location.pathname.startsWith(item.url)
                    }
                    tooltip={item.title}
                  >
                    <NavLink
                      to={item.url}
                      end={item.url === "/admin"}
                      className="transition-all duration-200"
                      activeClassName="bg-primary text-primary-foreground shadow-sm"
                    >
                      <item.icon className="h-5 w-5" />
                      {!collapsed && <span className="font-medium">{item.title}</span>}
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarSeparator />

      <SidebarFooter className="p-3">
        <Button variant="ghost" size="sm" className="w-full justify-start gap-2" asChild>
          <NavLink to="/dashboard" activeClassName="">
            <ArrowLeft className="h-4 w-4" />
            {!collapsed && <span>Voltar ao Painel</span>}
          </NavLink>
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
