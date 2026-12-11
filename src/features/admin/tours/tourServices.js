import { api, API_URL, isApiConfigured } from "@/shared/lib/api";
import { exportStyledExcel } from "@/shared/lib/exportExcel";

const withMockDelay = (data, ms = 250) =>
    new Promise((resolve) => setTimeout(() => resolve(data), ms));
import { ESTADO_TOUR_OPTIONS, ESTADO_SALIDA_OPTIONS } from "@/shared/constants/dbEnums";

const TOURS_STORAGE_KEY = "artetours_mock_tours";

export const mockCategoriasTour = [
    {
        id_categoria: 1,
        nombre: "Cultural",
        descripcion: "Tours que combinan historia, cultura local y tradición.",
        color: "#2563eb",
        activo: true,
    },
    {
        id_categoria: 2,
        nombre: "City Tour",
        descripcion: "Recorridos urbanos por los puntos emblemáticos de la ciudad.",
        color: "#06b6d4",
        activo: true,
    },
    {
        id_categoria: 3,
        nombre: "Histórico",
        descripcion: "Rutas guiadas por hechos y personajes históricos.",
        color: "#8b5cf6",
        activo: true,
    },
    {
        id_categoria: 4,
        nombre: "Food Tour",
        descripcion: "Experiencias gastronómicas con degustaciones incluidas.",
        color: "#22c55e",
        activo: true,
    },
    {
        id_categoria: 5,
        nombre: "Aventura",
        descripcion: "Actividades al aire libre y experiencias emocionantes.",
        color: "#f97316",
        activo: true,
    },
    {
        id_categoria: 6,
        nombre: "Arte Urbano",
        descripcion: "Grafiti y murales por los barrios más creativos.",
        color: "#ec4899",
        activo: true,
    },
];

