import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
    Building2,
    LayoutDashboard,
    Compass,
    Calendar,
    Users,
    UserCircle,
    LogOut,
    CheckCircle2,
    Clock,
    AlertTriangle,
    MapPin,
    Eye,
    Play,
    Flag,
    Bell,
    ShieldCheck,
    UserCheck,
    ChevronDown,
    QrCode,
    Camera,
    X,
    List,
    Moon,
    Sun,
    Menu,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { PhoneInput } from "@/shared/components/PhoneInput";
import { Textarea } from "@/shared/components/ui/textarea";
import { Badge } from "@/shared/components/ui/badge";
import { Switch } from "@/shared/components/ui/switch";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/shared/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/components/ui/avatar";
import { TablePagination } from "@/features/admin/components/TablePagination";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { NotificationsBell } from "@/shared/components/NotificationsBell";
import { DeparturesCalendarView } from "@/shared/components/DeparturesCalendarView";
import { useDarkMode } from "@/shared/hooks/useDarkMode";
import { toast } from "sonner";
import { api, isApiConfigured } from "@/shared/lib/api";
import { useAuth } from "@/features/auth/AuthProvider";
import { authServices } from "@/features/auth/authServices";
import { mockTours, mockSalidasTour } from "@/features/admin/tours/tourServices";
import { mockReservas } from "@/features/admin/reservas/bookingServices";

const GUIDE_NAV_ITEMS = [
    { key: "dashboard", label: "Dashboard del Guía", href: "/guia/dashboard", icon: LayoutDashboard },
    { key: "mis-tours", label: "Mis Tours Asignados", href: "/guia/mis-tours", icon: Compass },
    { key: "mis-salidas", label: "Mis Salidas", href: "/guia/mis-salidas", icon: Calendar },
    { key: "participantes", label: "Participantes y Asistencia", href: "/guia/participantes", icon: Users },
    { key: "perfil", label: "Mi Perfil Operativo", href: "/guia/perfil", icon: UserCircle },
];

