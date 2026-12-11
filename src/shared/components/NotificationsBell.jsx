import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Bell, CheckCheck, AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { api, isApiConfigured } from "@/shared/lib/api";
import { useAuth } from "@/features/auth/AuthProvider";

function getSeenKey(userId) {
    return `artetours_seen_notifs_${userId || "anon"}`;
}

function readSeenIds(userId) {
    try {
        const raw = window.localStorage.getItem(getSeenKey(userId));
        const parsed = raw ? JSON.parse(raw) : [];
        return new Set(Array.isArray(parsed) ? parsed : []);
    } catch {
        return new Set();
    }
}

export function NotificationsBell() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const userId = user?.id_usuario ?? "anon";

    const [items, setItems] = useState([]);
    const [seenIds, setSeenIds] = useState(() => readSeenIds(userId));

    const fetchNotifications = useCallback(async () => {
        if (!isApiConfigured) return;
        try {
            const data = await api.get("/notificaciones");
            setItems(Array.isArray(data) ? data : []);
        } catch {
            // silent refresh
        }
    }, []);

    useEffect(() => {
        setSeenIds(readSeenIds(userId));
        void fetchNotifications();
        const timer = setInterval(() => {
            void fetchNotifications();
        }, 45000);
        return () => clearInterval(timer);
    }, [userId, fetchNotifications]);

    const unreadCount = items.filter((n) => !seenIds.has(n.id)).length;

    const markAllAsRead = () => {
        const next = new Set([...seenIds, ...items.map((n) => n.id)]);
        setSeenIds(next);
        try {
            window.localStorage.setItem(getSeenKey(userId), JSON.stringify(Array.from(next).slice(-100)));
        } catch {
            // ignore storage error
        }
    };

    const handleOpenNotification = (notif) => {
        const next = new Set(seenIds);
        next.add(notif.id);
        setSeenIds(next);
        try {
            window.localStorage.setItem(getSeenKey(userId), JSON.stringify(Array.from(next).slice(-100)));
        } catch {
            // ignore
        }
        if (notif.ruta) navigate(notif.ruta);
    };

    const renderLevelIcon = (nivel) => {
        if (nivel === "success") return <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />;
        if (nivel === "warning") return <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />;
        if (nivel === "danger") return <XCircle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />;
        return <Info className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />;
    };

    return (
        <DropdownMenu onOpenChange={(open) => open && void fetchNotifications()}>
            <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="relative" aria-label="Notificaciones">
                    <Bell className="h-5 w-5" />
                    {unreadCount > 0 && (
                        <Badge className="absolute -top-1 -right-1 h-5 min-w-5 px-1 flex items-center justify-center text-[10px] bg-[#FF7A00] hover:bg-[#FF7A00] text-white">
                            {unreadCount > 9 ? "9+" : unreadCount}
                        </Badge>
                    )}
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-80 sm:w-96 max-h-[75vh] overflow-y-auto">
                <DropdownMenuLabel className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Notificaciones</span>
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.preventDefault();
                                markAllAsRead();
                            }}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                        >
                            <CheckCheck className="h-3.5 w-3.5" />
                            Marcar leídas
                        </button>
                    )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {items.length === 0 ? (
                    <div className="p-4 text-center text-xs text-muted-foreground">
                        No tienes alertas pendientes en este momento.
                    </div>
                ) : (
                    items.map((n) => {
                        const isUnread = !seenIds.has(n.id);
                        return (
                            <DropdownMenuItem
                                key={n.id}
                                onClick={() => handleOpenNotification(n)}
                                className={`items-start gap-2.5 py-2.5 cursor-pointer ${isUnread ? "bg-amber-500/5" : ""}`}
                            >
                                {renderLevelIcon(n.nivel)}
                                <div className="flex-1 min-w-0 space-y-0.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <p className={`text-xs leading-snug ${isUnread ? "font-semibold text-foreground" : "font-medium text-muted-foreground"}`}>
                                            {n.titulo}
                                        </p>
                                        {isUnread && <span className="h-2 w-2 rounded-full bg-[#FF7A00] shrink-0" />}
                                    </div>
                                    <p className="text-[11px] text-muted-foreground line-clamp-2 whitespace-normal">
                                        {n.mensaje}
                                    </p>
                                    {n.fecha && (
                                        <p className="text-[10px] text-muted-foreground/80">{n.fecha}</p>
                                    )}
                                </div>
                            </DropdownMenuItem>
                        );
                    })
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