export const mockTours = [
    {
        id_tour: 1,
        nombre: "Comuna 13 Tour",
        imagen_url: "https://images.unsplash.com/photo-1693669029454-ab14dd80faaa?w=800&h=500&fit=crop&auto=format",
        id_categoria: 1,
        duracion_horas: 3,
        capacidad_maxima: 12,
        precio_base: 45000,
        estado: "ACTIVO",
        descripcion:
            "Recorrido histórico y artístico por la Comuna 13, visitando murales, escaleras eléctricas y conociendo la transformación social del barrio.",
        punto_encuentro: "Estación San Javier (Metro)",
        destino: "Comuna 13, Medellín",
        dificultad: "MEDIO",
        edad_minima: 8,
        edad_maxima: 80,
        latitud: 6.2442,
        longitud: -75.5812,
        incluye: "Guía bilingüe, audífonos, café de bienvenida",
        no_incluye: "Almuerzo, transporte desde hoteles",
        recomendaciones: "Zapatos cómodos, gorra, bloqueador solar, agua",
        politica_cancelacion: "Cancelación con 48h de antelación para reembolso completo.",
    },
    {
        id_tour: 2,
        nombre: "City Tour Clásico",
        imagen_url: "https://images.unsplash.com/photo-1665419381995-0154f249f41f?w=800&h=500&fit=crop&auto=format",
        id_categoria: 2,
        duracion_horas: 4,
        capacidad_maxima: 15,
        precio_base: 60000,
        estado: "ACTIVO",
        descripcion:
            "Los lugares más emblemáticos de Medellín: Plaza Botero, Centro, Poblado, Parque de los Pies Descalzos y más.",
        punto_encuentro: "Plaza Botero",
        destino: "Centro y Zona Rosa de Medellín",
        dificultad: "FÁCIL",
        edad_minima: null,
        edad_maxima: null,
        latitud: 6.2518,
        longitud: -75.5636,
        incluye: "Transporte en bus, guía, botella de agua",
        no_incluye: "Almuerzo, entradas a museos",
        recomendaciones: "Dinero en efectivo para souvenirs",
        politica_cancelacion: "24h de antelación para reembolso del 80%.",
    },
    {
        id_tour: 3,
        nombre: "Pablo Escobar & Historia",
        id_categoria: 3,
        duracion_horas: 5,
        capacidad_maxima: 10,
        precio_base: 80000,
        estado: "ACTIVO",
        descripcion:
            "Ruta histórica sobre los años 80 y 90 en Medellín: barrio Envigado, Monaco, Loma y contexto histórico.",
        punto_encuentro: "Estación Poblado (Metro)",
        destino: "Envigado y El Poblado",
        dificultad: "MEDIO",
        edad_minima: 16,
        edad_maxima: null,
        latitud: 6.2038,
        longitud: -75.5684,
        incluye: "Guía experto en historia, transporte, agua mineral",
        no_incluye: "Comidas, entradas a sitios privados",
        recomendaciones: "Cámara fotográfica, documento de identidad",
        politica_cancelacion: "Cancelación 72h antes: 100% reembolso.",
    },
    {
        id_tour: 4,
        nombre: "Food Tour San Joaquín",
        imagen_url: "https://images.unsplash.com/photo-1723693407562-bb4fcae76797?w=800&h=500&fit=crop&auto=format",
        id_categoria: 4,
        duracion_horas: 3.5,
        capacidad_maxima: 8,
        precio_base: 55000,
        estado: "ACTIVO",
        descripcion:
            "Degustación de platos típicos en el barrio San Joaquín: arepas, empanadas, bandeja paisa y postres tradicionales.",
        punto_encuentro: "Parque de San Joaquín",
        destino: "Barrio San Joaquín",
        dificultad: "FÁCIL",
        edad_minima: 10,
        edad_maxima: null,
        latitud: 6.2541,
        longitud: -75.5695,
        incluye: "5 degustaciones, guía gastronómico",
        no_incluye: "Bebidas alcohólicas",
        recomendaciones: "Llegar con hambre, alergias informar con antelación",
        politica_cancelacion: "48h antes para reembolso completo.",
    },
    {
        id_tour: 5,
        nombre: "Parque Arví Tour",
        id_categoria: 5,
        duracion_horas: 6,
        capacidad_maxima: 12,
        precio_base: 70000,
        estado: "INACTIVO",
        descripcion:
            "Tour ecológico por el Parque Arví: caminatas, laguna, flora y fauna nativa, almuerzo campestre.",
        punto_encuentro: "Estación Santo Domingo (MetroCable)",
        destino: "Parque Arví, Santa Elena",
        dificultad: "DIFÍCIL",
        edad_minima: 12,
        edad_maxima: 65,
        latitud: 6.279,
        longitud: -75.5056,
        incluye: "Guía naturalista, almuerzo, kit de senderismo",
        no_incluye: "Ropa impermeable, botas",
        recomendaciones: "Ropa de abrigo, botas, repelente",
        politica_cancelacion: "Sujeto a clima. Cancelación 48h.",
    },
    {
        id_tour: 6,
        nombre: "Grafiti Tour Comuna 13",
        imagen_url: "https://images.unsplash.com/photo-1693669029454-ab14dd80faaa?w=800&h=500&fit=crop&auto=format",
        id_categoria: 6,
        duracion_horas: 2,
        capacidad_maxima: 10,
        precio_base: 35000,
        estado: "ACTIVO",
        descripcion:
            "Conoce los mejores murales de la ciudad, la historia detrás de cada obra y los artistas locales.",
        punto_encuentro: "Estación San Javier (Metro)",
        destino: "Comuna 13, Zona de Murales",
        dificultad: "FÁCIL",
        edad_minima: null,
        edad_maxima: null,
        latitud: 6.2455,
        longitud: -75.5832,
        incluye: "Guía experto en arte urbano, mapa de murales",
        no_incluye: "Bebidas, snacks",
        recomendaciones: "Cámara, ropa fresca, gorra",
        politica_cancelacion: "24h antes: reembolso completo.",
    },
];

function syncMockTours(nextTours) {
    mockTours.splice(0, mockTours.length, ...nextTours);
}

export function getStoredTours() {
    if (typeof window === "undefined") {
        return [...mockTours];
    }
    try {
        const raw = window.localStorage.getItem(TOURS_STORAGE_KEY);
        if (!raw) {
            return [...mockTours];
        }
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) {
            return [...mockTours];
        }
        syncMockTours(parsed);
        return [...parsed];
    } catch {
        return [...mockTours];
    }
}

