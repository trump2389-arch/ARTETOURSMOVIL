import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
    ArrowLeft,
    Clock,
    Eye,
    MapPin,
    Search,
    Users,
    Compass,
    CheckCircle2,
    XCircle,
    Info,
    SlidersHorizontal,
    Star,
} from "lucide-react";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { ImageWithFallback } from "@/shared/components/figma/ImageWithFallback";
import { TourRouteMiniMap } from "@/shared/components/TourRouteMiniMap";
import { WhatsAppFloatingButton } from "@/shared/components/WhatsAppFloatingButton";
import { Badge } from "@/shared/components/ui/badge";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import { TablePagination } from "@/features/admin/components/TablePagination";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { getTourImageUrl, mockCategoriasTour, mockTours } from "@/features/admin/tours/tourServices";
import { api, isApiConfigured } from "@/shared/lib/api";
import { useAuth } from "@/features/auth/AuthProvider";

export function PublicToursPage() {
    const { status, user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [email, setEmail] = useState("");
    const [subscribed, setSubscribed] = useState(false);

    const [tours, setTours] = useState([]);
    const [categories, setCategories] = useState([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState(() => searchParams.get("q") || "");
    const [selectedCategory, setSelectedCategory] = useState(() => searchParams.get("cat") || "all");
    const [minPeople, setMinPeople] = useState(() => Number(searchParams.get("pax") || 0) || 0);
    const [desiredDate, setDesiredDate] = useState(() => searchParams.get("date") || "");
    const [sortBy, setSortBy] = useState("default");
    const [detailTour, setDetailTour] = useState(null);
    const [detailReviews, setDetailReviews] = useState([]);

    useEffect(() => {
        if (!detailTour || !isApiConfigured) {
            setDetailReviews([]);
            return;
        }
        let active = true;
        const tid = detailTour.id_tour ?? detailTour.id;
        api.get(`/public/reviews?tourId=${tid}`)
            .then((rows) => {
                if (active) setDetailReviews(Array.isArray(rows) ? rows : []);
            })
            .catch(() => {
                if (active) setDetailReviews([]);
            });
        return () => { active = false; };
    }, [detailTour]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: "instant" });
    }, []);

    useEffect(() => {
        let active = true;
        if (!isApiConfigured) {
            setTours((mockTours ?? []).filter((t) => (t.estado ?? t.status) === "ACTIVO"));
            setCategories(mockCategoriasTour ?? []);
            setLoading(false);
            return () => { active = false; };
        }
        setLoading(true);
        Promise.all([
            api.get("/public/tours"),
            api.get("/public/categories").catch(() => []),
        ])
            .then(([toursData, categoriesData]) => {
                if (!active) return;
                const list = Array.isArray(toursData) ? toursData : toursData?.data ?? [];
                const cats = Array.isArray(categoriesData) ? categoriesData : categoriesData?.data ?? [];
                setTours(list);
                setCategories(cats);
            })
            .catch(() => {
                if (!active) return;
                setTours((mockTours ?? []).filter((t) => (t.estado ?? t.status) === "ACTIVO"));
                setCategories(mockCategoriasTour ?? []);
            })
            .finally(() => {
                if (active) setLoading(false);
            });
        return () => { active = false; };
    }, []);

    const getCategoryName = (tour) => {
        if (tour?.categoria_nombre) return tour.categoria_nombre;
        const found = categories.find(
            (c) => Number(c.id_categoria ?? c.id) === Number(tour?.id_categoria)
        );
        return found?.nombre || "Experiencia";
    };

    const filteredTours = useMemo(() => {
        const q = searchTerm.trim().toLowerCase();
        const filtered = tours.filter((tour) => {
            const catVal = String(selectedCategory || "all").trim();
            const matchesCategory =
                catVal === "all" ||
                String(tour.id_categoria ?? "") === catVal ||
                getCategoryName(tour).toLowerCase() === catVal.toLowerCase();
            if (!matchesCategory) return false;
            if (minPeople > 0 && Number(tour.capacidad_maxima ?? 999) < minPeople) return false;
            if (!q) return true;
            const haystack = [
                tour.nombre,
                tour.descripcion,
                tour.destino,
                tour.punto_encuentro,
                getCategoryName(tour),
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();
            return haystack.includes(q);
        });

        if (sortBy === "price_asc") {
            return [...filtered].sort((a, b) => Number(a.precio_base ?? 0) - Number(b.precio_base ?? 0));
        }
        if (sortBy === "price_desc") {
            return [...filtered].sort((a, b) => Number(b.precio_base ?? 0) - Number(a.precio_base ?? 0));
        }
        if (sortBy === "duration_asc") {
            return [...filtered].sort((a, b) => Number(a.duracion_horas ?? 0) - Number(b.duracion_horas ?? 0));
        }
        return filtered;
    }, [tours, categories, searchTerm, selectedCategory, minPeople, sortBy]);

    const pagination = usePagination(filteredTours);

    const getReserveHref = (tour) => {
        const tourId = tour.id_tour ?? tour.id;
        if (status === "authenticated") {
            const role = String(user?.rol ?? user?.roles?.[0] ?? "").toUpperCase();
            if (role === "TURISTA") return `/turista/reservas?tourId=${tourId}`;
            return `/admin/reservas`;
        }
        return `/login?redirect=${encodeURIComponent(`/turista/reservas?tourId=${tourId}`)}`;
    };

    return (
        <div className="min-h-screen flex flex-col bg-[#fffdf9]">
            <Navbar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

            {/* Hero / Encabezado del catálogo */}
            <section
                className="border-b border-orange-100 py-12"
                style={{
                    background: "linear-gradient(135deg, #fff7ed 0%, #f0faf0 100%)",
                }}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="space-y-2 max-w-2xl">
                            <Link
                                to="/"
                                className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#FF7A00] transition-colors"
                            >
                                <ArrowLeft className="w-4 h-4" />
                                Volver al inicio
                            </Link>
                            <div className="flex items-center gap-2">
                                <span
                                    className="text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full"
                                    style={{ background: "#e8f5e9", color: "#2E7D32" }}
                                >
                                    Catálogo completo
                                </span>
                                <span className="text-xs font-medium text-gray-500">
                                    {tours.length} {tours.length === 1 ? "tour disponible" : "tours disponibles"}
                                </span>
                            </div>
                            <h1 className="text-3xl sm:text-4xl font-bold text-gray-900">
                                Todos los tours creados en ArteTours
                            </h1>
                            <p className="text-gray-600 text-base">
                                Explora todas nuestras experiencias activas en Medellín y Antioquia, consulta detalles completos y reserva tu cupo.
                            </p>
                        </div>
                    </div>

                    {/* Barra de búsqueda y filtros */}
                    <div className="mt-8 bg-white rounded-2xl border border-orange-100 shadow-sm p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
                        <div className="relative md:col-span-6">
                            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                            <Input
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                placeholder="Buscar por nombre, destino, categoría o punto de encuentro..."
                                className="pl-9 bg-white"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <select
                                aria-label="Filtrar por categoría"
                                value={selectedCategory}
                                onChange={(e) => setSelectedCategory(e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                            >
                                <option value="all">Todas las categorías</option>
                                {categories.map((cat) => (
                                    <option
                                        key={cat.id_categoria ?? cat.id}
                                        value={String(cat.id_categoria ?? cat.id)}
                                    >
                                        {cat.nombre}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div className="md:col-span-3 flex items-center gap-2">
                            <SlidersHorizontal className="w-4 h-4 text-gray-400 shrink-0" />
                            <select
                                aria-label="Ordenar tours"
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value)}
                                className="w-full h-9 rounded-md border border-input bg-white px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                            >
                                <option value="default">Orden original</option>
                                <option value="price_asc">Menor precio</option>
                                <option value="price_desc">Mayor precio</option>
                                <option value="duration_asc">Menor duración</option>
                            </select>
                        </div>
                    </div>
                    {(desiredDate || minPeople > 0) && (
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                            <span className="text-gray-600 font-medium">Filtros de búsqueda:</span>
                            {desiredDate && (
                                <Badge variant="secondary" className="bg-white border border-orange-200">
                                    Fecha deseada: {desiredDate}
                                </Badge>
                            )}
                            {minPeople > 0 && (
                                <Badge variant="secondary" className="bg-white border border-orange-200">
                                    Mín. {minPeople} persona{minPeople > 1 ? "s" : ""}
                                </Badge>
                            )}
                            <button
                                type="button"
                                className="text-[#FF7A00] font-medium hover:underline ml-1"
                                onClick={() => {
                                    setDesiredDate("");
                                    setMinPeople(0);
                                    setSelectedCategory("all");
                                    setSearchTerm("");
                                    setSearchParams({});
                                }}
                            >
                                Limpiar búsqueda
                            </button>
                        </div>
                    )}
                </div>
            </section>

            {/* Listado de todos los tours */}
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10">
                {loading ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {[1, 2, 3, 4, 5, 6].map((idx) => (
                            <div
                                key={idx}
                                className="bg-white rounded-2xl border border-orange-100 overflow-hidden shadow-sm animate-pulse"
                            >
                                <div className="h-48 bg-orange-50" />
                                <div className="p-5 space-y-3">
                                    <div className="h-4 bg-gray-200 rounded w-1/3" />
                                    <div className="h-5 bg-gray-200 rounded w-3/4" />
                                    <div className="h-4 bg-gray-100 rounded w-full" />
                                    <div className="h-9 bg-gray-100 rounded w-full mt-4" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : filteredTours.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-orange-100 p-12 text-center space-y-3">
                        <Compass className="w-10 h-10 text-[#FF7A00] mx-auto opacity-75" />
                        <h2 className="text-lg font-semibold text-gray-900">
                            No encontramos tours con esos filtros
                        </h2>
                        <p className="text-sm text-gray-500">
                            Intenta limpiar la búsqueda o seleccionar otra categoría para ver todos los tours disponibles.
                        </p>
                        {(searchTerm || selectedCategory !== "all") && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setSearchTerm("");
                                    setSelectedCategory("all");
                                    setSortBy("default");
                                }}
                            >
                                Limpiar filtros
                            </Button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {pagination.paginatedItems.map((tour) => {
                                const id = tour.id_tour ?? tour.id;
                                const nombre = tour.nombre ?? tour.name;
                                const categoria = getCategoryName(tour);
                                const precio = Number(tour.precio_base ?? tour.price ?? 0);
                                const duracion = tour.duracion_horas ?? tour.duration;
                                const capacidad = tour.capacidad_maxima ?? tour.capacity;
                                return (
                                    <article
                                        key={id}
                                        className="bg-white rounded-2xl border border-orange-100/90 overflow-hidden shadow-sm hover:shadow-lg transition-all duration-300 flex flex-col justify-between group"
                                    >
                                        <div>
                                            <div className="relative h-48 bg-muted overflow-hidden">
                                                <ImageWithFallback
                                                    src={getTourImageUrl(tour)}
                                                    alt={nombre}
                                                    loading="lazy"
                                                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                                />
                                                <span
                                                    className="absolute top-3 left-3 px-3 py-1 rounded-full text-xs font-semibold text-white shadow-sm"
                                                    style={{ background: "rgba(46, 125, 50, 0.92)" }}
                                                >
                                                    {categoria}
                                                </span>
                                                {tour.dificultad && (
                                                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-white/90 text-gray-800 shadow-sm">
                                                        {tour.dificultad}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="p-5 space-y-3">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="space-y-1 min-w-0">
                                                        <h2 className="font-bold text-lg text-gray-900 leading-snug line-clamp-2">
                                                            {nombre}
                                                        </h2>
                                                        <div className="flex items-center gap-1 text-xs">
                                                            <Star
                                                                className="w-3.5 h-3.5 shrink-0"
                                                                style={{
                                                                    color: "#FF7A00",
                                                                    fill: tour.rating_promedio ? "#FF7A00" : "none",
                                                                }}
                                                            />
                                                            <span className="font-semibold text-gray-700">
                                                                {tour.rating_promedio ? Number(tour.rating_promedio).toFixed(1) : "Nuevo"}
                                                            </span>
                                                            {Number(tour.total_resenas ?? 0) > 0 && (
                                                                <span className="text-gray-400">({tour.total_resenas})</span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="text-right shrink-0">
                                                        <span className="block text-[11px] text-gray-400">Desde</span>
                                                        <span className="font-bold text-base" style={{ color: "#FF7A00" }}>
                                                            ${precio.toLocaleString("es-CO")}
                                                        </span>
                                                        <span className="block text-[10px] text-gray-400">COP</span>
                                                    </div>
                                                </div>

                                                <p className="text-sm text-gray-600 line-clamp-2 min-h-[2.5rem]">
                                                    {tour.descripcion || "Experiencia turística guiada en Medellín."}
                                                </p>

                                                <div className="space-y-1.5 text-xs text-gray-500 pt-1">
                                                    <p className="flex items-center gap-1.5">
                                                        <Clock className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                                                        <span>Duración: {duracion ? `${duracion} horas` : "Por confirmar"}</span>
                                                    </p>
                                                    <p className="flex items-center gap-1.5">
                                                        <Users className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                                                        <span>Capacidad máx.: {capacidad || 12} personas</span>
                                                    </p>
                                                    <p className="flex items-center gap-1.5">
                                                        <MapPin className="w-3.5 h-3.5 text-[#FF7A00] shrink-0" />
                                                        <span className="truncate" title={tour.punto_encuentro || tour.destino || "Medellín"}>
                                                            Encuentro: {tour.punto_encuentro || tour.destino || "Medellín"}
                                                        </span>
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="px-5 py-4 border-t border-orange-50 bg-orange-50/20 flex items-center gap-2.5">
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="flex-1 gap-1.5"
                                                onClick={() => setDetailTour(tour)}
                                            >
                                                <Eye className="w-4 h-4" />
                                                Ver detalle
                                            </Button>
                                            <Link
                                                to={getReserveHref(tour)}
                                                className="flex-1 inline-flex items-center justify-center h-8 px-3 text-white text-sm font-semibold rounded-md transition-opacity hover:opacity-90"
                                                style={{ background: "#FF7A00" }}
                                            >
                                                Reservar
                                            </Link>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>

                        <div className="mt-8 bg-white rounded-2xl border border-orange-100 px-5 pb-4 pt-1 shadow-xs">
                            <TablePagination
                                currentPage={pagination.currentPage}
                                totalPages={pagination.totalPages}
                                totalItems={pagination.totalItems}
                                itemsPerPage={pagination.itemsPerPage}
                                onPageChange={pagination.goToPage}
                                onItemsPerPageChange={pagination.setItemsPerPage}
                                itemsLabel="tours"
                            />
                        </div>
                    </>
                )}
            </main>

            <Footer
                email={email}
                setEmail={setEmail}
                subscribed={subscribed}
                setSubscribed={setSubscribed}
            />

            {/* Modal de detalle del tour */}
            <Dialog open={Boolean(detailTour)} onOpenChange={(open) => !open && setDetailTour(null)}>
                <DialogContent className="w-[calc(100vw-2rem)] sm:max-w-[600px] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden">
                    {detailTour && (
                        <>
                            <div className="h-48 w-full bg-muted overflow-hidden shrink-0">
                                <ImageWithFallback
                                    src={getTourImageUrl(detailTour)}
                                    alt={detailTour.nombre}
                                    className="w-full h-full object-cover"
                                />
                            </div>
                            <div className="px-6 py-4 border-b">
                                <DialogHeader className="text-left space-y-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <Badge variant="secondary">{getCategoryName(detailTour)}</Badge>
                                        {detailTour.dificultad && (
                                            <Badge variant="outline">{detailTour.dificultad}</Badge>
                                        )}
                                        <span className="ml-auto font-bold text-base" style={{ color: "#FF7A00" }}>
                                            ${Number(detailTour.precio_base ?? 0).toLocaleString("es-CO")} COP
                                        </span>
                                    </div>
                                    <DialogTitle className="text-xl pt-1">{detailTour.nombre}</DialogTitle>
                                    <DialogDescription className="text-xs leading-relaxed">
                                        {detailTour.destino || "Medellín, Antioquia"}
                                    </DialogDescription>
                                </DialogHeader>
                            </div>
                            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3 text-sm">
                                <p className="text-gray-700 leading-relaxed">
                                    {detailTour.descripcion || "Sin descripción detallada."}
                                </p>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs bg-muted/30 rounded-lg p-3 border">
                                    <p><span className="font-semibold">Duración:</span> {detailTour.duracion_horas || 3} horas</p>
                                    <p><span className="font-semibold">Capacidad máx.:</span> {detailTour.capacidad_maxima || 12} personas</p>
                                    <p className="sm:col-span-2"><span className="font-semibold">Punto de encuentro:</span> {detailTour.punto_encuentro || "Por confirmar"}</p>
                                    {(detailTour.edad_minima != null || detailTour.edad_maxima != null) && (
                                        <p className="sm:col-span-2">
                                            <span className="font-semibold">Edad recomendada:</span>{" "}
                                            {detailTour.edad_minima ?? 0} a {detailTour.edad_maxima ?? "sin límite"} años
                                        </p>
                                    )}
                                </div>
                                {detailTour.incluye && (
                                    <div className="flex items-start gap-2 text-xs">
                                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                        <p><span className="font-semibold text-gray-900">Incluye:</span> {detailTour.incluye}</p>
                                    </div>
                                )}
                                {detailTour.no_incluye && (
                                    <div className="flex items-start gap-2 text-xs">
                                        <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                                        <p><span className="font-semibold text-gray-900">No incluye:</span> {detailTour.no_incluye}</p>
                                    </div>
                                )}
                                {detailTour.recomendaciones && (
                                    <div className="flex items-start gap-2 text-xs">
                                        <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                                        <p><span className="font-semibold text-gray-900">Recomendaciones:</span> {detailTour.recomendaciones}</p>
                                    </div>
                                )}
                                {Array.isArray(detailTour.paradas) && detailTour.paradas.length > 0 && (
                                    <div className="border-t pt-3 space-y-1.5 text-xs">
                                        <p className="font-semibold text-gray-900">Paradas del recorrido:</p>
                                        {detailTour.paradas.map((stop, idx) => (
                                            <p key={stop.id_parada ?? idx} className="text-gray-600">
                                                {idx + 1}. <span className="font-medium text-gray-800">{stop.nombre}</span>
                                                {stop.tiempo_permanencia_minutos ? ` (${stop.tiempo_permanencia_minutos} min)` : ""}
                                            </p>
                                        ))}
                                    </div>
                                )}
                                <TourRouteMiniMap tour={detailTour} height="210px" />
                                {detailReviews.length > 0 && (
                                    <div className="border-t pt-3 space-y-2 text-xs">
                                        <p className="font-semibold text-gray-900 flex items-center gap-1.5">
                                            <Star className="w-3.5 h-3.5 text-[#FF7A00] fill-[#FF7A00]" />
                                            Reseñas de viajeros ({detailReviews.length})
                                        </p>
                                        <div className="space-y-2">
                                            {detailReviews.slice(0, 4).map((rev) => (
                                                <div key={rev.id_resena} className="rounded-lg border bg-muted/20 p-2.5 space-y-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-semibold text-gray-800">{rev.turista_nombre || "Viajero"}</span>
                                                        <span className="inline-flex items-center gap-0.5 text-[#FF7A00] font-bold">
                                                            {"★".repeat(Math.max(1, Math.min(5, Number(rev.calificacion || 5))))}
                                                        </span>
                                                    </div>
                                                    {rev.comentario && <p className="text-gray-600">{rev.comentario}</p>}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                            <DialogFooter className="px-6 py-4 border-t bg-background flex-row justify-end gap-2">
                                <Button type="button" variant="outline" onClick={() => setDetailTour(null)}>
                                    Cerrar
                                </Button>
                                <Link
                                    to={getReserveHref(detailTour)}
                                    className="inline-flex items-center justify-center h-9 px-4 text-white text-sm font-semibold rounded-md transition-opacity hover:opacity-90"
                                    style={{ background: "#FF7A00" }}
                                >
                                    Reservar este tour
                                </Link>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
            <WhatsAppFloatingButton />
        </div>
    );
}
