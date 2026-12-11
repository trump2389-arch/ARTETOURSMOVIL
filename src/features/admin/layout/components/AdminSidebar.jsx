import { Link } from "react-router";
import { Building2, LayoutDashboard, Users, Calendar, UserCheck, FileText, Settings, LogOut, X, Menu } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { authServices } from "@/features/auth/authServices";

const iconMap = {
    LayoutDashboard,
    Users,
    Calendar,
    UserCheck,
    FileText,
    Settings,
};

export function AdminSidebar({ menuItems, sidebarOpen, onToggleSidebar, onCloseMobile, currentPath }) {
    return (
        <aside
            className={`fixed top-0 left-0 z-40 h-screen overflow-hidden border-r border-border bg-card transition-all duration-300 ${
                sidebarOpen
                    ? "w-64 translate-x-0 shadow-2xl md:shadow-none"
                    : "w-64 -translate-x-full pointer-events-none md:pointer-events-auto md:translate-x-0 md:w-20"
            }`}
        >
            <div className="flex flex-col h-full">
                <div className="flex items-center justify-between px-4 py-3.5 border-b border-border shrink-0">
                    {sidebarOpen && (
                        <div className="flex items-center gap-2 min-w-0">
                            <Building2 className="h-5 w-5 text-primary shrink-0" />
                            <span className="font-bold text-base truncate">Arte Tours</span>
                        </div>
                    )}
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={onToggleSidebar}
                        className={!sidebarOpen ? "mx-auto" : "shrink-0"}
                        aria-label={sidebarOpen ? "Contraer menú" : "Expandir menú"}
                    >
                        {sidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                    </Button>
                </div>

                <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
                    {menuItems.map((item) => {
                        const Icon = iconMap[item.icon] ?? LayoutDashboard;
                        const isActive = currentPath === item.href;
                        return (
                            <Link
                                key={item.href}
                                to={item.href}
                                onClick={() => onCloseMobile?.()}
                                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all ${
                                    isActive
                                        ? "bg-primary text-primary-foreground font-medium"
                                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                } ${!sidebarOpen ? "md:justify-center" : ""}`}
                                title={!sidebarOpen ? item.label : ""}
                            >
                                <Icon className="h-5 w-5 flex-shrink-0" />
                                {sidebarOpen && <span className="truncate">{item.label}</span>}
                            </Link>
                        );
                    })}
                </nav>

                <div className="p-3 border-t border-border shrink-0">
                    <button
                        type="button"
                        onClick={() => void authServices.logout()}
                        className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-all w-full ${
                            !sidebarOpen ? "md:justify-center" : ""
                        }`}
                    >
                        <LogOut className="h-5 w-5 flex-shrink-0" />
                        {sidebarOpen && <span>Cerrar Sesión</span>}
                    </button>
                </div>
            </div>
        </aside>
    );
}