export function persistStoredTours(nextTours) {
    syncMockTours(nextTours);
    if (typeof window === "undefined" || isApiConfigured) {
        return;
    }
    try {
        window.localStorage.setItem(TOURS_STORAGE_KEY, JSON.stringify(nextTours));
    } catch {
        // Ignorar si localStorage alcanza su cuota
    }
}

export const mockSalidasTour = [
    {
        id_salida: 1,
        id_tour: 1,
        id_guia: 1,
        fecha_salida: "2026-06-05",
        hora_salida: "09:00",
        hora_finalizacion: "12:00",
        cupo_maximo: 12,
        cupos_disponibles: 6,
        estado: "DISPONIBLE",
        observaciones: "Traer zapatos cómodos y gorra. Incluye café y empanada al final.",
    },
    {
        id_salida: 2,
        id_tour: 2,
        id_guia: 3,
        fecha_salida: "2026-06-05",
        hora_salida: "14:00",
        hora_finalizacion: "18:00",
        cupo_maximo: 15,
        cupos_disponibles: 13,
        estado: "DISPONIBLE",
        observaciones: "Transporte incluido en bus climatizado.",
    },
    {
        id_salida: 3,
        id_tour: 4,
        id_guia: 2,
        fecha_salida: "2026-06-04",
        hora_salida: "18:00",
        hora_finalizacion: "21:30",
        cupo_maximo: 8,
        cupos_disponibles: 0,
        estado: "COMPLETA",
        observaciones: "Alergias reportadas en lista de pasajeros.",
    },
    {
        id_salida: 4,
        id_tour: 6,
        id_guia: 1,
        fecha_salida: "2026-06-06",
        hora_salida: "10:00",
        hora_finalizacion: "12:00",
        cupo_maximo: 10,
        cupos_disponibles: 10,
        estado: "PROGRAMADA",
        observaciones: "Recorrido con artista invitado.",
    },
    {
        id_salida: 5,
        id_tour: 3,
        id_guia: 5,
        fecha_salida: "2026-06-03",
        hora_salida: "08:30",
        hora_finalizacion: "13:30",
        cupo_maximo: 10,
        cupos_disponibles: 10,
        estado: "FINALIZADA",
        observaciones: "Tour completado sin novedades.",
    },
    {
        id_salida: 6,
        id_tour: 5,
        id_guia: null,
        fecha_salida: "2026-06-10",
        hora_salida: "07:00",
        hora_finalizacion: "",
        cupo_maximo: 12,
        cupos_disponibles: 12,
        estado: "CANCELADA",
        observaciones: "Cancelado por clima adverso.",
    },
];

export const mockResenasTour = [
    {
        id_resena: 1,
        id_tour: 1,
        calificacion: 5,
    },
];

export const emptyTourForm = {
    nombre: "",
    imagen_url: "",
    id_categoria: null,
    duracion_horas: "",
    capacidad_maxima: 12,
    precio_base: 0,
    estado: "BORRADOR",
    descripcion: "",
    punto_encuentro: "",
    destino: "",
    dificultad: "",
    edad_minima: null,
    edad_maxima: null,
    latitud: "",
    longitud: "",
    punto_encuentro_latitud: null,
    punto_encuentro_longitud: null,
    destino_latitud: null,
    destino_longitud: null,
    requiere_paradas: false,
    paradas: [],
    costos: [],
    participantes_previstos: 10,
    margen_ganancia_porcentaje: 30,
    tipo_margen: "RECARGO",
    modelo_precio: "CALCULADO",
    precio_manual: null,
    medio_transporte: "CAR",
    distancia_total_metros: null,
    tiempo_desplazamiento_minutos: null,
    tiempo_permanencia_minutos: 0,
    ruta_geometria: null,
    incluye: "",
    no_incluye: "",
    recomendaciones: "",
    politica_cancelacion: "",
};

export const emptyTourTypeForm = {
    nombre: "",
    descripcion: "",
    activo: true,
};

export const emptyGroupForm = {
    id_tour: null,
    id_guia: null,
    fecha_salida: new Date().toISOString().split("T")[0],
    hora_salida: "09:00",
    hora_finalizacion: "",
    cupo_maximo: 12,
    cupos_disponibles: 12,
    estado: "PROGRAMADA",
    observaciones: "",
};

