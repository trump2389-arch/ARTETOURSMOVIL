import { useEffect, useState } from "react";
import { Search, Moon, Sun, ChevronDown, Menu } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, } from "@/shared/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar";
import { NotificationsBell } from "@/shared/components/NotificationsBell";
import { authServices } from "@/features/auth/authServices";
import { useAuth } from "@/features/auth/AuthProvider";
import { normalizeUserRole } from "../layoutServices";

export function AdminTopbar({ darkMode, onToggleDarkMode, onOpenMobileMenu }) {
  const { user } = useAuth();
  const [customPhoto, setCustomPhoto] = useState(null);
  const [customName, setCustomName] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      if (e.detail?.foto_url !== undefined) setCustomPhoto(e.detail.foto_url);
      if (e.detail?.fullName) setCustomName(e.detail.fullName);
    };
    window.addEventListener("artetours:profile-updated", handler);
    return () => window.removeEventListener("artetours:profile-updated", handler);
  }, []);

  const displayName = customName || [user?.nombre, user?.apellido].filter(Boolean).join(" ") || "Usuario";
  const displayRole = normalizeUserRole(user);
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  const avatarSrc = customPhoto !== null ? customPhoto : (user?.foto_url || "");
    return (<header className="sticky top-0 z-30 border-b border-border bg-card/85 backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3.5">
        <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0 max-w-xl">
          {onOpenMobileMenu && (
            <Button
              variant="ghost"
              size="sm"
              className="md:hidden h-8 w-8 p-0 shrink-0"
              onClick={onOpenMobileMenu}
              aria-label="Abrir menú de navegación"
            >
              <Menu className="h-5 w-5" />
            </Button>
          )}
          <div className="relative flex-1 min-w-0">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"/>
            <Input placeholder="Buscar..." className="pl-8 h-8 sm:h-9 text-xs sm:text-sm"/>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-3 shrink-0">
          <Button variant="ghost" size="sm" className="h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 p-0" onClick={onToggleDarkMode} aria-label="Cambiar modo nocturno">
            {darkMode ? (<Sun className="h-4 w-4 sm:h-5 sm:w-5"/>) : (<Moon className="h-4 w-4 sm:h-5 sm:w-5"/>)}
          </Button>

          <NotificationsBell />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5 px-1.5 sm:px-2.5 h-8 sm:h-9">
                <Avatar className="h-7 w-7 sm:h-8 sm:w-8">
                  {avatarSrc ? <AvatarImage src={avatarSrc} alt={displayName} className="object-cover" /> : null}
                  <AvatarFallback className="bg-primary text-primary-foreground text-xs">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <span className="hidden md:inline text-sm">{displayRole}</span>
                <ChevronDown className="h-3.5 w-3.5 sm:h-4 sm:w-4"/>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60">
              <DropdownMenuLabel className="space-y-0.5">
                <p className="text-sm font-semibold">{displayName}</p>
                <p className="text-xs text-muted-foreground font-normal">{user?.correo || ""}</p>
                <p className="text-[11px] font-medium text-primary mt-1">Rol activo: {displayRole}</p>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => window.location.assign("/admin/configuracion")}>
                Mi Perfil y Configuración
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive" onClick={() => void authServices.logout()}>
                Cerrar Sesión
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>);
}
