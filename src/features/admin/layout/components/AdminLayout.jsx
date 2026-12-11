import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { AdminSidebar } from "./AdminSidebar";
import { AdminTopbar } from "./AdminTopbar";
import { getMenuForRole, normalizeUserRole } from "../layoutServices";
import { useAuth } from "@/features/auth/AuthProvider";
import { useDarkMode } from "@/shared/hooks/useDarkMode";

function isDesktopViewport() {
    return typeof window !== "undefined" ? window.innerWidth >= 768 : true;
}

export function AdminLayout({ children }) {
    const { user } = useAuth();
    const location = useLocation();
    const [sidebarOpen, setSidebarOpen] = useState(isDesktopViewport);
    const { darkMode, toggleDarkMode } = useDarkMode();
    const currentPath = location.pathname;
    const activeRole = normalizeUserRole(user);
    const layoutMenu = getMenuForRole(activeRole, user);

    // Cerrar automáticamente el drawer móvil al navegar entre módulos
    useEffect(() => {
        if (!isDesktopViewport()) {
            setSidebarOpen(false);
        }
    }, [currentPath]);

    return (
        <div className="min-h-screen bg-background overflow-x-hidden">
            {/* Backdrop móvil cuando el menú está abierto */}
            {sidebarOpen && (
                <div
                    className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px] md:hidden"
                    onClick={() => setSidebarOpen(false)}
                    aria-hidden="true"
                />
            )}

            <AdminSidebar
                menuItems={layoutMenu}
                sidebarOpen={sidebarOpen}
                onToggleSidebar={() => setSidebarOpen((open) => !open)}
                onCloseMobile={() => !isDesktopViewport() && setSidebarOpen(false)}
                currentPath={currentPath}
            />

            <div className={`min-w-0 transition-all duration-300 ml-0 ${sidebarOpen ? "md:ml-64" : "md:ml-20"}`}>
                <AdminTopbar
                    darkMode={darkMode}
                    onToggleDarkMode={toggleDarkMode}
                    onOpenMobileMenu={() => setSidebarOpen(true)}
                />

                <main className="p-3 sm:p-4 md:p-6 min-w-0">{children}</main>
            </div>
        </div>
    );
}
export { AdminLayout as DashboardLayout };