export const SALIDA_STATUS_OPTIONS = [
    { value: "all", label: "Todos" },
    ...ESTADO_SALIDA_OPTIONS,
];

export const TOUR_STATUS_OPTIONS = [
    { value: "all", label: "Todos" },
    ...ESTADO_TOUR_OPTIONS,
];

const FALLBACK_TOUR_IMAGES = [
    "https://images.unsplash.com/photo-1671240434571-a21d691f713b?w=800&h=500&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1693669029454-ab14dd80faaa?w=800&h=500&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1665419381995-0154f249f41f?w=800&h=500&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1723693407562-bb4fcae76797?w=800&h=500&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1661625136635-e77e5e217c59?w=800&h=500&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1672851612770-f969b3efc02d?w=800&h=500&fit=crop&auto=format",
    "https://images.unsplash.com/photo-1731560818287-9186c6f18e29?w=800&h=500&fit=crop&auto=format",
];

function isUsableImageUrl(url) {
    const clean = String(url ?? "").trim();
    if (!clean) return false;
    if (/ejemplo\.com/i.test(clean)) return false;
    return /^(https?:\/\/|data:image\/|\/)/i.test(clean);
}

export function resolveTourAssetUrl(url) {
    const clean = String(url ?? "").trim();
    if (!clean) return "";
    if (clean.startsWith("/public/") && API_URL) {
        return `${API_URL.replace(/\/$/, "")}${clean}`;
    }
    return clean;
}

export function getTourImageUrl(tour) {
    if (!tour) return FALLBACK_TOUR_IMAGES[0];
    if (isUsableImageUrl(tour.imagen_url)) return resolveTourAssetUrl(tour.imagen_url);
    if (isUsableImageUrl(tour.image_url)) return resolveTourAssetUrl(tour.image_url);
    if (isUsableImageUrl(tour.foto_url)) return resolveTourAssetUrl(tour.foto_url);
    if (Array.isArray(tour.tour_imagenes) && tour.tour_imagenes.length > 0) {
        const validImages = tour.tour_imagenes.filter((image) =>
            isUsableImageUrl(image?.url ?? image?.imagen_url ?? image?.foto_url)
        );
        const principal = validImages.find((image) => image.principal);
        const candidate = principal ?? validImages[0];
        const found = candidate?.url ?? candidate?.imagen_url ?? candidate?.foto_url ?? "";
        if (isUsableImageUrl(found)) return resolveTourAssetUrl(found);
    }
    const haystack = `${tour.nombre ?? tour.name ?? ""} ${tour.destino ?? ""}`.toLowerCase();
    if (haystack.includes("comuna 13") || haystack.includes("grafiti")) return FALLBACK_TOUR_IMAGES[1];
    if (haystack.includes("centro") || haystack.includes("botero") || haystack.includes("histór") || haystack.includes("histor")) return FALLBACK_TOUR_IMAGES[2];
    if (haystack.includes("gastronom") || haystack.includes("food") || haystack.includes("paisa")) return FALLBACK_TOUR_IMAGES[3];
    if (haystack.includes("arte") || haystack.includes("pint") || haystack.includes("museo")) return FALLBACK_TOUR_IMAGES[4];
    if (haystack.includes("peñol") || haystack.includes("guatap") || haystack.includes("arví") || haystack.includes("arvi")) return FALLBACK_TOUR_IMAGES[5];
    const seed = Math.abs(Number(tour.id_tour ?? tour.id ?? 0)) || 0;
    return FALLBACK_TOUR_IMAGES[seed % FALLBACK_TOUR_IMAGES.length];
}

export function getTourReviewStats(tourId) {
    const currentTourId = Number(tourId);
    const reviews = (mockResenasTour ?? []).filter((review) => Number(review.id_tour) === currentTourId);
    if (reviews.length === 0) {
        return { rating: null, reviews: 0 };
    }
    const total = reviews.reduce((sum, review) => sum + Number(review.calificacion ?? 0), 0);
    return {
        rating: Number((total / reviews.length).toFixed(1)),
        reviews: reviews.length,
    };
}

