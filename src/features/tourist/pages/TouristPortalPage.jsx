import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
    Compass,
    CalendarPlus,
    CalendarCheck,
    CreditCard,
    UserCircle,
    LogOut,
    Search,
    Eye,
    Clock,
    Users,
    MapPin,
    ShieldCheck,
    UserCheck,
    ChevronDown,
    XCircle,
    Plus,
    Trash2,
    Upload,
    FileText,
    CheckCircle2,
    ExternalLink,
    QrCode,
    Star,
    Printer,
    Moon,
    Sun,
    Menu,
    X,
} from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Input } from "@/shared/components/ui/input";
import { PhoneInput } from "@/shared/components/PhoneInput";
import { Textarea } from "@/shared/components/ui/textarea";
import { Badge } from "@/shared/components/ui/badge";
import { TablePagination } from "@/features/admin/components/TablePagination";
import { usePagination } from "@/features/admin/hooks/usePagination";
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
import { FormStepIndicator } from "@/shared/components/ui/form-step-indicator";
import { ImageWithFallback } from "@/shared/components/figma/ImageWithFallback";
import { toast } from "sonner";
import { api, isApiConfigured } from "@/shared/lib/api";
import { useAuth } from "@/features/auth/AuthProvider";
import { authServices } from "@/features/auth/authServices";
import { getTourImageUrl, mockCategoriasTour, mockSalidasTour, mockTours } from "@/features/admin/tours/tourServices";
import { mockReservas } from "@/features/admin/reservas/bookingServices";
import { TIPO_DOCUMENTO_OPTIONS } from "@/shared/constants/dbEnums";
import { PaidTourBanner, PaidTourCelebrationModal } from "../components/PaidTourCelebration";
import { NotificationsBell } from "@/shared/components/NotificationsBell";
import { TourRouteMiniMap } from "@/shared/components/TourRouteMiniMap";
import { WhatsAppFloatingButton } from "@/shared/components/WhatsAppFloatingButton";
import { openPrintablePaymentReceipt } from "@/shared/lib/paymentReceiptPdf";
import { useDarkMode } from "@/shared/hooks/useDarkMode";

const TOURIST_NAV_ITEMS = [
    { key: "inicio", label: "Explorar Tours", href: "/turista/inicio", icon: Compass },
    { key: "reservas", label: "Nueva Reserva", href: "/turista/reservas", icon: CalendarPlus },
    { key: "mis-reservas", label: "Mis Reservas e Historial", href: "/turista/mis-reservas", icon: CalendarCheck },
    { key: "pagos", label: "Mis Pagos y Saldos", href: "/turista/pagos", icon: CreditCard },
    { key: "perfil", label: "Mi Perfil", href: "/turista/perfil", icon: UserCircle },
];

const BOOKING_WIZARD_STEPS = [
    "Elegir tour y salida",
    "Cupos y participantes",
    "Confirmar reserva",
];

const INFANT_FEE_COP = 18000;
const ALLOWED_RECEIPT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const MAX_RECEIPT_SIZE_BYTES = 5 * 1024 * 1024;

function validateReceiptFile(file) {
    if (!file) return "Debes seleccionar un archivo de comprobante (JPG, PNG, WEBP o PDF).";
    const type = String(file.type || "").toLowerCase();
    const name = String(file.name || "").toLowerCase();
    const allowedExt = /\.(jpe?g|png|webp|pdf)$/.test(name);
    if (!ALLOWED_RECEIPT_TYPES.includes(type) && !allowedExt) {
        return "Formato no permitido. Solo se aceptan imágenes JPG, PNG, WEBP o archivos PDF.";
    }
    if (file.size <= 0) {
        return "El archivo seleccionado está vacío.";
    }
    if (file.size > MAX_RECEIPT_SIZE_BYTES) {
        return "El comprobante supera el tamaño máximo permitido de 5 MB.";
    }
    return "";
}