export function GuidePortalPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { darkMode, toggleDarkMode } = useDarkMode();

    const activeSection = useMemo(() => {
        const path = location.pathname;
        if (path.includes("/mis-tours")) return "mis-tours";
        if (path.includes("/mis-salidas")) return "mis-salidas";
        if (path.includes("/participantes")) return "participantes";
        if (path.includes("/perfil")) return "perfil";
        return "dashboard";
    }, [location.pathname]);

    const [loading, setLoading] = useState(false);
    const [tours, setTours] = useState([]);
    const [salidas, setSalidas] = useState([]);
    const [reservas, setReservas] = useState([]);
    const [novedades, setNovedades] = useState([]);
    const [guideProfile, setGuideProfile] = useState(null);

    const [detailModal, setDetailModal] = useState({ open: false, title: "", lines: [] });
    const [novedadModal, setNovedadModal] = useState({ open: false, id_salida: null, tipo: "OPERATIVA", descripcion: "" });
    const [selectedSalidaFilter, setSelectedSalidaFilter] = useState("all");
    const [salidasViewMode, setSalidasViewMode] = useState("list");
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [checkinCode, setCheckinCode] = useState("");
    const [checkinLoading, setCheckinLoading] = useState(false);
    const [lastCheckinResult, setLastCheckinResult] = useState(null);
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scannerError, setScannerError] = useState("");
    const videoRef = useRef(null);
    const streamRef = useRef(null);
    const [profileForm, setProfileForm] = useState({
        telefono: user?.telefono || "",
        direccion: "",
        biografia: "",
        especialidad: "",
    });

    const loadGuideData = async () => {
        setLoading(true);
        try {
            if (isApiConfigured) {
                const summary = await api.get("/guia/resumen");
                const myTours = Array.isArray(summary?.tours) ? summary.tours : [];
                const mySalidas = Array.isArray(summary?.salidas) ? summary.salidas : [];
                const myReservas = Array.isArray(summary?.reservas) ? summary.reservas : [];
                setTours(myTours);
                setSalidas(mySalidas);
                setReservas(myReservas);
                setNovedades(Array.isArray(summary?.novedades) ? summary.novedades : []);

                const guidesList = await api.get("/guides").catch(() => []);
                const myGuide = guidesList[0] || null;
                setGuideProfile(myGuide);
                setProfileForm({
                    telefono: myGuide?.telefono || user?.telefono || "",
                    direccion: myGuide?.direccion || "",
                    biografia: myGuide?.biografia || "",
                    especialidad: myGuide?.especialidad || "",
                });
            } else {
                setTours(mockTours);
                setSalidas(mockSalidasTour);
                setReservas(mockReservas);
            }
        } catch (err) {
            toast.error(err?.message || "No se pudo cargar la información operativa del guía.");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadGuideData();
    }, []);

    const allParticipants = useMemo(() => {
        const list = [];
        for (const r of reservas) {
            const salida = salidas.find((s) => Number(s.id_salida) === Number(r.id_salida));
            const tourNombre = r.salida_tour_nombre || salida?.tour_nombre || "Tour";
            const fechaSalida = String(r.salida_fecha || salida?.fecha_salida || "").slice(0, 10);
            const parts = Array.isArray(r.participantes) ? r.participantes : (r.reserva_participantes ?? []);
            if (parts.length > 0) {
                for (const p of parts) {
                    list.push({
                        ...p,
                        codigo_reserva: r.codigo_reserva || `#${r.id_reserva}`,
                        tour_nombre: tourNombre,
                        fecha_salida: fechaSalida,
                        id_salida: r.id_salida,
                    });
                }
            } else {
                list.push({
                    id_participante: `res-${r.id_reserva}`,
                    nombres: r.turista_nombre || "Turista",
                    apellidos: "",
                    tipo_documento: "CC",
                    numero_documento: "Titular reserva",
                    es_titular: true,
                    asistio: Boolean(r.asistio),
                    codigo_reserva: r.codigo_reserva || `#${r.id_reserva}`,
                    tour_nombre: tourNombre,
                    fecha_salida: fechaSalida,
                    id_salida: r.id_salida,
                });
            }
        }
        return list;
    }, [reservas, salidas]);

    const filteredParticipants = useMemo(() => {
        if (selectedSalidaFilter === "all") return allParticipants;
        return allParticipants.filter((p) => String(p.id_salida) === String(selectedSalidaFilter));
    }, [allParticipants, selectedSalidaFilter]);

    const attendanceSummary = useMemo(() => {
        const total = filteredParticipants.length;
        const confirmed = filteredParticipants.filter((p) => Boolean(p.asistio)).length;
        const percent = total > 0 ? Math.round((confirmed / total) * 100) : 0;
        return { total, confirmed, percent };
    }, [filteredParticipants]);

    const toursPagination = usePagination(tours, 6);
    const salidasPagination = usePagination(salidas, 5);
    const participantsPagination = usePagination(filteredParticipants, 10);

    const stats = useMemo(() => {
        const pendientes = salidas.filter((s) => ["PROGRAMADA", "DISPONIBLE", "COMPLETA", "EN_CURSO"].includes(String(s.estado))).length;
        const completadas = salidas.filter((s) => String(s.estado) === "FINALIZADA").length;
        return {
            proximasSalidas: pendientes,
            toursAsignados: tours.length,
            salidasPendientes: pendientes,
            salidasCompletadas: completadas,
            totalParticipantes: allParticipants.length,
        };
    }, [salidas, tours, allParticipants]);

    const handleChangeSalidaStatus = async (salida, nuevoEstado) => {
        const estadoActual = String(salida.estado || "").toUpperCase();
        if (nuevoEstado === "EN_CURSO" && !["PROGRAMADA", "DISPONIBLE", "COMPLETA"].includes(estadoActual)) {
            toast.error("Esta salida no se puede iniciar desde su estado actual.");
            return;
        }
        if (nuevoEstado === "FINALIZADA" && estadoActual !== "EN_CURSO") {
            toast.error("Debes iniciar la salida antes de poder finalizarla.");
            return;
        }
        try {
            let updated = null;
            if (isApiConfigured) {
                updated = await api.patch(`/guia/salidas/${salida.id_salida}/estado`, { estado: nuevoEstado });
            }
            setSalidas((prev) =>
                prev.map((s) =>
                    Number(s.id_salida) === Number(salida.id_salida)
                        ? { ...s, ...(updated && typeof updated === "object" ? updated : {}), estado: nuevoEstado }
                        : s
                )
            );
            toast.success(
                nuevoEstado === "EN_CURSO"
                    ? `Salida #${salida.id_salida} iniciada (EN CURSO).`
                    : `Salida #${salida.id_salida} finalizada correctamente.`
            );
        } catch (err) {
            toast.error(err?.message || "No se pudo actualizar el estado de la salida.");
        }
    };

    const handleToggleAsistencia = async (participant, nextValue) => {
        try {
            const numericId = Number(participant.id_participante);
            if (isApiConfigured && Number.isFinite(numericId) && numericId > 0) {
                await api.patch(`/guia/participantes/${numericId}/asistencia`, {
                    asistio: nextValue,
                });
            }
            setReservas((prev) =>
                prev.map((r) => ({
                    ...r,
                    participantes: (r.participantes ?? []).map((p) =>
                        String(p.id_participante) === String(participant.id_participante) ? { ...p, asistio: nextValue } : p
                    ),
                }))
            );
            toast.success(nextValue ? "Asistencia confirmada" : "Asistencia desmarcada");
        } catch (err) {
            toast.error(err?.message || "No se pudo registrar la asistencia.");
        }
    };

    const handleCheckinByCode = async (rawInput) => {
        const code = String(rawInput ?? checkinCode).trim();
        if (!code) {
            toast.error("Ingresa o escanea un código de reserva (ej: RES-2026-0001).");
            return;
        }
        setCheckinLoading(true);
        try {
            if (isApiConfigured) {
                const result = await api.post("/guia/checkin-codigo", { codigo: code });
                setLastCheckinResult(result);
                setCheckinCode("");
                setReservas((prev) =>
                    prev.map((r) =>
                        Number(r.id_reserva) === Number(result.id_reserva)
                            ? { ...r, participantes: result.participantes ?? r.participantes }
                            : r
                    )
                );
                toast.success(
                    `Check-in confirmado para ${result.codigo_reserva} (${result.participantes?.length ?? 1} participante(s)).`
                );
            } else {
                toast.success(`Check-in validado para ${code}`);
                setCheckinCode("");
            }
        } catch (err) {
            toast.error(err?.message || "No se pudo validar el código de abordaje.");
        } finally {
            setCheckinLoading(false);
        }
    };

    useEffect(() => {
        if (!scannerOpen) {
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
            return undefined;
        }
        let cancelled = false;
        let rafId = null;
        setScannerError("");

        const startScanner = async () => {
            if (typeof window === "undefined" || !navigator.mediaDevices?.getUserMedia) {
                setScannerError("Tu navegador no permite acceso a la cámara. Puedes escribir o pegar el código manualmente.");
                return;
            }
            if (!("BarcodeDetector" in window)) {
                setScannerError("El escaneo directo por cámara no está disponible en este navegador. Ingresa el código manualmente (ej: RES-2026-0011).");
                return;
            }
            try {
                const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                if (cancelled) {
                    stream.getTracks().forEach((t) => t.stop());
                    return;
                }
                streamRef.current = stream;
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    await videoRef.current.play();
                }
                const detector = new window.BarcodeDetector({ formats: ["qr_code"] });
                const tick = async () => {
                    if (cancelled) return;
                    try {
                        if (videoRef.current && videoRef.current.readyState >= 2) {
                            const codes = await detector.detect(videoRef.current);
                            const rawValue = codes?.[0]?.rawValue;
                            if (rawValue) {
                                setScannerOpen(false);
                                setCheckinCode(rawValue);
                                void handleCheckinByCode(rawValue);
                                return;
                            }
                        }
                    } catch {
                        // continue scanning
                    }
                    rafId = requestAnimationFrame(tick);
                };
                rafId = requestAnimationFrame(tick);
            } catch {
                setScannerError("No se pudo abrir la cámara. Verifica permisos o ingresa el código manualmente.");
            }
        };

        void startScanner();
        return () => {
            cancelled = true;
            if (rafId) cancelAnimationFrame(rafId);
            if (streamRef.current) {
                streamRef.current.getTracks().forEach((t) => t.stop());
                streamRef.current = null;
            }
        };
    }, [scannerOpen]);

    const handleCreateNovedad = async () => {
        if (novedadModal.descripcion.trim().length < 5) {
            toast.error("Describe la novedad con al menos 5 caracteres.");
            return;
        }
        try {
            if (isApiConfigured && novedadModal.id_salida) {
                const created = await api.post(`/guia/salidas/${novedadModal.id_salida}/novedades`, {
                    tipo: novedadModal.tipo,
                    descripcion: novedadModal.descripcion.trim(),
                });
                setNovedades((prev) => [created, ...prev]);
            } else {
                setNovedades((prev) => [
                    {
                        id_novedad: Date.now(),
                        id_salida: novedadModal.id_salida,
                        tipo: novedadModal.tipo,
                        descripcion: novedadModal.descripcion.trim(),
                        fecha_reporte: new Date().toISOString().slice(0, 16).replace("T", " "),
                    },
                    ...prev,
                ]);
            }
            setNovedadModal({ open: false, id_salida: null, tipo: "OPERATIVA", descripcion: "" });
            toast.success("Novedad registrada correctamente.");
        } catch (err) {
            toast.error(err?.message || "No se pudo reportar la novedad.");
        }
    };

    const handleSaveProfile = async (e) => {
        e.preventDefault();
        try {
            if (isApiConfigured && guideProfile?.id_guia) {
                await api.put(`/guides/${guideProfile.id_guia}`, {
                    ...guideProfile,
                    telefono: profileForm.telefono,
                    direccion: profileForm.direccion,
                    biografia: profileForm.biografia,
                });
            }
            toast.success("Perfil operativo actualizado correctamente.");
        } catch (err) {
            toast.error(err?.message || "No se pudo actualizar el perfil.");
        }
    };

    const displayName = [user?.nombre, user?.apellido].filter(Boolean).join(" ") || "Guía Turístico";
    const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();

    return (
        <div className="min-h-screen bg-background flex overflow-x-hidden">
            {/* Backdrop móvil */}
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px] md:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                    aria-hidden="true"
                />
            )}

            {/* Menú lateral exclusivo del Guía */}
            <aside
                className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-border bg-card flex flex-col shrink-0 transition-transform duration-300 md:static md:translate-x-0 ${
                    mobileMenuOpen ? "translate-x-0 shadow-2xl md:shadow-none" : "-translate-x-full pointer-events-none md:pointer-events-auto"
                }`}
            >
                <div className="p-4 border-b border-border flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Compass className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <span className="font-bold text-base block leading-tight truncate">ArteTours</span>
                            <span className="text-[11px] font-semibold text-emerald-600 uppercase tracking-wider truncate block">
                                Panel Guía Turístico
                            </span>
                        </div>
                    </div>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="md:hidden h-8 w-8 p-0 shrink-0"
                        onClick={() => setMobileMenuOpen(false)}
                        aria-label="Cerrar menú"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>

                <nav className="flex-1 p-3 sm:p-4 space-y-1.5 overflow-y-auto">
                    {GUIDE_NAV_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeSection === item.key;
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={() => {
                                    navigate(item.href);
                                    setMobileMenuOpen(false);
                                }}
                                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                                    isActive
                                        ? "bg-emerald-600 text-white shadow-sm"
                                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                                }`}
                            >
                                <Icon className="h-4 w-4 shrink-0" />
                                <span className="truncate">{item.label}</span>
                            </button>
                        );
                    })}
                </nav>

                <div className="p-3 sm:p-4 border-t border-border">
                    <button
                        type="button"
                        onClick={() => void authServices.logout()}
                        className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-destructive hover:bg-destructive/10 transition-all w-full"
                    >
                        <LogOut className="h-4 w-4" />
                        <span>Cerrar Sesión</span>
                    </button>
                </div>
            </aside>

            {/* Contenido principal del Guía */}
            <div className="flex-1 flex flex-col min-w-0">
                <header className="sticky top-0 z-20 border-b border-border bg-card/85 backdrop-blur-sm px-3 py-2.5 sm:px-6 sm:py-3.5 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            className="md:hidden h-8 w-8 p-0 shrink-0"
                            onClick={() => setMobileMenuOpen(true)}
                            aria-label="Abrir menú"
                        >
                            <Menu className="h-5 w-5" />
                        </Button>
                        <div className="min-w-0">
                            <h1 className="text-base sm:text-lg font-bold truncate">
                                {GUIDE_NAV_ITEMS.find((i) => i.key === activeSection)?.label || "Panel del Guía"}
                            </h1>
                            <p className="hidden sm:block text-xs text-muted-foreground truncate">
                                Módulo operativo exclusivo para guías autorizados · Sin acceso financiero ni administrativo
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-3 shrink-0">
                        <Button variant="ghost" size="sm" className="h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 p-0" onClick={toggleDarkMode} aria-label="Cambiar modo nocturno" title={darkMode ? "Modo claro" : "Modo nocturno"}>
                            {darkMode ? <Sun className="h-4 w-4 sm:h-5 sm:w-5" /> : <Moon className="h-4 w-4 sm:h-5 sm:w-5" />}
                        </Button>
                        <NotificationsBell />
                        <Badge variant="outline" className="hidden sm:inline-flex border-emerald-500/40 bg-emerald-500/10 text-emerald-700">
                            ROL: GUÍA TURÍSTICO
                        </Badge>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="gap-2">
                                    <Avatar className="h-8 w-8">
                                        {user?.foto_url ? <AvatarImage src={user.foto_url} alt={displayName} /> : null}
                                        <AvatarFallback className="bg-emerald-600 text-white">{initials}</AvatarFallback>
                                    </Avatar>
                                    <span className="hidden md:inline text-sm">{displayName}</span>
                                    <ChevronDown className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60">
                                <DropdownMenuLabel className="space-y-0.5">
                                    <p className="text-sm font-semibold">{displayName}</p>
                                    <p className="text-xs text-muted-foreground font-normal">{user?.correo || ""}</p>
                                    <p className="text-[11px] font-medium text-emerald-600 mt-1">Rol activo: GUÍA TURÍSTICO</p>
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => navigate("/guia/perfil")}>
                                    Mi Perfil Operativo
                                </DropdownMenuItem>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem className="text-destructive" onClick={() => void authServices.logout()}>
                                    Cerrar Sesión
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    </div>
                </header>

                <main className="p-3 sm:p-6 space-y-4 sm:space-y-6 flex-1 overflow-y-auto min-w-0">
                    {activeSection === "dashboard" && (
                        <>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                                <Card>
                                    <CardContent className="pt-5">
                                        <p className="text-xs text-muted-foreground">Próximas Salidas</p>
                                        <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.proximasSalidas}</p>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="pt-5">
                                        <p className="text-xs text-muted-foreground">Tours Asignados</p>
                                        <p className="text-2xl font-bold mt-1">{stats.toursAsignados}</p>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="pt-5">
                                        <p className="text-xs text-muted-foreground">Salidas Pendientes</p>
                                        <p className="text-2xl font-bold text-amber-600 mt-1">{stats.salidasPendientes}</p>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="pt-5">
                                        <p className="text-xs text-muted-foreground">Salidas Completadas</p>
                                        <p className="text-2xl font-bold text-primary mt-1">{stats.salidasCompletadas}</p>
                                    </CardContent>
                                </Card>
                                <Card>
                                    <CardContent className="pt-5">
                                        <p className="text-xs text-muted-foreground">Participantes Asignados</p>
                                        <p className="text-2xl font-bold mt-1">{stats.totalParticipantes}</p>
                                    </CardContent>
                                </Card>
                            </div>

                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base">Calendario de Próximas Salidas</CardTitle>
                                        <CardDescription>Recorridos programados bajo tu conducción</CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                        {salidas.length === 0 ? (
                                            <p className="text-sm text-muted-foreground">No tienes salidas asignadas actualmente.</p>
                                        ) : (
                                            salidas.slice(0, 6).map((s) => (
                                                <div key={s.id_salida} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                                                    <div>
                                                        <p className="font-semibold">{s.tour_nombre || `Tour #${s.id_tour}`}</p>
                                                        <p className="text-xs text-muted-foreground">
                                                            Fecha: {String(s.fecha_salida || "").slice(0, 10)} · Hora: {String(s.hora_salida || "09:00").slice(0, 5)}
                                                        </p>
                                                    </div>
                                                    <Badge variant="outline">{s.estado}</Badge>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>

                                <Card>
                                    <CardHeader>
                                        <CardTitle className="text-base flex items-center gap-2">
                                            <Bell className="h-4 w-4 text-emerald-600" />
                                            Bitácora de Novedades Reportadas
                                        </CardTitle>
                                        <CardDescription>Inconvenientes o reportes operativos enviados</CardDescription>
                                    </CardHeader>
                                    <CardContent className="space-y-3">
                                        {novedades.length === 0 ? (
                                            <p className="text-sm text-muted-foreground">Sin novedades operativas reportadas.</p>
                                        ) : (
                                            novedades.slice(0, 5).map((n) => (
                                                <div key={n.id_novedad} className="rounded-lg border p-3 text-sm space-y-1">
                                                    <div className="flex items-center justify-between">
                                                        <span className="font-semibold">Salida #{n.id_salida} · {n.tipo}</span>
                                                        <span className="text-xs text-muted-foreground">{n.fecha_reporte}</span>
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">{n.descripcion}</p>
                                                </div>
                                            ))
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        </>
                    )}

                    {activeSection === "mis-tours" && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Mis Tours Asignados (Solo Consulta)</CardTitle>
                                <CardDescription>
                                    Consulta descripción, recorrido, punto de encuentro, destino, duración y recomendaciones. El guía no puede crear, editar ni cambiar precios de los tours.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {toursPagination.paginatedItems.map((t) => (
                                        <div key={t.id_tour} className="rounded-xl border p-4 space-y-3 bg-card flex flex-col justify-between">
                                            <div className="space-y-1.5">
                                                <div className="flex items-center justify-between">
                                                    <Badge variant="secondary">{t.dificultad || "General"}</Badge>
                                                    <span className="text-xs text-muted-foreground">{t.duracion_horas || 3} horas</span>
                                                </div>
                                                <h3 className="font-bold text-base">{t.nombre}</h3>
                                                <p className="text-xs text-muted-foreground line-clamp-2">{t.descripcion || "Sin descripción."}</p>
                                                <p className="text-xs"><span className="font-semibold">Punto de encuentro:</span> {t.punto_encuentro || "Por confirmar"}</p>
                                                <p className="text-xs"><span className="font-semibold">Destino:</span> {t.destino || "Medellín"}</p>
                                            </div>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                className="w-full mt-3"
                                                onClick={() =>
                                                    setDetailModal({
                                                        open: true,
                                                        title: `Detalle del Tour: ${t.nombre}`,
                                                        lines: [
                                                            { label: "Nombre del tour", value: t.nombre },
                                                            { label: "Duración", value: `${t.duracion_horas || 3} horas` },
                                                            { label: "Dificultad", value: t.dificultad || "—" },
                                                            { label: "Punto de encuentro", value: t.punto_encuentro || "—" },
                                                            { label: "Destino", value: t.destino || "—" },
                                                            { label: "Descripción", value: t.descripcion || "—" },
                                                            { label: "Incluye", value: t.incluye || "—" },
                                                            { label: "No incluye", value: t.no_incluye || "—" },
                                                            { label: "Recomendaciones", value: t.recomendaciones || "—" },
                                                        ],
                                                    })
                                                }
                                            >
                                                <Eye className="h-4 w-4 mr-1.5" />
                                                Ver detalle en texto
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                                <TablePagination
                                    currentPage={toursPagination.currentPage}
                                    totalPages={toursPagination.totalPages}
                                    totalItems={toursPagination.totalItems}
                                    itemsPerPage={toursPagination.itemsPerPage}
                                    onPageChange={toursPagination.goToPage}
                                    onItemsPerPageChange={toursPagination.setItemsPerPage}
                                    itemsLabel="tours"
                                />
                            </CardContent>
                        </Card>
                    )}

                    {activeSection === "mis-salidas" && (
                        <Card>
                            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <CardTitle>Mis Salidas Asignadas</CardTitle>
                                    <CardDescription>
                                        Gestiona el estado operativo de tus salidas (iniciar o finalizar recorrido) y reporta novedades.
                                    </CardDescription>
                                </div>
                                <div className="inline-flex rounded-lg border bg-muted/30 p-0.5 self-start sm:self-center">
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={salidasViewMode === "list" ? "default" : "ghost"}
                                        className="h-8 px-2.5 text-xs gap-1"
                                        onClick={() => setSalidasViewMode("list")}
                                    >
                                        <List className="h-3.5 w-3.5" />
                                        Lista
                                    </Button>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={salidasViewMode === "calendar" ? "default" : "ghost"}
                                        className="h-8 px-2.5 text-xs gap-1"
                                        onClick={() => setSalidasViewMode("calendar")}
                                    >
                                        <Calendar className="h-3.5 w-3.5" />
                                        Calendario
                                    </Button>
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {salidasViewMode === "calendar" ? (
                                    <DeparturesCalendarView
                                        departures={salidas}
                                        onSelectDeparture={(s) =>
                                            setDetailModal({
                                                open: true,
                                                title: `Detalle de Salida #${s.id_salida}`,
                                                lines: [
                                                    { label: "Tour", value: s.tour_nombre || `Tour #${s.id_tour}` },
                                                    { label: "Fecha", value: String(s.fecha_salida || "").slice(0, 10) },
                                                    { label: "Hora", value: String(s.hora_salida || "09:00").slice(0, 5) },
                                                    { label: "Cupos", value: `${s.cupos_disponibles}/${s.cupo_maximo} disponibles` },
                                                    { label: "Estado", value: s.estado || "PROGRAMADA" },
                                                ],
                                            })
                                        }
                                    />
                                ) : salidasPagination.paginatedItems.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No tienes salidas asignadas.</p>
                                ) : (
                                    salidasPagination.paginatedItems.map((s) => {
                                        const estadoUpper = String(s.estado || "").toUpperCase();
                                        const canStart = ["PROGRAMADA", "DISPONIBLE", "COMPLETA"].includes(estadoUpper);
                                        const canFinish = estadoUpper === "EN_CURSO";
                                        const canReport = estadoUpper !== "CANCELADA";
                                        const salidaNovedades = novedades.filter((n) => Number(n.id_salida) === Number(s.id_salida));
                                        return (
                                        <div key={s.id_salida} className="rounded-xl border p-4 space-y-3">
                                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                            <div className="space-y-1 text-sm">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-bold text-base">
                                                        Salida #{s.id_salida} — {s.tour_nombre || `Tour #${s.id_tour}`}
                                                    </span>
                                                    <Badge
                                                        variant={estadoUpper === "EN_CURSO" ? "default" : estadoUpper === "CANCELADA" ? "destructive" : "outline"}
                                                    >
                                                        {estadoUpper === "EN_CURSO" ? "EN CURSO" : s.estado}
                                                    </Badge>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    Fecha: {String(s.fecha_salida || "").slice(0, 10)} · Hora salida: {String(s.hora_salida || "09:00").slice(0, 5)} · Cupos disp.: {s.cupos_disponibles}/{s.cupo_maximo}
                                                </p>
                                                {s.observaciones && <p className="text-xs text-muted-foreground">Notas: {s.observaciones}</p>}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setDetailModal({
                                                            open: true,
                                                            title: `Detalle de Salida #${s.id_salida}`,
                                                            lines: [
                                                                { label: "Tour", value: s.tour_nombre || `Tour #${s.id_tour}` },
                                                                { label: "Fecha", value: String(s.fecha_salida || "").slice(0, 10) },
                                                                { label: "Hora de salida", value: String(s.hora_salida || "09:00").slice(0, 5) },
                                                                { label: "Hora de finalización", value: s.hora_finalizacion || "—" },
                                                                { label: "Estado operativo", value: estadoUpper === "EN_CURSO" ? "EN CURSO" : s.estado },
                                                                { label: "Cupos disponibles / máximo", value: `${s.cupos_disponibles} / ${s.cupo_maximo}` },
                                                                { label: "Novedades reportadas", value: String(salidaNovedades.length) },
                                                                { label: "Observaciones", value: s.observaciones || "Sin observaciones" },
                                                            ],
                                                        })
                                                    }
                                                >
                                                    <Eye className="h-4 w-4 mr-1" />
                                                    Detalle
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={!canStart}
                                                    title={canStart ? "Iniciar recorrido" : "Solo se puede iniciar una salida programada o disponible"}
                                                    className="border-emerald-600 text-emerald-700 hover:bg-emerald-50 disabled:opacity-45"
                                                    onClick={() => handleChangeSalidaStatus(s, "EN_CURSO")}
                                                >
                                                    <Play className="h-3.5 w-3.5 mr-1" />
                                                    Iniciar Salida
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={!canFinish}
                                                    title={canFinish ? "Finalizar recorrido" : "Primero debes iniciar la salida antes de finalizarla"}
                                                    className="border-primary text-primary hover:bg-primary/10 disabled:opacity-45"
                                                    onClick={() => handleChangeSalidaStatus(s, "FINALIZADA")}
                                                >
                                                    <Flag className="h-3.5 w-3.5 mr-1" />
                                                    Finalizar Salida
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    disabled={!canReport}
                                                    className="border-amber-500 text-amber-700 disabled:opacity-45"
                                                    onClick={() =>
                                                        setNovedadModal({
                                                            open: true,
                                                            id_salida: s.id_salida,
                                                            tipo: "OPERATIVA",
                                                            descripcion: "",
                                                        })
                                                    }
                                                >
                                                    <AlertTriangle className="h-3.5 w-3.5 mr-1" />
                                                    Reportar Novedad
                                                </Button>
                                            </div>
                                            </div>
                                            {salidaNovedades.length > 0 && (
                                                <div className="border-t pt-2.5 space-y-1.5">
                                                    <p className="text-xs font-semibold text-muted-foreground">
                                                        Novedades reportadas ({salidaNovedades.length})
                                                    </p>
                                                    {salidaNovedades.slice(0, 3).map((nov) => (
                                                        <div key={nov.id_novedad} className="text-xs rounded-md bg-amber-500/10 border border-amber-500/20 px-2.5 py-1.5 flex items-start justify-between gap-2">
                                                            <span>
                                                                <strong className="uppercase">{nov.tipo || "OPERATIVA"}:</strong> {nov.descripcion}
                                                            </span>
                                                            <span className="text-muted-foreground shrink-0">{nov.fecha_reporte}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        );
                                    })
                                )}
                                {salidasViewMode === "list" && (
                                    <TablePagination
                                        currentPage={salidasPagination.currentPage}
                                        totalPages={salidasPagination.totalPages}
                                        totalItems={salidasPagination.totalItems}
                                        itemsPerPage={salidasPagination.itemsPerPage}
                                        onPageChange={salidasPagination.goToPage}
                                        onItemsPerPageChange={salidasPagination.setItemsPerPage}
                                        itemsLabel="salidas"
                                    />
                                )}
                            </CardContent>
                        </Card>
                    )}

                    {activeSection === "participantes" && (
                        <Card>
                            <CardHeader className="space-y-3">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                                    <div>
                                        <CardTitle>Lista de Participantes y Check-in QR</CardTitle>
                                        <CardDescription>
                                            Valida el pase digital con código QR o marca la asistencia de cada turista en tus salidas asignadas.
                                        </CardDescription>
                                    </div>
                                    <Badge variant="outline" className="self-start sm:self-center text-xs px-3 py-1 border-emerald-500/40 bg-emerald-50 text-emerald-800">
                                        Asistencia: {attendanceSummary.confirmed} / {attendanceSummary.total} ({attendanceSummary.percent}%)
                                    </Badge>
                                </div>

                                {/* Barra de progreso de asistencia */}
                                {attendanceSummary.total > 0 && (
                                    <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
                                        <div
                                            className="h-full bg-emerald-600 transition-all duration-300"
                                            style={{ width: `${attendanceSummary.percent}%` }}
                                        />
                                    </div>
                                )}

                                {/* Panel rápido de validación por código / QR y filtro por salida */}
                                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3.5">
                                    <form
                                        onSubmit={(e) => {
                                            e.preventDefault();
                                            void handleCheckinByCode();
                                        }}
                                        className="lg:col-span-7 flex flex-col sm:flex-row gap-2"
                                    >
                                        <div className="relative flex-1 min-w-0">
                                            <QrCode className="h-4 w-4 text-emerald-700 absolute left-3 top-1/2 -translate-y-1/2" />
                                            <Input
                                                value={checkinCode}
                                                onChange={(e) => setCheckinCode(e.target.value)}
                                                placeholder="Código de reserva o QR (ej: RES-2026-0011)"
                                                className="pl-9 bg-background"
                                            />
                                        </div>
                                        <div className="flex gap-2 shrink-0">
                                            <Button
                                                type="submit"
                                                size="sm"
                                                disabled={checkinLoading || !checkinCode.trim()}
                                                className="bg-emerald-600 hover:bg-emerald-700 text-white h-9"
                                            >
                                                <CheckCircle2 className="h-4 w-4 mr-1.5" />
                                                {checkinLoading ? "Validando..." : "Check-in"}
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                className="h-9 bg-background"
                                                onClick={() => setScannerOpen(true)}
                                                title="Escanear código QR con cámara"
                                            >
                                                <Camera className="h-4 w-4 mr-1" />
                                                Escanear
                                            </Button>
                                        </div>
                                    </form>
                                    <div className="lg:col-span-5">
                                        <Select value={selectedSalidaFilter} onValueChange={setSelectedSalidaFilter}>
                                            <SelectTrigger className="bg-background">
                                                <SelectValue placeholder="Filtrar por salida" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Todas mis salidas ({allParticipants.length} participantes)</SelectItem>
                                                {salidas.map((s) => (
                                                    <SelectItem key={s.id_salida} value={String(s.id_salida)}>
                                                        Salida #{s.id_salida} · {s.tour_nombre || "Tour"} ({String(s.fecha_salida || "").slice(0, 10)})
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Resultado del último check-in QR */}
                                {lastCheckinResult && (
                                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-50/90 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                        <div className="space-y-0.5">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
                                                <span className="font-bold text-emerald-900">
                                                    Check-in verificado · {lastCheckinResult.codigo_reserva}
                                                </span>
                                                <Badge
                                                    className={
                                                        lastCheckinResult.pagado
                                                            ? "bg-emerald-600 text-white text-[10px]"
                                                            : "bg-amber-500 text-white text-[10px]"
                                                    }
                                                >
                                                    {lastCheckinResult.pagado
                                                        ? "PAGADO 100%"
                                                        : `Saldo pendiente: $${Number(lastCheckinResult.saldo || 0).toLocaleString("es-CO")}`}
                                                </Badge>
                                            </div>
                                            <p className="text-emerald-800">
                                                Titular: <strong>{lastCheckinResult.turista_nombre}</strong> · Tour: {lastCheckinResult.tour_nombre} ({lastCheckinResult.fecha_salida} {lastCheckinResult.hora_salida}) · {lastCheckinResult.participantes?.length ?? 1} asistente(s) marcado(s)
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            className="h-7 w-7 p-0 shrink-0 text-emerald-800"
                                            onClick={() => setLastCheckinResult(null)}
                                        >
                                            <X className="h-3.5 w-3.5" />
                                        </Button>
                                    </div>
                                )}
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {participantsPagination.paginatedItems.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">No hay participantes registrados en tus salidas asignadas.</p>
                                ) : (
                                    participantsPagination.paginatedItems.map((p, idx) => (
                                        <div key={p.id_participante ?? idx} className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                            <div className="space-y-0.5 text-sm">
                                                <p className="font-semibold">
                                                    {[p.nombres, p.apellidos].filter(Boolean).join(" ")}
                                                    {p.es_titular && <Badge variant="secondary" className="ml-2 text-[10px]">Titular</Badge>}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Documento: {p.tipo_documento || "DOC"} {p.numero_documento || "—"} · Reserva: {p.codigo_reserva}
                                                </p>
                                                <p className="text-xs text-muted-foreground">
                                                    Tour: {p.tour_nombre} · Fecha: {p.fecha_salida}
                                                </p>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                                                    <Switch
                                                        checked={Boolean(p.asistio)}
                                                        onCheckedChange={(checked) => handleToggleAsistencia(p, checked)}
                                                    />
                                                    <span>{p.asistio ? "Asistió" : "Pendiente"}</span>
                                                </label>
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    onClick={() =>
                                                        setDetailModal({
                                                            open: true,
                                                            title: "Detalle del Participante",
                                                            lines: [
                                                                { label: "Nombre completo", value: [p.nombres, p.apellidos].filter(Boolean).join(" ") },
                                                                { label: "Documento", value: `${p.tipo_documento || "DOC"} ${p.numero_documento || "—"}` },
                                                                { label: "Nacionalidad", value: p.nacionalidad || "Colombia" },
                                                                { label: "Código de reserva", value: p.codigo_reserva },
                                                                { label: "Tour y fecha", value: `${p.tour_nombre} (${p.fecha_salida})` },
                                                                { label: "Estado de asistencia", value: p.asistio ? "Asistencia confirmada" : "Pendiente de confirmar" },
                                                            ],
                                                        })
                                                    }
                                                >
                                                    <Eye className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    ))
                                )}
                                <TablePagination
                                    currentPage={participantsPagination.currentPage}
                                    totalPages={participantsPagination.totalPages}
                                    totalItems={participantsPagination.totalItems}
                                    itemsPerPage={participantsPagination.itemsPerPage}
                                    onPageChange={participantsPagination.goToPage}
                                    onItemsPerPageChange={participantsPagination.setItemsPerPage}
                                    itemsLabel="participantes"
                                />
                            </CardContent>
                        </Card>
                    )}

                    {activeSection === "perfil" && (
                        <Card className="max-w-2xl">
                            <CardHeader>
                                <CardTitle>Mi Perfil Operativo de Guía</CardTitle>
                                <CardDescription>
                                    Actualiza tu información de contacto y biografía profesional. El rol y estado de aprobación son administrados por la empresa.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form onSubmit={handleSaveProfile} className="space-y-4 text-sm">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border bg-muted/20 p-3.5">
                                        <p><span className="font-semibold">Nombre:</span> {displayName}</p>
                                        <p><span className="font-semibold">Correo:</span> {user?.correo || "—"}</p>
                                        <p><span className="font-semibold">Rol asignado:</span> GUÍA TURÍSTICO</p>
                                        <p><span className="font-semibold">Estado aprobación:</span> {guideProfile?.estado_aprobacion || "APROBADO"}</p>
                                    </div>

                                    <div className="space-y-1.5">
                                        <label className="font-medium">Teléfono de contacto</label>
                                        <PhoneInput
                                            value={profileForm.telefono}
                                            onChange={(val) => setProfileForm((prev) => ({ ...prev, telefono: val }))}
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="font-medium">Dirección de residencia</label>
                                        <Input
                                            value={profileForm.direccion}
                                            onChange={(e) => setProfileForm((prev) => ({ ...prev, direccion: e.target.value }))}
                                            placeholder="Calle 10 # 40-20, Medellín"
                                        />
                                    </div>
                                    <div className="space-y-1.5">
                                        <label className="font-medium">Biografía y experiencia profesional</label>
                                        <Textarea
                                            rows={3}
                                            value={profileForm.biografia}
                                            onChange={(e) => setProfileForm((prev) => ({ ...prev, biografia: e.target.value }))}
                                            placeholder="Describe tu experiencia guiando recorridos culturales..."
                                        />
                                    </div>

                                    <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700 text-white">
                                        Guardar Información Permitida
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}
                </main>
            </div>

            {/* Ventana flotante de detalle en solo texto */}
            <Dialog open={detailModal.open} onOpenChange={(open) => setDetailModal((prev) => ({ ...prev, open }))}>
                <DialogContent className="sm:max-w-[520px]">
                    <DialogHeader>
                        <DialogTitle>{detailModal.title}</DialogTitle>
                        <DialogDescription>Información detallada en solo texto</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                        {detailModal.lines.map((line, i) => (
                            <p key={i}>
                                <span className="font-semibold">{line.label}:</span> {line.value || "—"}
                            </p>
                        ))}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDetailModal({ open: false, title: "", lines: [] })}>
                            Cerrar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal para reportar novedad de salida */}
            <Dialog open={novedadModal.open} onOpenChange={(open) => setNovedadModal((prev) => ({ ...prev, open }))}>
                <DialogContent className="sm:max-w-[480px]">
                    <DialogHeader>
                        <DialogTitle>Reportar Novedad — Salida #{novedadModal.id_salida}</DialogTitle>
                        <DialogDescription>Registra cualquier novedad o inconveniente ocurrido durante el recorrido</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2 text-sm">
                        <div className="space-y-1">
                            <label className="font-medium">Tipo de novedad *</label>
                            <Select
                                value={novedadModal.tipo}
                                onValueChange={(value) => setNovedadModal((prev) => ({ ...prev, tipo: value }))}
                            >
                                <SelectTrigger>
                                    <SelectValue placeholder="Seleccione tipo" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="OPERATIVA">Operativa / Logística</SelectItem>
                                    <SelectItem value="CLIMA">Clima / Condiciones ambientales</SelectItem>
                                    <SelectItem value="SEGURIDAD">Seguridad / Emergencia</SelectItem>
                                    <SelectItem value="PARTICIPANTE">Novedad con participante</SelectItem>
                                    <SelectItem value="OTRA">Otra</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1">
                            <label className="font-medium">Descripción de la novedad *</label>
                            <Textarea
                                rows={3}
                                value={novedadModal.descripcion}
                                onChange={(e) => setNovedadModal((prev) => ({ ...prev, descripcion: e.target.value }))}
                                placeholder="Describe el retraso, novedad climática o asistencia requerida (mín. 5 caracteres)..."
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setNovedadModal({ open: false, id_salida: null, tipo: "OPERATIVA", descripcion: "" })}>
                            Cancelar
                        </Button>
                        <Button onClick={handleCreateNovedad}>Guardar Novedad</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* Modal de escáner QR por cámara */}
            <Dialog open={scannerOpen} onOpenChange={setScannerOpen}>
                <DialogContent className="sm:max-w-[440px]">
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <QrCode className="h-5 w-5 text-emerald-600" />
                            Escanear Pase de Abordaje QR
                        </DialogTitle>
                        <DialogDescription>
                            Apunta la cámara al código QR del turista para registrar el check-in automáticamente.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-3 py-2">
                        {scannerError ? (
                            <div className="rounded-lg border border-amber-500/40 bg-amber-50 p-3 text-xs text-amber-800">
                                {scannerError}
                            </div>
                        ) : (
                            <div className="relative rounded-xl overflow-hidden bg-black aspect-video flex items-center justify-center">
                                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                                <div className="pointer-events-none absolute inset-0 border-2 border-emerald-400/70 m-6 rounded-lg" />
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => setScannerOpen(false)}>
                            Cerrar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