export const tourServices = {
    async fetchTourRouteSchema() {
        if (isApiConfigured) return api.get("/tour-route-schema");
        return { available: true };
    },

    async fetchTours() {
        if (isApiConfigured) return api.get("/tours");
        return withMockDelay([...mockTours], 400);
    },

    async createTour(payload) {
        if (isApiConfigured) return api.post("/tours", payload);
        const nuevo = {
            ...payload,
            id_tour: Date.now(),
        };
        mockTours.push(nuevo);
        return withMockDelay(nuevo, 300);
    },

    async updateTour(id_tour, payload) {
        if (isApiConfigured) return api.put(`/tours/${id_tour}`, payload);
        const idx = mockTours.findIndex((t) => t.id_tour === Number(id_tour));
        if (idx >= 0) {
            mockTours[idx] = { ...mockTours[idx], ...payload };
            return withMockDelay(mockTours[idx], 300);
        }
        return null;
    },

    async deleteTour(id_tour) {
        if (isApiConfigured) {
            return api.delete(`/tours/${id_tour}`);
        }
        const idx = mockTours.findIndex((t) => t.id_tour === Number(id_tour));
        if (idx >= 0) mockTours.splice(idx, 1);
        return withMockDelay({ action: "deleted" }, 250);
    },

    async fetchCategoriasTour() {
        if (isApiConfigured) return api.get("/tour-categories");
        return withMockDelay([...mockCategoriasTour], 400);
    },

    async createCategoriaTour(payload) {
        if (isApiConfigured) return api.post("/tour-categories", payload);
        const nuevo = {
            ...payload,
            id_categoria: Date.now(),
        };
        mockCategoriasTour.push(nuevo);
        return withMockDelay(nuevo, 300);
    },

    async updateCategoriaTour(id_categoria, payload) {
        if (isApiConfigured) return api.put(`/tour-categories/${id_categoria}`, payload);
        const idx = mockCategoriasTour.findIndex(
            (c) => c.id_categoria === Number(id_categoria)
        );
        if (idx >= 0) {
            mockCategoriasTour[idx] = { ...mockCategoriasTour[idx], ...payload };
            return withMockDelay(mockCategoriasTour[idx], 300);
        }
        return null;
    },

    async deleteCategoriaTour(id_categoria) {
        if (isApiConfigured) {
            return api.delete(`/tour-categories/${id_categoria}`);
        }
        const idx = mockCategoriasTour.findIndex(
            (c) => c.id_categoria === Number(id_categoria)
        );
        if (idx >= 0) mockCategoriasTour.splice(idx, 1);
        return withMockDelay({ action: "deleted" }, 250);
    },

    async fetchSalidasTour() {
        if (isApiConfigured) return api.get("/departures");
        return withMockDelay([...mockSalidasTour], 400);
    },

    async createSalidaTour(payload) {
        if (isApiConfigured) return api.post("/departures", payload);
        const nuevo = {
            ...payload,
            id_salida: Date.now(),
        };
        mockSalidasTour.push(nuevo);
        return withMockDelay(nuevo, 300);
    },

    async updateSalidaTour(id_salida, payload) {
        if (isApiConfigured) return api.put(`/departures/${id_salida}`, payload);
        const idx = mockSalidasTour.findIndex(
            (s) => s.id_salida === Number(id_salida)
        );
        if (idx >= 0) {
            mockSalidasTour[idx] = { ...mockSalidasTour[idx], ...payload };
            return withMockDelay(mockSalidasTour[idx], 300);
        }
        return null;
    },

    async deleteSalidaTour(id_salida) {
        if (isApiConfigured) {
            return api.delete(`/departures/${id_salida}`);
        }
        const idx = mockSalidasTour.findIndex(
            (s) => s.id_salida === Number(id_salida)
        );
        if (idx >= 0) mockSalidasTour.splice(idx, 1);
        return withMockDelay({ action: "deleted" }, 250);
    },

    computeTourStats(tours, filteredCount) {
        return {
            total: tours.length,
            activos: tours.filter((t) => t.estado === "ACTIVO").length,
            inactivos: tours.filter((t) => t.estado === "INACTIVO").length,
            borradores: tours.filter((t) => t.estado === "BORRADOR").length,
            avgPrice:
                tours.length > 0
                    ? `$${Math.round(
                          tours.reduce((s, t) => s + (t.precio_base ?? 0), 0) /
                              tours.length
                      ).toLocaleString()}`
                    : "$0",
            filtered: filteredCount,
        };
    },

    computeTypeStats(types, filteredCount) {
        const activos = types.filter((t) => t.activo).length;
        return {
            total: types.length,
            activos,
            inactivos: types.length - activos,
            filtered: filteredCount,
        };
    },

    computeGroupStats(salidas, filteredCount) {
        const pax = salidas.reduce(
            (s, g) => s + ((g.cupo_maximo ?? 0) - (g.cupos_disponibles ?? 0)),
            0
        );
        return {
            total: salidas.length,
            totalParticipantes: pax,
            disponibles: salidas.filter((g) => g.estado === "DISPONIBLE")
                .length,
            completas: salidas.filter((g) => g.estado === "COMPLETA").length,
            programadas: salidas.filter((g) => g.estado === "PROGRAMADA")
                .length,
            finalizadas: salidas.filter((g) => g.estado === "FINALIZADA")
                .length,
            canceladas: salidas.filter((g) => g.estado === "CANCELADA")
                .length,
            filtered: filteredCount,
        };
    },

    occupancyPercentage(salida) {
        const max = salida.cupo_maximo ?? 0;
        const disp = salida.cupos_disponibles ?? 0;
        const ocupados = max - disp;
        if (max === 0) return 0;
        return Math.round((ocupados / max) * 100);
    },

    occupancyColor(pct) {
        if (pct >= 80) return "bg-success";
        if (pct >= 50) return "bg-warning";
        return "bg-primary";
    },

    exportToursCSV(tours) {
        const headers = [
            "ID",
            "Nombre",
            "Categoría",
            "Duración (h)",
            "Capacidad",
            "Precio Base",
            "Estado",
            "Descripción",
            "Punto de Encuentro",
            "Destino",
        ];
        const rows = tours.map((t) => [
            Number(t.id_tour ?? t.id ?? 0),
            t.nombre ?? t.name ?? "",
            t.categoria_nombre ??
                mockCategoriasTour.find((c) => Number(c.id_categoria ?? c.id) === Number(t.id_categoria))?.nombre ??
                "Sin categoría",
            Number(t.duracion_horas ?? t.duration ?? 0),
            Number(t.capacidad_maxima ?? t.capacity ?? 0),
            Number(t.precio_base ?? t.price ?? 0),
            t.estado ?? t.status ?? "",
            t.descripcion ?? "",
            t.punto_encuentro ?? "",
            t.destino ?? "",
        ]);
        exportStyledExcel({
            filename: "tours",
            sheetName: "Tours",
            title: "Catálogo de Tours",
            headers,
            rows,
        });
    },

    exportSalidasCSV(salidas) {
        const headers = [
            "ID",
            "Tour",
            "Guía",
            "Fecha",
            "Hora Salida",
            "Hora Fin",
            "Cupo Máximo",
            "Cupos Disponibles",
            "Estado",
            "Observaciones",
        ];
        const rows = salidas.map((s) => [
            Number(s.id_salida ?? s.id ?? 0),
            s.tour_nombre || mockTours.find((t) => Number(t.id_tour) === Number(s.id_tour))?.nombre || s.id_tour || "",
            s.guia_nombre || s.id_guia || "Sin asignar",
            s.fecha_salida ?? s.date ?? "",
            s.hora_salida ?? s.startTime ?? "",
            s.hora_finalizacion ?? "",
            Number(s.cupo_maximo ?? s.maxCapacity ?? 0),
            Number(s.cupos_disponibles ?? 0),
            s.estado ?? s.status ?? "",
            s.observaciones ?? "",
        ]);
        exportStyledExcel({
            filename: "salidas-tour",
            sheetName: "Salidas",
            title: "Programación de Salidas",
            headers,
            rows,
        });
    },

    exportCategoriasCSV(categorias) {
        const headers = ["ID", "Nombre", "Descripción", "Activo"];
        const rows = categorias.map((c) => [
            Number(c.id_categoria ?? c.id ?? 0),
            c.nombre ?? c.name ?? "",
            c.descripcion ?? "",
            c.activo ? "Sí" : "No",
        ]);
        exportStyledExcel({
            filename: "categorias-tour",
            sheetName: "Categorías",
            title: "Categorías de Tours",
            headers,
            rows,
        });
    },
};

export default tourServices;