export function TouristPortalPage() {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { darkMode, toggleDarkMode } = useDarkMode();

    const activeSection = useMemo(() => {
        const path = location.pathname;
        if (path.includes("/mis-reservas")) return "mis-reservas";
        if (path.includes("/reservas")) return "reservas";
        if (path.includes("/pagos")) return "pagos";
        if (path.includes("/perfil")) return "perfil";
        return "inicio";
    }, [location.pathname]);

    const [tours, setTours] = useState([]);
    const [categories, setCategories] = useState([]);
    const [departures, setDepartures] = useState([]);
    const [myBookings, setMyBookings] = useState([]);
    const [myPayments, setMyPayments] = useState([]);
    const [paymentMethods, setPaymentMethods] = useState([]);
    const [myTourReviews, setMyTourReviews] = useState([]);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [detailModal, setDetailModal] = useState({ open: false, title: "", lines: [], tour: null });
    const [celebrationModal, setCelebrationModal] = useState({ open: false, data: null });
    const [reviewModal, setReviewModal] = useState({
        open: false,
        id_reserva: null,
        tour_nombre: "",
        codigo_reserva: "",
        calificacion_tour: 5,
        comentario_tour: "",
        calificacion_guia: 5,
        comentario_guia: "",
        submitting: false,
    });
    const [receiptModal, setReceiptModal] = useState({
        open: false,
        id_reserva: null,
        codigo_reserva: "",
        tour_nombre: "",
        saldo: 0,
        id_metodo_pago: "4",
        monto: "",
        referencia: "",
        observaciones: "",
        file: null,
        fileError: "",
        submitting: false,
    });

    // Filtros catálogo
    const [searchTerm, setSearchTerm] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [maxPriceFilter, setMaxPriceFilter] = useState("");
    const [maxDurationFilter, setMaxDurationFilter] = useState("");

    // Estado de Nueva Reserva (Wizard 3 pasos)
    const [wizardStep, setWizardStep] = useState(0);
    const [bookingDraft, setBookingDraft] = useState({
        id_tour: "",
        id_salida: "",
        cantidad_adultos: 1,
        cantidad_ninos: 0,
        observaciones: "",
        participantes: [
            {
                tipo_documento: "CC",
                numero_documento: "",
                nombres: user?.nombre || "",
                apellidos: user?.apellido || "",
                es_titular: true,
            },
        ],
    });

    // Perfil turista
    const [profileForm, setProfileForm] = useState({
        nombre: user?.nombre || "",
        apellido: user?.apellido || "",
        telefono: user?.telefono || "",
        direccion: "",
        preferencias: "",
    });

    const loadTouristData = async () => {
        try {
            const currentUserId = Number(user?.id_usuario ?? 0);
            if (isApiConfigured) {
                const [toursRes, catsRes, depsRes, bookingsRes, paymentsRes, methodsRes, reviewsRes] = await Promise.all([
                    api.get("/tours").catch(() => mockTours),
                    api.get("/tour-categories").catch(() => mockCategoriasTour),
                    api.get("/departures").catch(() => mockSalidasTour),
                    api.get("/bookings").catch(() => []),
                    api.get("/turista/mis-pagos").catch(() => []),
                    api.get("/payment-methods").catch(() => []),
                    api.get("/turista/mis-resenas").catch(() => ({ tourReviews: [] })),
                ]);
                setTours(Array.isArray(toursRes) ? toursRes.filter((t) => (t.estado ?? "ACTIVO") === "ACTIVO") : mockTours);
                setCategories(Array.isArray(catsRes) ? catsRes : mockCategoriasTour);
                setDepartures(Array.isArray(depsRes) ? depsRes : mockSalidasTour);
                const ownBookings = Array.isArray(bookingsRes)
                    ? bookingsRes.filter((b) => !currentUserId || Number(b.id_turista) === currentUserId)
                    : [];
                setMyBookings(ownBookings);
                setMyPayments(Array.isArray(paymentsRes) ? paymentsRes : []);
                setPaymentMethods(Array.isArray(methodsRes) ? methodsRes : []);
                setMyTourReviews(Array.isArray(reviewsRes?.tourReviews) ? reviewsRes.tourReviews : []);
            } else {
                setTours(mockTours.filter((t) => (t.estado ?? "ACTIVO") === "ACTIVO"));
                setCategories(mockCategoriasTour);
                setDepartures(mockSalidasTour);
                setMyBookings(
                    currentUserId
                        ? mockReservas.filter((r) => Number(r.id_turista) === currentUserId)
                        : []
                );
            }
        } catch (err) {
            toast.error(err?.message || "No se pudo cargar el portal del turista.");
        }
    };

    const refreshBookingsAndPayments = async () => {
        if (!isApiConfigured) return;
        try {
            const currentUserId = Number(user?.id_usuario ?? 0);
            const [bookingsRes, paymentsRes, reviewsRes] = await Promise.all([
                api.get("/bookings").catch(() => null),
                api.get("/turista/mis-pagos").catch(() => null),
                api.get("/turista/mis-resenas").catch(() => null),
            ]);
            if (Array.isArray(bookingsRes)) {
                setMyBookings(
                    bookingsRes.filter((b) => !currentUserId || Number(b.id_turista) === currentUserId)
                );
            }
            if (Array.isArray(paymentsRes)) {
                setMyPayments(paymentsRes);
            }
            if (Array.isArray(reviewsRes?.tourReviews)) {
                setMyTourReviews(reviewsRes.tourReviews);
            }
        } catch {
            // Ignorar errores transitorios de sincronización en segundo plano
        }
    };

    useEffect(() => {
        void loadTouristData();
    }, [user?.id_usuario]);

    // Refrescar automáticamente pagos y reservas al cambiar de sección, volver a la pestaña o cada 15s
    useEffect(() => {
        if (!isApiConfigured || !user?.id_usuario) return;
        if (activeSection === "mis-reservas" || activeSection === "pagos") {
            void refreshBookingsAndPayments();
        }
        const handleFocusOrVisible = () => {
            if (document.visibilityState === "visible") {
                void refreshBookingsAndPayments();
            }
        };
        window.addEventListener("focus", handleFocusOrVisible);
        document.addEventListener("visibilitychange", handleFocusOrVisible);
        const timer =
            activeSection === "mis-reservas" || activeSection === "pagos"
                ? window.setInterval(() => {
                      if (document.visibilityState === "visible") {
                          void refreshBookingsAndPayments();
                      }
                  }, 15000)
                : null;
        return () => {
            window.removeEventListener("focus", handleFocusOrVisible);
            document.removeEventListener("visibilitychange", handleFocusOrVisible);
            if (timer) window.clearInterval(timer);
        };
    }, [activeSection, user?.id_usuario]);

    const filteredTours = useMemo(() => {
        return tours.filter((t) => {
            const term = searchTerm.trim().toLowerCase();
            const matchesSearch =
                !term ||
                String(t.nombre || "").toLowerCase().includes(term) ||
                String(t.destino || "").toLowerCase().includes(term) ||
                String(t.descripcion || "").toLowerCase().includes(term);
            const matchesCat = categoryFilter === "all" || String(t.id_categoria) === String(categoryFilter);
            const price = Number(t.precio_base ?? t.price ?? 0);
            const matchesPrice = !maxPriceFilter || price <= Number(maxPriceFilter);
            const duration = Number(t.duracion_horas ?? t.duration ?? 0);
            const matchesDuration = !maxDurationFilter || duration <= Number(maxDurationFilter);
            return matchesSearch && matchesCat && matchesPrice && matchesDuration;
        });
    }, [tours, searchTerm, categoryFilter, maxPriceFilter, maxDurationFilter]);

    const paymentItems = useMemo(() => {
        const byReservaId = new Map();
        for (const p of myPayments) {
            if (p?.id_reserva != null) byReservaId.set(Number(p.id_reserva), p);
        }
        for (const b of myBookings) {
            const idRes = Number(b.id_reserva ?? b.id ?? 0);
            const estado = String(b.estado ?? b.status ?? "PENDIENTE").toUpperCase();
            if (!idRes || estado === "CANCELADA" || byReservaId.has(idRes)) continue;
            byReservaId.set(idRes, {
                id_venta: null,
                id_reserva: idRes,
                numero_venta: `PENDIENTE-${b.codigo_reserva || idRes}`,
                fecha_venta: String(b.fecha_reserva ?? "").slice(0, 10),
                subtotal: Number(b.subtotal ?? b.total ?? 0),
                impuestos: 0,
                descuento: Number(b.descuento ?? 0),
                total: Number(b.total ?? 0),
                estado: "PENDIENTE",
                reserva_estado: estado,
                codigo_reserva: b.codigo_reserva || `#${idRes}`,
                tour_nombre: b.salida_tour_nombre || b.tour || "Experiencia",
                salida_fecha: String(b.salida_fecha || b.date || "").slice(0, 10),
                abonos: [],
            });
        }
        return Array.from(byReservaId.values());
    }, [myPayments, myBookings]);

    const toursPagination = usePagination(filteredTours, 6);
    const bookingsPagination = usePagination(myBookings, 5);
    const paymentsPagination = usePagination(paymentItems, 5);

    // Mostrar celebración automática (una vez por reserva) cuando un tour queda 100% pagado
    useEffect(() => {
        if (!paymentItems.length) return;
        const paidItem = paymentItems.find((v) => {
            const total = Number(v.total ?? 0);
            if (total <= 0) return false;
            const abonos = Array.isArray(v.abonos) ? v.abonos : [];
            const abonadoAprobado = abonos
                .filter((a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "APROBADO")
                .reduce((s, a) => s + Number(a.monto ?? 0), 0);
            const saldo = Math.max(0, total - abonadoAprobado);
            return saldo === 0 || String(v.estado ?? "").toUpperCase() === "PAGADA";
        });
        if (!paidItem) return;
        const key = String(paidItem.id_reserva ?? paidItem.id_venta ?? "");
        if (!key) return;
        try {
            const raw = window.localStorage.getItem("artetours_celebrated_paid_tours");
            const celebrated = raw ? JSON.parse(raw) : [];
            if (Array.isArray(celebrated) && celebrated.includes(key)) return;
            const next = Array.isArray(celebrated) ? [...celebrated, key] : [key];
            window.localStorage.setItem("artetours_celebrated_paid_tours", JSON.stringify(next));
            toast.success(
                `¡Tu pago para ${paidItem.tour_nombre || "tu tour"} ya está completado! Disfruta tu aventura.`
            );
            setCelebrationModal({
                open: true,
                data: {
                    mode: "paid",
                    id_reserva: paidItem.id_reserva,
                    tour_nombre: paidItem.tour_nombre,
                    codigo_reserva: paidItem.codigo_reserva,
                    fecha_salida: paidItem.salida_fecha || paidItem.fecha_venta,
                    hora_salida: paidItem.salida_hora || "",
                    punto_encuentro: paidItem.punto_encuentro || "",
                    destino: paidItem.destino || "",
                    guia_nombre: paidItem.guia_nombre || "",
                    participantes: Array.isArray(paidItem.participantes) ? paidItem.participantes : [],
                    titular_nombre: [user?.nombre, user?.apellido].filter(Boolean).join(" "),
                    monto: Number(paidItem.total ?? 0),
                },
            });
        } catch {
            // ignore storage errors
        }
    }, [paymentItems]);

    const selectedTour = useMemo(
        () => tours.find((t) => String(t.id_tour ?? t.id) === String(bookingDraft.id_tour)),
        [tours, bookingDraft.id_tour]
    );
    const availableDeparturesForTour = useMemo(
        () =>
            departures.filter(
                (d) =>
                    (!bookingDraft.id_tour || String(d.id_tour) === String(bookingDraft.id_tour)) &&
                    Number(d.cupos_disponibles ?? d.cupo_maximo ?? 0) > 0 &&
                    ["PROGRAMADA", "DISPONIBLE"].includes(String(d.estado ?? "PROGRAMADA"))
            ),
        [departures, bookingDraft.id_tour]
    );
    const selectedDeparture = useMemo(
        () => departures.find((d) => String(d.id_salida ?? d.id) === String(bookingDraft.id_salida)),
        [departures, bookingDraft.id_salida]
    );

    const unitPrice = Number(selectedTour?.precio_base ?? selectedDeparture?.tour_precio_base ?? 0);
    const totalBookingPrice =
        Number(bookingDraft.cantidad_adultos || 0) * unitPrice +
        Number(bookingDraft.cantidad_ninos || 0) * (unitPrice > 0 ? Math.min(unitPrice, INFANT_FEE_COP) : 0);

    const handleStartBookingFromTour = (tour) => {
        const tourId = String(tour.id_tour ?? tour.id);
        const firstDep = departures.find(
            (d) => String(d.id_tour) === tourId && Number(d.cupos_disponibles ?? 0) > 0
        );
        setBookingDraft((prev) => ({
            ...prev,
            id_tour: tourId,
            id_salida: firstDep ? String(firstDep.id_salida) : "",
        }));
        setWizardStep(0);
        navigate("/turista/reservas");
    };

    const handleConfirmBooking = async () => {
        if (!bookingDraft.id_salida) {
            toast.error("Selecciona una salida disponible.");
            return;
        }
        const selectedDepId = Number(bookingDraft.id_salida);
        const selectedDepDate = String(selectedDeparture?.fecha_salida ?? "").slice(0, 10);
        const selectedDepTourId = Number(selectedDeparture?.id_tour ?? bookingDraft.id_tour ?? 0);
        const duplicate = myBookings.find((b) => {
            if ((b.estado ?? b.status) === "CANCELADA") return false;
            if (Number(b.id_salida) === selectedDepId) return true;
            const bDate = String(b.salida_fecha ?? b.date ?? "").slice(0, 10);
            const bTourId = Number(b.salida_id_tour ?? 0);
            if (selectedDepDate && bDate === selectedDepDate && selectedDepTourId && bTourId === selectedDepTourId) {
                return true;
            }
            return false;
        });
        if (duplicate) {
            toast.error(
                `Ya tienes una reserva activa (${duplicate.codigo_reserva || `#${duplicate.id_reserva}`}) para este tour en la fecha ${selectedDepDate || "seleccionada"}. No puedes duplicar la misma reserva.`
            );
            return;
        }
        try {
            const payload = {
                id_turista: Number(user?.id_usuario || 1),
                id_salida: Number(bookingDraft.id_salida),
                cantidad_adultos: Number(bookingDraft.cantidad_adultos || 1),
                cantidad_ninos: Number(bookingDraft.cantidad_ninos || 0),
                precio_unitario: unitPrice,
                descuento: 0,
                subtotal: totalBookingPrice,
                total: totalBookingPrice,
                estado: "PENDIENTE",
                observaciones: bookingDraft.observaciones || null,
                participantes: bookingDraft.participantes.filter((p) => p.nombres?.trim()),
            };
            if (isApiConfigured) {
                const created = await api.post("/bookings", payload);
                setMyBookings((prev) => [created, ...prev]);
                void loadTouristData();
            } else {
                setMyBookings((prev) => [{ id_reserva: Date.now(), codigo_reserva: `RES-2026-${prev.length + 1}`, ...payload }, ...prev]);
            }
            toast.success("Reserva creada exitosamente.");
            navigate("/turista/mis-reservas");
        } catch (err) {
            toast.error(err?.message || "No se pudo crear la reserva.");
        }
    };

    const handleOpenUploadReceipt = (saleItem, saldo) => {
        const defaultMethodId = paymentMethods[0]?.id_metodo_pago ? String(paymentMethods[0].id_metodo_pago) : "4";
        setReceiptModal({
            open: true,
            id_reserva: saleItem.id_reserva,
            codigo_reserva: saleItem.codigo_reserva || `#${saleItem.id_reserva}`,
            tour_nombre: saleItem.tour_nombre || "Tour",
            saldo: Math.max(0, Number(saldo ?? saleItem.total ?? 0)),
            id_metodo_pago: defaultMethodId,
            monto: String(Math.max(0, Number(saldo ?? saleItem.total ?? 0)) || ""),
            referencia: "",
            observaciones: "",
            file: null,
            fileError: "",
            submitting: false,
        });
    };

    const handleSubmitReceiptPayment = async (e) => {
        e.preventDefault();
        const montoNum = Number(receiptModal.monto);
        if (!Number.isFinite(montoNum) || montoNum <= 0) {
            toast.error("Ingresa un monto válido mayor a cero.");
            return;
        }
        const fileValidationError = validateReceiptFile(receiptModal.file);
        if (fileValidationError) {
            setReceiptModal((prev) => ({ ...prev, fileError: fileValidationError }));
            toast.error(fileValidationError);
            return;
        }
        setReceiptModal((prev) => ({ ...prev, submitting: true, fileError: "" }));
        try {
            let approvalStatus = "PENDIENTE";
            if (isApiConfigured) {
                const createdPayment = await api.post("/turista/pagos", {
                    id_reserva: Number(receiptModal.id_reserva),
                    id_metodo_pago: Number(receiptModal.id_metodo_pago || 4),
                    monto: montoNum,
                    referencia: receiptModal.referencia.trim(),
                    observaciones: receiptModal.observaciones.trim() || null,
                });
                const paymentId = createdPayment?.id_abono ?? createdPayment?.id;
                approvalStatus = String(createdPayment?.estado_aprobacion ?? "PENDIENTE").toUpperCase();
                if (!paymentId) throw new Error("No se obtuvo el ID del pago registrado.");
                await api.postFile(`/payments/${paymentId}/comprobante`, receiptModal.file);
                await loadTouristData();
            }
            const completedFullBalance = Number(receiptModal.saldo ?? 0) > 0 && montoNum >= Number(receiptModal.saldo ?? 0);
            const matchedSale = paymentItems.find((item) => Number(item.id_reserva) === Number(receiptModal.id_reserva));
            const submittedInfo = {
                id_reserva: receiptModal.id_reserva,
                tour_nombre: receiptModal.tour_nombre || matchedSale?.tour_nombre || "Tour ArteTours",
                codigo_reserva: receiptModal.codigo_reserva || matchedSale?.codigo_reserva || "",
                fecha_salida: matchedSale?.salida_fecha || matchedSale?.fecha_venta || "",
                hora_salida: matchedSale?.salida_hora || "",
                punto_encuentro: matchedSale?.punto_encuentro || "",
                destino: matchedSale?.destino || "",
                guia_nombre: matchedSale?.guia_nombre || "",
                participantes: Array.isArray(matchedSale?.participantes) ? matchedSale.participantes : [],
                titular_nombre: [user?.nombre, user?.apellido].filter(Boolean).join(" "),
                monto: montoNum,
            };
            toast.success("Comprobante enviado correctamente. Un administrador lo revisará para aprobar tu pago.");
            setReceiptModal((prev) => ({ ...prev, open: false, submitting: false, file: null }));
            if (completedFullBalance) {
                setCelebrationModal({
                    open: true,
                    data: {
                        ...submittedInfo,
                        mode: approvalStatus === "APROBADO" ? "paid" : "pending_validation",
                    },
                });
            }
        } catch (err) {
            toast.error(err?.message || "No se pudo subir el comprobante de pago.");
            setReceiptModal((prev) => ({ ...prev, submitting: false }));
        }
    };

    const handleViewOwnReceipt = async (idAbono) => {
        try {
            const blob = await api.getBlob(`/payments/${idAbono}/comprobante`);
            const url = URL.createObjectURL(blob);
            window.open(url, "_blank", "noopener,noreferrer");
            setTimeout(() => URL.revokeObjectURL(url), 60000);
        } catch (err) {
            toast.error(err?.message || "No se pudo abrir el comprobante.");
        }
    };

    const handleSubmitReview = async (e) => {
        e.preventDefault();
        if (!reviewModal.id_reserva) return;
        setReviewModal((prev) => ({ ...prev, submitting: true }));
        try {
            if (isApiConfigured) {
                await api.post("/turista/resenas", {
                    id_reserva: Number(reviewModal.id_reserva),
                    calificacion_tour: Number(reviewModal.calificacion_tour || 5),
                    comentario_tour: reviewModal.comentario_tour.trim(),
                    calificacion_guia: Number(reviewModal.calificacion_guia || 5),
                    comentario_guia: reviewModal.comentario_guia.trim(),
                });
                await loadTouristData();
            }
            toast.success("¡Gracias por tu calificación! Tu reseña ya es visible en ArteTours.");
            setReviewModal((prev) => ({ ...prev, open: false, submitting: false }));
        } catch (err) {
            toast.error(err?.message || "No se pudo guardar tu reseña.");
            setReviewModal((prev) => ({ ...prev, submitting: false }));
        }
    };

    const handleCancelMyBooking = async (booking) => {
        try {
            const id = booking.id_reserva ?? booking.id;
            if (isApiConfigured) {
                await api.put(`/bookings/${id}`, {
                    ...booking,
                    estado: "CANCELADA",
                    motivo_cancelacion: "Cancelada por el turista desde su portal",
                });
            }
            setMyBookings((prev) =>
                prev.map((b) => ((b.id_reserva ?? b.id) === id ? { ...b, estado: "CANCELADA" } : b))
            );
            toast.success("Reserva cancelada correctamente.");
        } catch (err) {
            toast.error(err?.message || "No se pudo cancelar la reserva.");
        }
    };

    const displayName = [user?.nombre, user?.apellido].filter(Boolean).join(" ") || "Turista";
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

            {/* Menú lateral exclusivo del Turista */}
            <aside
                className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-border bg-card flex flex-col shrink-0 transition-transform duration-300 md:static md:translate-x-0 ${
                    mobileMenuOpen ? "translate-x-0 shadow-2xl md:shadow-none" : "-translate-x-full pointer-events-none md:pointer-events-auto"
                }`}
            >
                <div className="p-4 border-b border-border flex items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="h-9 w-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                            <UserCheck className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                            <span className="font-bold text-base block leading-tight truncate">ArteTours</span>
                            <span className="text-[11px] font-semibold text-amber-600 uppercase tracking-wider truncate block">
                                Portal del Turista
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
                    {TOURIST_NAV_ITEMS.map((item) => {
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
                                        ? "bg-amber-500 text-white shadow-sm"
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

            {/* Contenido principal del Turista */}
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
                                {TOURIST_NAV_ITEMS.find((i) => i.key === activeSection)?.label || "Portal del Turista"}
                            </h1>
                            <p className="hidden sm:block text-xs text-muted-foreground truncate">
                                Explora experiencias turísticas, gestiona tus reservas y consulta tus pagos
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-1 sm:gap-3 shrink-0">
                        <Button variant="ghost" size="sm" className="h-8 w-8 sm:h-9 sm:w-auto sm:px-2.5 p-0" onClick={toggleDarkMode} aria-label="Cambiar modo nocturno" title={darkMode ? "Modo claro" : "Modo nocturno"}>
                            {darkMode ? <Sun className="h-4 w-4 sm:h-5 sm:w-5" /> : <Moon className="h-4 w-4 sm:h-5 sm:w-5" />}
                        </Button>
                        <NotificationsBell />
                        <Badge variant="outline" className="hidden sm:inline-flex border-amber-500/40 bg-amber-500/10 text-amber-700">
                            ROL: TURISTA / CLIENTE
                        </Badge>
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="ghost" className="gap-2">
                                    <Avatar className="h-8 w-8">
                                        {user?.foto_url ? <AvatarImage src={user.foto_url} alt={displayName} /> : null}
                                        <AvatarFallback className="bg-amber-500 text-white">{initials}</AvatarFallback>
                                    </Avatar>
                                    <span className="hidden md:inline text-sm">{displayName}</span>
                                    <ChevronDown className="h-4 w-4" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-60">
                                <DropdownMenuLabel className="space-y-0.5">
                                    <p className="text-sm font-semibold">{displayName}</p>
                                    <p className="text-xs text-muted-foreground font-normal">{user?.correo || ""}</p>
                                    <p className="text-[11px] font-medium text-amber-600 mt-1">Rol activo: TURISTA / CLIENTE</p>
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem onClick={() => navigate("/turista/perfil")}>
                                    Mi Perfil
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
                    {activeSection === "inicio" && (
                        <>
                            <Card>
                                <CardContent className="pt-5">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                            <Input
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                placeholder="Buscar por nombre o destino..."
                                                className="pl-9"
                                            />
                                        </div>
                                        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                                            <SelectTrigger>
                                                <SelectValue placeholder="Todas las categorías" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="all">Todas las categorías</SelectItem>
                                                {categories.map((c) => (
                                                    <SelectItem key={c.id_categoria ?? c.id} value={String(c.id_categoria ?? c.id)}>
                                                        {c.nombre ?? c.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <Input
                                            type="number"
                                            min="0"
                                            value={maxPriceFilter}
                                            onChange={(e) => setMaxPriceFilter(e.target.value)}
                                            placeholder="Precio máximo ($ COP)"
                                        />
                                        <Input
                                            type="number"
                                            min="1"
                                            value={maxDurationFilter}
                                            onChange={(e) => setMaxDurationFilter(e.target.value)}
                                            placeholder="Duración máxima (horas)"
                                        />
                                    </div>
                                </CardContent>
                            </Card>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                                {toursPagination.paginatedItems.map((t) => {
                                    const cat = categories.find((c) => Number(c.id_categoria ?? c.id) === Number(t.id_categoria));
                                    return (
                                        <Card key={t.id_tour ?? t.id} className="overflow-hidden flex flex-col justify-between">
                                            <div>
                                                <div className="h-44 bg-muted overflow-hidden">
                                                    <ImageWithFallback
                                                        src={getTourImageUrl(t)}
                                                        alt={t.nombre}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <CardHeader className="pb-2">
                                                    <div className="flex items-center justify-between">
                                                        <Badge variant="secondary">{cat?.nombre || "Experiencia"}</Badge>
                                                        <span className="font-bold text-primary text-base">
                                                            ${Number(t.precio_base || 0).toLocaleString("es-CO")} COP
                                                        </span>
                                                    </div>
                                                    <CardTitle className="text-lg mt-1">{t.nombre}</CardTitle>
                                                    <CardDescription className="line-clamp-2">{t.descripcion}</CardDescription>
                                                </CardHeader>
                                                <CardContent className="space-y-1.5 text-xs text-muted-foreground">
                                                    <p className="flex items-center gap-1.5">
                                                        <Clock className="h-3.5 w-3.5" /> Duración: {t.duracion_horas || 3} horas
                                                    </p>
                                                    <p className="flex items-center gap-1.5">
                                                        <Users className="h-3.5 w-3.5" /> Capacidad máx.: {t.capacidad_maxima || 12} personas
                                                    </p>
                                                    <p className="flex items-center gap-1.5">
                                                        <MapPin className="h-3.5 w-3.5" /> Encuentro: {t.punto_encuentro || "Medellín"}
                                                    </p>
                                                </CardContent>
                                            </div>
                                            <CardFooter className="gap-2 border-t pt-3">
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    className="flex-1"
                                                    onClick={() =>
                                                        setDetailModal({
                                                            open: true,
                                                            title: `Detalle del Tour: ${t.nombre}`,
                                                            tour: t,
                                                            lines: [
                                                                { label: "Categoría", value: cat?.nombre || "General" },
                                                                { label: "Precio por persona", value: `$${Number(t.precio_base || 0).toLocaleString("es-CO")} COP` },
                                                                { label: "Duración", value: `${t.duracion_horas || 3} horas` },
                                                                { label: "Capacidad máxima", value: `${t.capacidad_maxima || 12} personas` },
                                                                { label: "Dificultad", value: t.dificultad || "Baja" },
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
                                                    <Eye className="h-4 w-4 mr-1" />
                                                    Detalle
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    className="flex-1 bg-amber-500 hover:bg-amber-600 text-white"
                                                    onClick={() => handleStartBookingFromTour(t)}
                                                >
                                                    Reservar
                                                </Button>
                                            </CardFooter>
                                        </Card>
                                    );
                                })}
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
                        </>
                    )}

                    {activeSection === "reservas" && (
                        <Card className="max-w-3xl mx-auto">
                            <CardHeader>
                                <CardTitle>Realizar una Nueva Reserva</CardTitle>
                                <CardDescription>Completa tu reserva en 3 pasos</CardDescription>
                                <div className="pt-3">
                                    <FormStepIndicator
                                        steps={BOOKING_WIZARD_STEPS}
                                        currentStep={wizardStep}
                                        onStepClick={setWizardStep}
                                    />
                                </div>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {wizardStep === 0 && (
                                    <div className="space-y-4">
                                        <h3 className="font-semibold text-base">Paso 1 · Elegir tour y salida disponible</h3>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">Seleccionar Tour *</label>
                                            <Select
                                                value={bookingDraft.id_tour || undefined}
                                                onValueChange={(val) =>
                                                    setBookingDraft((prev) => ({ ...prev, id_tour: val, id_salida: "" }))
                                                }
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Elige una experiencia turística..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {tours.map((t) => (
                                                        <SelectItem key={t.id_tour ?? t.id} value={String(t.id_tour ?? t.id)}>
                                                            {t.nombre} — ${Number(t.precio_base || 0).toLocaleString("es-CO")} COP
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>

                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">Seleccionar Salida Programada *</label>
                                            <Select
                                                value={bookingDraft.id_salida || undefined}
                                                onValueChange={(val) =>
                                                    setBookingDraft((prev) => ({ ...prev, id_salida: val }))
                                                }
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Selecciona fecha y horario..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {availableDeparturesForTour.map((d) => (
                                                        <SelectItem key={d.id_salida ?? d.id} value={String(d.id_salida ?? d.id)}>
                                                            {d.tour_nombre || selectedTour?.nombre || "Tour"} · {String(d.fecha_salida || "").slice(0, 10)} · {String(d.hora_salida || "09:00").slice(0, 5)} ({d.cupos_disponibles} cupos disp.)
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                )}

                                {wizardStep === 1 && (
                                    <div className="space-y-4">
                                        <h3 className="font-semibold text-base">Paso 2 · Cupos y datos de los participantes</h3>
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <label className="text-sm font-medium">Adultos y niños (≥ 5 años)</label>
                                                <Input
                                                    type="number"
                                                    min={1}
                                                    value={bookingDraft.cantidad_adultos}
                                                    onChange={(e) =>
                                                        setBookingDraft((prev) => ({
                                                            ...prev,
                                                            cantidad_adultos: Math.max(1, Number(e.target.value) || 1),
                                                        }))
                                                    }
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-sm font-medium">Menores de 5 años ($18.000 COP)</label>
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    value={bookingDraft.cantidad_ninos}
                                                    onChange={(e) =>
                                                        setBookingDraft((prev) => ({
                                                            ...prev,
                                                            cantidad_ninos: Math.max(0, Number(e.target.value) || 0),
                                                        }))
                                                    }
                                                />
                                            </div>
                                        </div>

                                        <div className="space-y-3 border-t pt-3">
                                            <div className="flex items-center justify-between">
                                                <span className="text-sm font-semibold">Ficha de Participantes</span>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={() =>
                                                        setBookingDraft((prev) => ({
                                                            ...prev,
                                                            participantes: [
                                                                ...prev.participantes,
                                                                { tipo_documento: "CC", numero_documento: "", nombres: "", apellidos: "", es_titular: false },
                                                            ],
                                                        }))
                                                    }
                                                >
                                                    <Plus className="h-3.5 w-3.5 mr-1" />
                                                    Agregar acompañante
                                                </Button>
                                            </div>
                                            {bookingDraft.participantes.map((p, idx) => (
                                                <div key={idx} className="grid grid-cols-1 sm:grid-cols-4 gap-2 rounded-lg border p-3">
                                                    <Select
                                                        value={p.tipo_documento}
                                                        onValueChange={(val) =>
                                                            setBookingDraft((prev) => ({
                                                                ...prev,
                                                                participantes: prev.participantes.map((item, i) =>
                                                                    i === idx ? { ...item, tipo_documento: val } : item
                                                                ),
                                                            }))
                                                        }
                                                    >
                                                        <SelectTrigger>
                                                            <SelectValue />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {TIPO_DOCUMENTO_OPTIONS.map((opt) => (
                                                                <SelectItem key={opt.value} value={opt.value}>
                                                                    {opt.label}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                    <Input
                                                        placeholder="N° Documento"
                                                        value={p.numero_documento}
                                                        onChange={(e) =>
                                                            setBookingDraft((prev) => ({
                                                                ...prev,
                                                                participantes: prev.participantes.map((item, i) =>
                                                                    i === idx ? { ...item, numero_documento: e.target.value } : item
                                                                ),
                                                            }))
                                                        }
                                                    />
                                                    <Input
                                                        placeholder="Nombres *"
                                                        value={p.nombres}
                                                        onChange={(e) =>
                                                            setBookingDraft((prev) => ({
                                                                ...prev,
                                                                participantes: prev.participantes.map((item, i) =>
                                                                    i === idx ? { ...item, nombres: e.target.value } : item
                                                                ),
                                                            }))
                                                        }
                                                    />
                                                    <div className="flex items-center gap-1">
                                                        <Input
                                                            placeholder="Apellidos *"
                                                            value={p.apellidos}
                                                            onChange={(e) =>
                                                                setBookingDraft((prev) => ({
                                                                    ...prev,
                                                                    participantes: prev.participantes.map((item, i) =>
                                                                        i === idx ? { ...item, apellidos: e.target.value } : item
                                                                    ),
                                                                }))
                                                            }
                                                        />
                                                        {bookingDraft.participantes.length > 1 && (
                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon"
                                                                onClick={() =>
                                                                    setBookingDraft((prev) => ({
                                                                        ...prev,
                                                                        participantes: prev.participantes.filter((_, i) => i !== idx),
                                                                    }))
                                                                }
                                                            >
                                                                <Trash2 className="h-4 w-4 text-destructive" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                {wizardStep === 2 && (
                                    <div className="space-y-4 text-sm">
                                        <h3 className="font-semibold text-base">Paso 3 · Resumen y confirmación de reserva</h3>
                                        <div className="rounded-xl border bg-muted/20 p-4 space-y-2">
                                            <p><span className="font-semibold">Turista titular:</span> {displayName}</p>
                                            <p><span className="font-semibold">Tour seleccionado:</span> {selectedTour?.nombre || selectedDeparture?.tour_nombre || "—"}</p>
                                            <p><span className="font-semibold">Fecha y hora de salida:</span> {String(selectedDeparture?.fecha_salida || "").slice(0, 10)} · {String(selectedDeparture?.hora_salida || "09:00").slice(0, 5)}</p>
                                            <p><span className="font-semibold">Pasajeros:</span> {bookingDraft.cantidad_adultos} adultos · {bookingDraft.cantidad_ninos} menores de 5 años</p>
                                            <p className="text-base font-bold text-primary pt-1">
                                                Total a pagar: ${totalBookingPrice.toLocaleString("es-CO")} COP
                                            </p>
                                        </div>
                                        <div className="space-y-1.5">
                                            <label className="font-medium">Observaciones o requerimientos especiales (opcional)</label>
                                            <Textarea
                                                rows={2}
                                                value={bookingDraft.observaciones}
                                                onChange={(e) => setBookingDraft((prev) => ({ ...prev, observaciones: e.target.value }))}
                                                placeholder="Alergias, restricciones alimentarias, asistencia..."
                                            />
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                            <CardFooter className="justify-between border-t pt-4">
                                <Button variant="outline" onClick={() => navigate("/turista/inicio")}>
                                    Cancelar
                                </Button>
                                <div className="flex items-center gap-2">
                                    {wizardStep > 0 && (
                                        <Button variant="outline" onClick={() => setWizardStep((s) => s - 1)}>
                                            Anterior
                                        </Button>
                                    )}
                                    {wizardStep < 2 ? (
                                        <Button
                                            onClick={() => {
                                                if (wizardStep === 0 && !bookingDraft.id_salida) {
                                                    toast.error("Selecciona una salida disponible para continuar.");
                                                    return;
                                                }
                                                setWizardStep((s) => s + 1);
                                            }}
                                        >
                                            Siguiente
                                        </Button>
                                    ) : (
                                        <Button className="bg-amber-500 hover:bg-amber-600 text-white" onClick={handleConfirmBooking}>
                                            Confirmar Reserva
                                        </Button>
                                    )}
                                </div>
                            </CardFooter>
                        </Card>
                    )}

                    {activeSection === "mis-reservas" && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Mis Reservas e Historial</CardTitle>
                                <CardDescription>Consulta el estado de tus reservas y cancélalas si aún están pendientes o programadas</CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {bookingsPagination.paginatedItems.length === 0 ? (
                                    <p className="text-sm text-muted-foreground">Aún no tienes reservas registradas.</p>
                                ) : (
                                    bookingsPagination.paginatedItems.map((b) => {
                                        const id = b.id_reserva ?? b.id;
                                        const rawEstado = String(b.estado ?? b.status ?? "PENDIENTE").toUpperCase();
                                        const matchedSale = paymentItems.find((p) => Number(p.id_reserva) === Number(id));
                                        const abonosList = Array.isArray(matchedSale?.abonos) ? matchedSale.abonos : [];
                                        const aprobados = abonosList
                                            .filter((a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "APROBADO")
                                            .reduce((s, a) => s + Number(a.monto ?? 0), 0);
                                        const hasPendingReceipt = abonosList.some(
                                            (a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "PENDIENTE"
                                        );
                                        const totalRef = Number(matchedSale?.total ?? b.total ?? 0);
                                        const isPaidBooking =
                                            rawEstado !== "CANCELADA" &&
                                            ((totalRef > 0 && aprobados >= totalRef) ||
                                                String(matchedSale?.estado ?? "").toUpperCase() === "PAGADA");
                                        const saldoRef = isPaidBooking ? 0 : Math.max(0, totalRef - aprobados);
                                        const estado =
                                            isPaidBooking && rawEstado === "PENDIENTE" ? "CONFIRMADA" : rawEstado;
                                        return (
                                            <div key={id} className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                                <div className="space-y-1 text-sm">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className="font-bold">{b.codigo_reserva || `Reserva #${id}`}</span>
                                                        <Badge variant="outline">{estado}</Badge>
                                                        {isPaidBooking ? (
                                                            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1">
                                                                <CheckCircle2 className="h-3 w-3" />
                                                                Pago completado
                                                            </Badge>
                                                        ) : rawEstado !== "CANCELADA" && hasPendingReceipt ? (
                                                            <Badge variant="secondary" className="bg-amber-500/15 text-amber-800 border-amber-500/40">
                                                                Comprobante en revisión
                                                            </Badge>
                                                        ) : rawEstado !== "CANCELADA" && saldoRef > 0 ? (
                                                            <Badge variant="outline" className="text-amber-700 border-amber-500/40">
                                                                Pago pendiente
                                                            </Badge>
                                                        ) : null}
                                                    </div>
                                                    <p className="text-xs text-muted-foreground">
                                                        Tour: {b.salida_tour_nombre || b.tour || "Experiencia"} · Fecha: {String(b.salida_fecha || b.date || b.fecha_reserva || "").slice(0, 10)}
                                                    </p>
                                                    <p className="text-xs font-semibold text-primary">
                                                        Total: ${Number(b.total || 0).toLocaleString("es-CO")} COP
                                                    </p>
                                                    {isPaidBooking && (
                                                        <p className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                                                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                                            Tu pago fue confirmado y completado al 100%. ¡Disfruta tu aventura!
                                                        </p>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <Button
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setDetailModal({
                                                                open: true,
                                                                title: `Detalle de Reserva ${b.codigo_reserva || `#${id}`}`,
                                                                lines: [
                                                                    { label: "Código", value: b.codigo_reserva || `#${id}` },
                                                                    { label: "Tour", value: b.salida_tour_nombre || b.tour || "—" },
                                                                    { label: "Fecha de salida", value: String(b.salida_fecha || b.date || "—").slice(0, 10) },
                                                                    { label: "Pasajeros", value: `${b.cantidad_adultos ?? 1} adultos, ${b.cantidad_ninos ?? 0} niños` },
                                                                    { label: "Total reserva", value: `$${Number(b.total || 0).toLocaleString("es-CO")} COP` },
                                                                    { label: "Estado de pago", value: isPaidBooking ? "Pago completado al 100%" : hasPendingReceipt ? "Comprobante en revisión" : `Saldo pendiente: $${saldoRef.toLocaleString("es-CO")} COP` },
                                                                    { label: "Estado reserva", value: estado },
                                                                    { label: "Observaciones", value: b.observaciones || "Ninguna" },
                                                                ],
                                                            })
                                                        }
                                                    >
                                                        <Eye className="h-4 w-4 mr-1" />
                                                        Ver detalle
                                                    </Button>
                                                    {estado !== "CANCELADA" && (
                                                            <>
                                                                {isPaidBooking ? (
                                                                    <Button
                                                                        size="sm"
                                                                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                                                        onClick={() =>
                                                                            setCelebrationModal({
                                                                                open: true,
                                                                                data: {
                                                                                    mode: "paid",
                                                                                    id_reserva: id,
                                                                                    tour_nombre: matchedSale?.tour_nombre || b.salida_tour_nombre || b.tour || "Tour ArteTours",
                                                                                    codigo_reserva: matchedSale?.codigo_reserva || b.codigo_reserva || `#${id}`,
                                                                                    fecha_salida: matchedSale?.salida_fecha || String(b.salida_fecha || b.date || "").slice(0, 10),
                                                                                    hora_salida: matchedSale?.salida_hora || "",
                                                                                    punto_encuentro: matchedSale?.punto_encuentro || "",
                                                                                    destino: matchedSale?.destino || "",
                                                                                    guia_nombre: matchedSale?.guia_nombre || "",
                                                                                    participantes: Array.isArray(matchedSale?.participantes)
                                                                                        ? matchedSale.participantes
                                                                                        : (Array.isArray(b.participantes) ? b.participantes : []),
                                                                                    titular_nombre: [user?.nombre, user?.apellido].filter(Boolean).join(" "),
                                                                                    monto: totalRef,
                                                                                },
                                                                            })
                                                                        }
                                                                    >
                                                                        <QrCode className="h-4 w-4 mr-1" />
                                                                        Ver pase QR
                                                                    </Button>
                                                                ) : (
                                                                    estado !== "COMPLETADA" && (
                                                                        <Button
                                                                            size="sm"
                                                                            className="bg-amber-500 hover:bg-amber-600 text-white"
                                                                            onClick={() => {
                                                                                const saleObj = matchedSale || {
                                                                                    id_reserva: id,
                                                                                    codigo_reserva: b.codigo_reserva || `#${id}`,
                                                                                    tour_nombre: b.salida_tour_nombre || b.tour || "Tour",
                                                                                    total: Number(b.total || 0),
                                                                                };
                                                                                handleOpenUploadReceipt(saleObj, saldoRef);
                                                                            }}
                                                                        >
                                                                            <Upload className="h-4 w-4 mr-1" />
                                                                            Subir Comprobante
                                                                        </Button>
                                                                    )
                                                                )}
                                                                {estado !== "COMPLETADA" && !isPaidBooking && (
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        className="border-destructive text-destructive hover:bg-destructive/10"
                                                                        onClick={() => handleCancelMyBooking(b)}
                                                                    >
                                                                        <XCircle className="h-4 w-4 mr-1" />
                                                                        Cancelar
                                                                    </Button>
                                                                )}
                                                                {(estado === "COMPLETADA" || estado === "CONFIRMADA" || isPaidBooking) && (() => {
                                                                    const existingRev = myTourReviews.find(
                                                                        (rev) => Number(rev.id_reserva) === Number(id)
                                                                    );
                                                                    return (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="outline"
                                                                            className="border-amber-500/50 text-amber-700 hover:bg-amber-50"
                                                                            onClick={() =>
                                                                                setReviewModal({
                                                                                    open: true,
                                                                                    id_reserva: id,
                                                                                    tour_nombre: b.salida_tour_nombre || b.tour || "Experiencia ArteTours",
                                                                                    codigo_reserva: b.codigo_reserva || `#${id}`,
                                                                                    calificacion_tour: Number(existingRev?.calificacion ?? 5),
                                                                                    comentario_tour: existingRev?.comentario ?? "",
                                                                                    calificacion_guia: 5,
                                                                                    comentario_guia: "",
                                                                                    submitting: false,
                                                                                })
                                                                            }
                                                                        >
                                                                            <Star className="h-4 w-4 mr-1 fill-amber-500 text-amber-500" />
                                                                            {existingRev ? `Calificado (${existingRev.calificacion}★)` : "Calificar"}
                                                                        </Button>
                                                                    );
                                                                })()}
                                                            </>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })
                                )}
                                <TablePagination
                                    currentPage={bookingsPagination.currentPage}
                                    totalPages={bookingsPagination.totalPages}
                                    totalItems={bookingsPagination.totalItems}
                                    itemsPerPage={bookingsPagination.itemsPerPage}
                                    onPageChange={bookingsPagination.goToPage}
                                    onItemsPerPageChange={bookingsPagination.setItemsPerPage}
                                    itemsLabel="reservas"
                                />
                            </CardContent>
                        </Card>
                    )}

                    {activeSection === "pagos" && (
                        <Card>
                            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                <div>
                                    <CardTitle>Mis Pagos, Comprobantes y Saldos</CardTitle>
                                    <CardDescription>
                                        Consulta el estado de tus pagos y sube tu comprobante (JPG, PNG, WEBP o PDF, máx. 5 MB) para validación administrativa.
                                    </CardDescription>
                                </div>
                                {(() => {
                                    const firstPayable = paymentItems.find((item) => {
                                        if (String(item.estado ?? "").toUpperCase() === "PAGADA") return false;
                                        const ab = Array.isArray(item.abonos) ? item.abonos : [];
                                        const apr = ab
                                            .filter((a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "APROBADO")
                                            .reduce((s, a) => s + Number(a.monto ?? 0), 0);
                                        return Math.max(0, Number(item.total ?? 0) - apr) > 0;
                                    });
                                    if (paymentItems.length > 0 && !firstPayable) {
                                        return (
                                            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1.5 py-1.5 px-3 shrink-0">
                                                <CheckCircle2 className="h-4 w-4" />
                                                Todos tus pagos están completados
                                            </Badge>
                                        );
                                    }
                                    return (
                                        <Button
                                            size="sm"
                                            className="bg-amber-500 hover:bg-amber-600 text-white shrink-0"
                                            onClick={() => {
                                                if (firstPayable) {
                                                    const ab = Array.isArray(firstPayable.abonos) ? firstPayable.abonos : [];
                                                    const apr = ab
                                                        .filter((a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "APROBADO")
                                                        .reduce((s, a) => s + Number(a.monto ?? 0), 0);
                                                    handleOpenUploadReceipt(firstPayable, Math.max(0, Number(firstPayable.total ?? 0) - apr));
                                                } else {
                                                    handleOpenUploadReceipt({ id_reserva: "", codigo_reserva: "", tour_nombre: "", total: 0 }, 0);
                                                }
                                            }}
                                        >
                                            <Upload className="h-4 w-4 mr-1.5" />
                                            Subir Comprobante
                                        </Button>
                                    );
                                })()}
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {paymentsPagination.paginatedItems.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-6 text-center space-y-3">
                                        <div className="mx-auto w-11 h-11 rounded-full bg-amber-500/15 text-amber-600 flex items-center justify-center">
                                            <Upload className="h-5 w-5" />
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-sm font-semibold text-foreground">
                                                Aún no tienes reservas con saldo pendiente para adjuntar comprobante
                                            </p>
                                            <p className="text-xs text-muted-foreground max-w-md mx-auto">
                                                Crea primero una reserva en un tour disponible y aquí podrás subir tu comprobante de pago en formato JPG, PNG, WEBP o PDF (máx. 5 MB).
                                            </p>
                                        </div>
                                        <div className="flex items-center justify-center gap-2 pt-1">
                                            <Button
                                                size="sm"
                                                className="bg-amber-500 hover:bg-amber-600 text-white"
                                                onClick={() => navigate("/turista/reservas")}
                                            >
                                                <CalendarPlus className="h-4 w-4 mr-1.5" />
                                                Crear Nueva Reserva
                                            </Button>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => handleOpenUploadReceipt({ id_reserva: "", codigo_reserva: "", tour_nombre: "", total: 0 }, 0)}
                                            >
                                                <Upload className="h-4 w-4 mr-1.5" />
                                                Ver formulario de comprobante
                                            </Button>
                                        </div>
                                    </div>
                                ) : (
                                    paymentsPagination.paginatedItems.map((v) => {
                                        const abonos = Array.isArray(v.abonos) ? v.abonos : [];
                                        const abonadoAprobadoRaw = abonos
                                            .filter((a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "APROBADO")
                                            .reduce((s, a) => s + Number(a.monto ?? 0), 0);
                                        const hasPendingAbono = abonos.some(
                                            (a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "PENDIENTE"
                                        );
                                        const totalVenta = Number(v.total ?? 0);
                                        const isFullyPaid =
                                            (totalVenta > 0 && abonadoAprobadoRaw >= totalVenta) ||
                                            String(v.estado ?? "").toUpperCase() === "PAGADA";
                                        const abonadoAprobado = isFullyPaid ? Math.max(abonadoAprobadoRaw, totalVenta) : abonadoAprobadoRaw;
                                        const saldo = isFullyPaid ? 0 : Math.max(0, totalVenta - abonadoAprobado);
                                        const displayReservaEstado =
                                            isFullyPaid && String(v.reserva_estado ?? "PENDIENTE").toUpperCase() === "PENDIENTE"
                                                ? "CONFIRMADA"
                                                : (v.reserva_estado || "PENDIENTE");
                                        return (
                                            <div key={v.id_venta ?? `res-${v.id_reserva}`} className="rounded-xl border p-4 space-y-3 text-sm">
                                                {isFullyPaid && (
                                                    <PaidTourBanner
                                                        tourNombre={v.tour_nombre}
                                                        codigoReserva={v.codigo_reserva}
                                                        fechaSalida={v.salida_fecha || v.fecha_venta}
                                                        totalPagado={v.total}
                                                        onGoToBookings={() => navigate("/turista/mis-reservas")}
                                                        onOpenCelebration={() =>
                                                            setCelebrationModal({
                                                                open: true,
                                                                data: {
                                                                    mode: "paid",
                                                                    id_reserva: v.id_reserva,
                                                                    tour_nombre: v.tour_nombre,
                                                                    codigo_reserva: v.codigo_reserva,
                                                                    fecha_salida: v.salida_fecha || v.fecha_venta,
                                                                    hora_salida: v.salida_hora || "",
                                                                    punto_encuentro: v.punto_encuentro || "",
                                                                    destino: v.destino || "",
                                                                    guia_nombre: v.guia_nombre || "",
                                                                    participantes: Array.isArray(v.participantes) ? v.participantes : [],
                                                                    titular_nombre: [user?.nombre, user?.apellido].filter(Boolean).join(" "),
                                                                    monto: totalVenta,
                                                                },
                                                            })
                                                        }
                                                    />
                                                )}
                                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                                    <div>
                                                        <span className="font-bold">
                                                            {v.id_venta ? `Factura ${v.numero_venta}` : "Pago pendiente"} · Reserva {v.codigo_reserva}
                                                        </span>
                                                        <p className="text-xs text-muted-foreground">
                                                            Tour: {v.tour_nombre || "—"} · Fecha salida: {v.salida_fecha || v.fecha_venta} · Estado reserva: <strong>{displayReservaEstado}</strong>
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        {isFullyPaid ? (
                                                            <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1">
                                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                                                Pago completado
                                                            </Badge>
                                                        ) : hasPendingAbono ? (
                                                            <Badge variant="secondary" className="bg-amber-500/15 text-amber-800 border-amber-500/40">
                                                                Comprobante en revisión
                                                            </Badge>
                                                        ) : abonadoAprobado > 0 ? (
                                                            <Badge variant="outline" className="border-blue-500/40 text-blue-700">
                                                                Pago parcial
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline" className="border-amber-500/40 text-amber-700">
                                                                Pago pendiente
                                                            </Badge>
                                                        )}
                                                        {!isFullyPaid && saldo > 0 && (
                                                            <Button
                                                                size="sm"
                                                                className="bg-amber-500 hover:bg-amber-600 text-white"
                                                                onClick={() => handleOpenUploadReceipt(v, saldo)}
                                                            >
                                                                <Upload className="h-3.5 w-3.5 mr-1.5" />
                                                                Subir Comprobante
                                                            </Button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="grid grid-cols-3 gap-2 rounded-lg bg-muted/30 p-2.5 text-xs">
                                                    <div><span className="text-muted-foreground block">Total Reserva</span><strong>${totalVenta.toLocaleString("es-CO")} COP</strong></div>
                                                    <div><span className="text-muted-foreground block">Abonado Aprobado</span><strong className="text-emerald-700">${abonadoAprobado.toLocaleString("es-CO")} COP</strong></div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Saldo Pendiente</span>
                                                        <strong className={isFullyPaid ? "text-emerald-700" : "text-amber-700"}>
                                                            ${saldo.toLocaleString("es-CO")} COP {isFullyPaid ? "· Completado" : ""}
                                                        </strong>
                                                    </div>
                                                </div>
                                                {abonos.length > 0 && (
                                                    <div className="border-t pt-2.5 space-y-2">
                                                        <p className="text-xs font-semibold text-muted-foreground">Comprobantes y abonos registrados ({abonos.length})</p>
                                                        {abonos.map((a) => {
                                                            const estadoApr = String(a.estado_aprobacion ?? "APROBADO").toUpperCase();
                                                            const badgeVariant = estadoApr === "APROBADO" ? "default" : estadoApr === "RECHAZADO" ? "destructive" : "secondary";
                                                            const badgeLabel =
                                                                estadoApr === "APROBADO"
                                                                    ? "Pago aprobado"
                                                                    : estadoApr === "RECHAZADO"
                                                                        ? "Rechazado"
                                                                        : isFullyPaid
                                                                            ? "Cerrado (pago completo)"
                                                                            : "En revisión";
                                                            const badgeClass =
                                                                estadoApr === "APROBADO"
                                                                    ? "text-[10px] bg-emerald-600 hover:bg-emerald-600 text-white"
                                                                    : "text-[10px]";
                                                            return (
                                                                <div key={a.id_abono} className="rounded-lg border bg-background px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                                                                    <div className="space-y-0.5">
                                                                        <div className="flex items-center gap-2 flex-wrap">
                                                                            <span className="font-semibold">${Number(a.monto || 0).toLocaleString("es-CO")} COP</span>
                                                                            <span>· {a.metodo_pago || "Transferencia"} · {a.fecha_abono}</span>
                                                                            <Badge variant={badgeVariant} className={badgeClass}>{badgeLabel}</Badge>
                                                                        </div>
                                                                        {a.referencia && <p className="text-muted-foreground">Referencia: {a.referencia}</p>}
                                                                        {a.motivo_rechazo && (
                                                                            <p className="text-destructive font-medium">Motivo de rechazo: {a.motivo_rechazo}</p>
                                                                        )}
                                                                    </div>
                                                                    <div className="flex items-center gap-1.5 flex-wrap">
                                                                        {estadoApr === "APROBADO" && (
                                                                            <Button
                                                                                type="button"
                                                                                size="sm"
                                                                                variant="outline"
                                                                                className="border-emerald-600/40 text-emerald-700 hover:bg-emerald-50"
                                                                                onClick={() =>
                                                                                    openPrintablePaymentReceipt({
                                                                                        receiptNumber: v.numero_venta || `ABONO-${a.id_abono}`,
                                                                                        bookingCode: v.codigo_reserva,
                                                                                        clientName: displayName,
                                                                                        tourName: v.tour_nombre,
                                                                                        paymentDate: a.fecha_abono,
                                                                                        methodName: a.metodo_pago || "Pago registrado",
                                                                                        reference: a.referencia,
                                                                                        statusLabel: "APROBADO",
                                                                                        amount: Number(a.monto || 0),
                                                                                        saleTotal: Number(v.total || 0),
                                                                                        paidTotal: abonadoAprobado,
                                                                                        pendingBalance: saldo,
                                                                                    })
                                                                                }
                                                                            >
                                                                                <Printer className="h-3.5 w-3.5 mr-1" />
                                                                                Recibo PDF
                                                                            </Button>
                                                                        )}
                                                                        {a.tiene_comprobante && (
                                                                            <Button
                                                                                type="button"
                                                                                size="sm"
                                                                                variant="outline"
                                                                                onClick={() => handleViewOwnReceipt(a.id_abono)}
                                                                            >
                                                                                <FileText className="h-3.5 w-3.5 mr-1" />
                                                                                Ver comprobante
                                                                            </Button>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })
                                )}
                                <TablePagination
                                    currentPage={paymentsPagination.currentPage}
                                    totalPages={paymentsPagination.totalPages}
                                    totalItems={paymentsPagination.totalItems}
                                    itemsPerPage={paymentsPagination.itemsPerPage}
                                    onPageChange={paymentsPagination.goToPage}
                                    onItemsPerPageChange={paymentsPagination.setItemsPerPage}
                                    itemsLabel="pagos"
                                />
                            </CardContent>
                        </Card>
                    )}

                    {activeSection === "perfil" && (
                        <Card className="max-w-2xl">
                            <CardHeader>
                                <CardTitle>Mi Perfil de Turista</CardTitle>
                                <CardDescription>Actualiza tus datos personales permitidos</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        toast.success("Datos personales actualizados correctamente.");
                                    }}
                                    className="space-y-4 text-sm"
                                >
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <label className="font-medium">Nombre</label>
                                            <Input
                                                value={profileForm.nombre}
                                                onChange={(e) => setProfileForm((p) => ({ ...p, nombre: e.target.value }))}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="font-medium">Apellido</label>
                                            <Input
                                                value={profileForm.apellido}
                                                onChange={(e) => setProfileForm((p) => ({ ...p, apellido: e.target.value }))}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="font-medium">Teléfono</label>
                                            <PhoneInput
                                                value={profileForm.telefono}
                                                onChange={(val) => setProfileForm((p) => ({ ...p, telefono: val }))}
                                            />
                                        </div>
                                        <div className="space-y-1">
                                            <label className="font-medium">Correo electrónico (identidad)</label>
                                            <Input disabled value={user?.correo || ""} />
                                        </div>
                                    </div>
                                    <div className="space-y-1">
                                        <label className="font-medium">Preferencias de viaje</label>
                                        <Textarea
                                            rows={2}
                                            value={profileForm.preferencias}
                                            onChange={(e) => setProfileForm((p) => ({ ...p, preferencias: e.target.value }))}
                                            placeholder="Horarios preferidos, intereses culturales, alimentación..."
                                        />
                                    </div>
                                    <Button type="submit" className="bg-amber-500 hover:bg-amber-600 text-white">
                                        Guardar Mis Datos
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}
                </main>
            </div>

            {/* Ventana flotante de detalle + mapa interactivo */}
            <Dialog open={detailModal.open} onOpenChange={(open) => setDetailModal((prev) => ({ ...prev, open }))}>
                <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[580px] max-h-[88vh] flex flex-col p-0 gap-0 overflow-hidden">
                    <div className="px-6 py-4 border-b">
                        <DialogHeader className="text-left">
                            <DialogTitle>{detailModal.title}</DialogTitle>
                            <DialogDescription>Información detallada y recorrido de la experiencia</DialogDescription>
                        </DialogHeader>
                    </div>
                    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 text-sm leading-relaxed">
                        {detailModal.lines.map((line, i) => (
                            <p key={i}>
                                <span className="font-semibold">{line.label}:</span> {line.value || "—"}
                            </p>
                        ))}
                        {detailModal.tour && (
                            <div className="pt-2">
                                <TourRouteMiniMap tour={detailModal.tour} height="220px" />
                            </div>
                        )}
                    </div>
                    <DialogFooter className="px-6 py-4 border-t bg-background">
                        <Button variant="outline" onClick={() => setDetailModal({ open: false, title: "", lines: [], tour: null })}>
                            Cerrar
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Modal para subir comprobante de pago */}
            <Dialog open={receiptModal.open} onOpenChange={(open) => setReceiptModal((prev) => ({ ...prev, open }))}>
                <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[540px] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
                    <div className="px-6 py-4 border-b">
                        <DialogHeader className="text-left space-y-1 pr-6">
                            <DialogTitle>Subir Comprobante de Pago</DialogTitle>
                            <DialogDescription className="text-xs leading-relaxed">
                                {receiptModal.codigo_reserva ? (
                                    <>
                                        Reserva <strong className="text-foreground">{receiptModal.codigo_reserva}</strong> · {receiptModal.tour_nombre}
                                        {" · "}Saldo pendiente:{" "}
                                        <strong className="text-amber-600">${Number(receiptModal.saldo || 0).toLocaleString("es-CO")} COP</strong>
                                    </>
                                ) : (
                                    "Adjunta el comprobante de tu pago para validación administrativa."
                                )}
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                    <form onSubmit={handleSubmitReceiptPayment} className="flex flex-col flex-1 min-h-0 min-w-0">
                        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 text-sm min-w-0">
                            <div className="space-y-1.5 min-w-0">
                                <label className="text-sm font-medium block">Reserva a pagar *</label>
                                {paymentItems.length > 0 ? (
                                    <Select
                                        value={receiptModal.id_reserva ? String(receiptModal.id_reserva) : ""}
                                        onValueChange={(value) => {
                                            const chosen = paymentItems.find((item) => String(item.id_reserva) === String(value));
                                            const ab = Array.isArray(chosen?.abonos) ? chosen.abonos : [];
                                            const apr = ab
                                                .filter((a) => String(a.estado_aprobacion ?? "APROBADO").toUpperCase() === "APROBADO")
                                                .reduce((s, a) => s + Number(a.monto ?? 0), 0);
                                            const nextSaldo = Math.max(0, Number(chosen?.total ?? 0) - apr);
                                            setReceiptModal((prev) => ({
                                                ...prev,
                                                id_reserva: Number(value),
                                                codigo_reserva: chosen?.codigo_reserva || `#${value}`,
                                                tour_nombre: chosen?.tour_nombre || "Tour",
                                                saldo: nextSaldo,
                                                monto: nextSaldo > 0 ? String(nextSaldo) : prev.monto,
                                            }));
                                        }}
                                    >
                                        <SelectTrigger className="w-full min-w-0 overflow-hidden [&_[data-slot=select-value]]:block [&_[data-slot=select-value]]:truncate">
                                            <SelectValue placeholder="Selecciona tu reserva" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {paymentItems.map((item) => (
                                                <SelectItem key={item.id_reserva} value={String(item.id_reserva)}>
                                                    {item.codigo_reserva} · {item.tour_nombre} (${Number(item.total || 0).toLocaleString("es-CO")} COP)
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                ) : (
                                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 flex items-center justify-between gap-2">
                                        <span>No tienes reservas activas aún. Crea una reserva primero para asociar el pago.</span>
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="shrink-0"
                                            onClick={() => {
                                                setReceiptModal((prev) => ({ ...prev, open: false }));
                                                navigate("/turista/reservas");
                                            }}
                                        >
                                            Reservar
                                        </Button>
                                    </div>
                                )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
                                <div className="space-y-1.5 min-w-0">
                                    <label className="text-sm font-medium block">Monto pagado (COP) *</label>
                                    <Input
                                        className="w-full min-w-0"
                                        type="number"
                                        min={1}
                                        value={receiptModal.monto}
                                        onChange={(e) => setReceiptModal((prev) => ({ ...prev, monto: e.target.value }))}
                                        placeholder="Ej: 120000"
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5 min-w-0">
                                    <label className="text-sm font-medium block">Método de pago *</label>
                                    <Select
                                        value={receiptModal.id_metodo_pago}
                                        onValueChange={(value) => setReceiptModal((prev) => ({ ...prev, id_metodo_pago: value }))}
                                    >
                                        <SelectTrigger className="w-full min-w-0">
                                            <SelectValue placeholder="Seleccione método" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {(paymentMethods.length > 0
                                                ? paymentMethods
                                                : [
                                                      { id_metodo_pago: 4, nombre: "Transferencia Bancaria" },
                                                      { id_metodo_pago: 5, nombre: "PSE" },
                                                      { id_metodo_pago: 2, nombre: "Tarjeta de Crédito" },
                                                      { id_metodo_pago: 3, nombre: "Tarjeta de Débito" },
                                                      { id_metodo_pago: 1, nombre: "Efectivo" },
                                                  ]
                                            ).map((m) => (
                                                <SelectItem key={m.id_metodo_pago} value={String(m.id_metodo_pago)}>
                                                    {m.nombre}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>

                            <div className="space-y-1.5 min-w-0">
                                <label className="text-sm font-medium block">Número de referencia / comprobante</label>
                                <Input
                                    className="w-full min-w-0"
                                    value={receiptModal.referencia}
                                    onChange={(e) => setReceiptModal((prev) => ({ ...prev, referencia: e.target.value }))}
                                    placeholder="Ej: NEQUI-984512 o Transferencia Bancolombia"
                                />
                            </div>

                            <div className="space-y-1.5 min-w-0">
                                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                    <label className="text-sm font-medium">Comprobante de pago *</label>
                                    <span className="text-[11px] text-muted-foreground">JPG, PNG, WEBP o PDF · máx. 5 MB</span>
                                </div>
                                <div className="rounded-lg border border-dashed border-border bg-muted/20 p-2.5">
                                    <Input
                                        className="w-full min-w-0 cursor-pointer border-0 bg-transparent p-0 text-xs shadow-none focus-visible:ring-0 file:mr-3 file:rounded-md file:border-0 file:bg-amber-500/15 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-amber-700 hover:file:bg-amber-500/25"
                                        type="file"
                                        accept="image/jpeg,image/png,image/webp,application/pdf,.jpg,.jpeg,.png,.webp,.pdf"
                                        onChange={(e) => {
                                            const file = e.target.files?.[0] ?? null;
                                            const errMsg = file ? validateReceiptFile(file) : "";
                                            setReceiptModal((prev) => ({
                                                ...prev,
                                                file: errMsg ? null : file,
                                                fileError: errMsg,
                                            }));
                                        }}
                                    />
                                </div>
                                {receiptModal.file && !receiptModal.fileError && (
                                    <p className="text-xs text-emerald-700 flex items-center gap-1.5 truncate">
                                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                        <span className="truncate">{receiptModal.file.name}</span>
                                        <span className="shrink-0 text-muted-foreground">({(receiptModal.file.size / 1024 / 1024).toFixed(2)} MB)</span>
                                    </p>
                                )}
                                {receiptModal.fileError && (
                                    <p className="text-xs font-medium text-destructive">{receiptModal.fileError}</p>
                                )}
                            </div>

                            <div className="space-y-1.5 min-w-0">
                                <label className="text-sm font-medium block">Observaciones (opcional)</label>
                                <Textarea
                                    className="w-full min-w-0 resize-none"
                                    rows={2}
                                    value={receiptModal.observaciones}
                                    onChange={(e) => setReceiptModal((prev) => ({ ...prev, observaciones: e.target.value }))}
                                    placeholder="Detalles adicionales del pago..."
                                />
                            </div>
                        </div>

                        <DialogFooter className="px-6 py-4 border-t bg-background flex-row justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={receiptModal.submitting}
                                onClick={() => setReceiptModal((prev) => ({ ...prev, open: false }))}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                className="bg-amber-500 hover:bg-amber-600 text-white"
                                disabled={receiptModal.submitting || !receiptModal.id_reserva}
                            >
                                <Upload className="h-4 w-4 mr-1.5" />
                                {receiptModal.submitting ? "Enviando..." : "Enviar Comprobante"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal de celebración cuando el tour queda pagado */}
            <PaidTourCelebrationModal
                open={celebrationModal.open}
                onOpenChange={(open) => setCelebrationModal((prev) => ({ ...prev, open }))}
                data={celebrationModal.data}
                onGoToBookings={() => navigate("/turista/mis-reservas")}
            />

            {/* Modal para calificar tour y guía (1–5 estrellas) */}
            <Dialog open={reviewModal.open} onOpenChange={(open) => setReviewModal((prev) => ({ ...prev, open }))}>
                <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[500px] p-0 gap-0 overflow-hidden">
                    <div className="px-6 py-4 border-b">
                        <DialogHeader className="text-left">
                            <DialogTitle>Califica tu experiencia</DialogTitle>
                            <DialogDescription className="text-xs">
                                {reviewModal.tour_nombre} · Reserva {reviewModal.codigo_reserva}
                            </DialogDescription>
                        </DialogHeader>
                    </div>
                    <form onSubmit={handleSubmitReview}>
                        <div className="px-6 py-4 space-y-4 text-sm">
                            <div className="space-y-1.5">
                                <label className="text-sm font-semibold block">¿Cómo calificas el tour? *</label>
                                <div className="flex items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setReviewModal((p) => ({ ...p, calificacion_tour: star }))}
                                            className="p-1 transition-transform hover:scale-110"
                                            aria-label={`${star} estrellas para el tour`}
                                        >
                                            <Star
                                                className="h-7 w-7"
                                                style={{
                                                    color: "#FF7A00",
                                                    fill: star <= reviewModal.calificacion_tour ? "#FF7A00" : "none",
                                                }}
                                            />
                                        </button>
                                    ))}
                                    <span className="ml-2 text-xs font-semibold text-muted-foreground">
                                        {reviewModal.calificacion_tour} / 5
                                    </span>
                                </div>
                                <Textarea
                                    rows={2}
                                    value={reviewModal.comentario_tour}
                                    onChange={(e) => setReviewModal((p) => ({ ...p, comentario_tour: e.target.value }))}
                                    placeholder="Cuéntanos qué fue lo que más te gustó del recorrido..."
                                />
                            </div>

                            <div className="space-y-1.5 border-t pt-3">
                                <label className="text-sm font-semibold block">¿Cómo calificas a tu guía?</label>
                                <div className="flex items-center gap-1.5">
                                    {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                            key={star}
                                            type="button"
                                            onClick={() => setReviewModal((p) => ({ ...p, calificacion_guia: star }))}
                                            className="p-1 transition-transform hover:scale-110"
                                            aria-label={`${star} estrellas para el guía`}
                                        >
                                            <Star
                                                className="h-6 w-6"
                                                style={{
                                                    color: "#2E7D32",
                                                    fill: star <= reviewModal.calificacion_guia ? "#2E7D32" : "none",
                                                }}
                                            />
                                        </button>
                                    ))}
                                    <span className="ml-2 text-xs font-semibold text-muted-foreground">
                                        {reviewModal.calificacion_guia} / 5
                                    </span>
                                </div>
                                <Textarea
                                    rows={2}
                                    value={reviewModal.comentario_guia}
                                    onChange={(e) => setReviewModal((p) => ({ ...p, comentario_guia: e.target.value }))}
                                    placeholder="Comentarios sobre el acompañamiento del guía (opcional)..."
                                />
                            </div>
                        </div>
                        <DialogFooter className="px-6 py-4 border-t bg-muted/10 flex-row justify-end gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                disabled={reviewModal.submitting}
                                onClick={() => setReviewModal((p) => ({ ...p, open: false }))}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="submit"
                                className="bg-amber-500 hover:bg-amber-600 text-white"
                                disabled={reviewModal.submitting}
                            >
                                <Star className="h-4 w-4 mr-1.5 fill-white" />
                                {reviewModal.submitting ? "Guardando..." : "Enviar calificación"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <WhatsAppFloatingButton />
        </div>
    );
}
