import {
  LayoutDashboard,
  BookOpen,
  TerminalSquare,
  MessageSquareCode,
  History,
  Wrench,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  Plug,
} from "lucide-react";
import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useApp } from "@/state/app";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/docs", label: "API Documentation", icon: BookOpen },
  { to: "/explorer", label: "API Explorer", icon: TerminalSquare },
  { to: "/builder", label: "Interactive Builder", icon: MessageSquareCode },
  { to: "/history", label: "Request History", icon: History },
  { to: "/endpoints", label: "Endpoint Manager", icon: Wrench },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppLayout() {
  const { server, disconnect, theme, toggleTheme } = useApp();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();

  const handleDisconnect = () => {
    disconnect();
    navigate("/");
  };

  return (
    <div className="flex min-h-screen">
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-60 transform border-r border-slate-200 bg-white transition-transform dark:border-slate-800 dark:bg-slate-900 lg:static lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 items-center gap-2 border-b border-slate-200 px-4 dark:border-slate-800">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#2563EB] text-xs font-black text-white">G</div>
          <span className="text-sm font-bold">GOWA Explorer</span>
          <button className="ml-auto lg:hidden" onClick={() => setOpen(false)}>
            <X className="h-4 w-4" />
          </button>
        </div>
        <nav className="space-y-1 p-3">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  isActive
                    ? "bg-blue-50 font-medium text-[#2563EB] dark:bg-blue-950 dark:text-blue-300"
                    : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
                )
              }
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="absolute bottom-0 w-full border-t border-slate-200 p-3 dark:border-slate-800">
          <p className="mb-2 truncate text-[11px] text-slate-500" title={server?.baseUrl}>
            {server?.baseUrl ?? "Belum terhubung"}
          </p>
          <Button variant="outline" size="sm" className="w-full" onClick={handleDisconnect}>
            <LogOut className="h-3.5 w-3.5" /> Disconnect
          </Button>
        </div>
      </aside>

      {open && <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <button className="lg:hidden" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex min-w-0 flex-1 items-center gap-2 text-sm">
            <span
              className={cn(
                "inline-block h-2 w-2 shrink-0 rounded-full",
                server?.status === "connected" ? "bg-[#16A34A]" : server ? "bg-amber-500" : "bg-red-500",
              )}
            />
            <span className="hidden text-slate-500 sm:inline">{server?.status === "connected" ? "Connected" : server ? "Unverified" : "Disconnected"}</span>
            <span className="min-w-0 truncate font-mono text-xs text-slate-700 dark:text-slate-300">{server?.baseUrl}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Button variant="ghost" size="icon" onClick={toggleTheme} title="Toggle theme">
              {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>
            <Button variant="outline" size="sm" onClick={() => navigate("/")}>
              <Plug className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Change Server</span><span className="sm:hidden">Server</span>
            </Button>
          </div>
        </header>
        <main className="flex-1 p-3 sm:p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
