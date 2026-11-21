import { useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";
import { ArrowDown, ArrowUp, MapPinned, Plus, Search, Trash2 } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/shared/components/ui/accordion";
import { Button } from "@/shared/components/ui/button";
import { Checkbox } from "@/shared/components/ui/checkbox";
import { Input } from "@/shared/components/ui/input";
import { CurrencyInput } from "@/shared/components/PhoneInput";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Switch } from "@/shared/components/ui/switch";
import { Textarea } from "@/shared/components/ui/textarea";
import { api } from "@/shared/lib/api";
import { POPULAR_TOUR_LOCATIONS } from "@/shared/constants/locationOptions";
import { TourLocationPicker } from "./TourLocationPicker";

const COST_TYPES = [
    { value: "ACTIVIDAD", label: "Actividades adicionales" },
    { value: "ALIMENTACION", label: "Alimentación incluida" },
    { value: "OTRO", label: "Otros servicios individuales" },
    { value: "TRANSPORTE", label: "Transporte total" },
    { value: "COMBUSTIBLE", label: "Combustible" },
    { value: "PEAJES", label: "Peajes" },
    { value: "PARQUEADERO", label: "Parqueaderos" },
    { value: "GUIA", label: "Honorarios del guía" },
    { value: "OPERATIVO", label: "Costos operativos" },
];

const TRAVEL_MODES = [
    { value: "WALKING", label: "Caminando" },
    { value: "MOTORCYCLE", label: "Motocicleta" },
    { value: "CAR", label: "Automóvil / Van turística" },
    { value: "PUBLIC_TRANSIT", label: "Transporte público (Metro / Metrocable)" },
];

export const COLOMBIAN_PRICING_RATES = {
    BASE_OPERATIVA_GRUPO: 120000,
    GUIA_POR_HORA_GRUPO: 38000,
    SEGURO_HIDRATACION_PAX: 12000,
    TARIFA_KM_GRUPO: {
        WALKING: 0,
        MOTORCYCLE: 1800,
        CAR: 4800,
        PUBLIC_TRANSIT: 3200,
    },
    TARIFAS_BASE_POR_CATEGORIA_PAX: {
        1: 45000, // Cultural
        2: 40000, // Historia / City Tour
        3: 65000, // Gastronomía
        4: 55000, // Aventura
        5: 42000, // Arte Urbano
    },
};

export function calculateColombianTourPricing({
    routeState = {},
    durationHours = 3,
    categoryId = null,
}) {
    const stops = Array.isArray(routeState.paradas) ? routeState.paradas : [];
    const costs = Array.isArray(routeState.costos) ? routeState.costos : [];
    const plannedParticipants = Math.max(1, Number(routeState.participantes_previstos ?? 10));
    const dwellMinutes = stops.reduce((sum, stop) => sum + Number(stop.tiempo_permanencia_minutos ?? 0), 0);
    const travelMinutes = Number(routeState.tiempo_desplazamiento_minutos ?? 0);
    const totalMinutes = travelMinutes + dwellMinutes;
    const effectiveHours = totalMinutes > 0
        ? Math.max(1, Number((totalMinutes / 60).toFixed(2)))
        : Math.max(1, Number(durationHours || 3));

    const distanceKm = routeState.distancia_total_metros != null
        ? Math.max(0, Number(routeState.distancia_total_metros) / 1000)
        : Math.max(0, Number(routeState.distancia_manual_km ?? 5));

    const mode = routeState.medio_transporte || "CAR";
    const kmRateGroup = COLOMBIAN_PRICING_RATES.TARIFA_KM_GRUPO[mode] ?? 4800;

    // 1. Costos base de ingeniería turística en Colombia (Grupo)
    const baseOperativaGrupo = COLOMBIAN_PRICING_RATES.BASE_OPERATIVA_GRUPO;
    const costoGuiaGrupo = Math.round(effectiveHours * COLOMBIAN_PRICING_RATES.GUIA_POR_HORA_GRUPO);
    const costoKilometrajeGrupo = Math.round(distanceKm * kmRateGroup);
    const tarifaCategoriaPax = COLOMBIAN_PRICING_RATES.TARIFAS_BASE_POR_CATEGORIA_PAX[Number(categoryId)] ?? 35000;
    const costoBaseIngenieriaPax = Math.round(
        (baseOperativaGrupo + costoGuiaGrupo + costoKilometrajeGrupo) / plannedParticipants
        + COLOMBIAN_PRICING_RATES.SEGURO_HIDRATACION_PAX
        + tarifaCategoriaPax * 0.35
    );

    // 2. Costos adicionales agregados por el usuario
    const applicableCosts = costs.filter((cost) => cost.aplica !== false);
    const generalExtraCosts = applicableCosts
        .filter((cost) => cost.clasificacion === "GENERAL")
        .reduce((sum, cost) => sum + Number(cost.valor ?? 0), 0);
    const stopTicketsPax = stops
        .filter((stop) => !stop.entrada_gratuita)
        .reduce((sum, stop) => sum + Number(stop.costo_entrada_por_persona ?? 0), 0);
    const individualExtraCostsPax = applicableCosts
        .filter((cost) => cost.clasificacion === "POR_PERSONA")
        .reduce((sum, cost) => sum + Number(cost.valor ?? 0), 0) + stopTicketsPax;

    const extraCostPerPerson = Math.round(generalExtraCosts / plannedParticipants + individualExtraCostsPax);
    const estimatedCostPerPerson = costoBaseIngenieriaPax + extraCostPerPerson;
    const totalCostGroup = estimatedCostPerPerson * plannedParticipants;

    const marginRate = Math.min(0.95, Math.max(0, Number(routeState.margen_ganancia_porcentaje ?? 30) / 100));
    const rawRecommended = routeState.tipo_margen === "MARGEN_BRUTO"
        ? (marginRate < 1 ? estimatedCostPerPerson / (1 - marginRate) : estimatedCostPerPerson)
        : estimatedCostPerPerson * (1 + marginRate);
    // Redondeo comercial colombiano al múltiplo de $1.000 COP más cercano
    const recommendedPrice = Math.max(1000, Math.round(rawRecommended / 1000) * 1000);
    const manualPrice = Number(routeState.precio_manual ?? 0);
    const finalPrice = routeState.modelo_precio === "MANUAL" && manualPrice > 0
        ? manualPrice
        : recommendedPrice;
    const totalProfit = (finalPrice - estimatedCostPerPerson) * plannedParticipants;

    return {
        effectiveHours,
        distanceKm,
        kmRateGroup,
        baseOperativaGrupo,
        costoGuiaGrupo,
        costoKilometrajeGrupo,
        costoBaseIngenieriaPax,
        generalExtraCosts,
        individualExtraCostsPax,
        stopTicketsPax,
        extraCostPerPerson,
        estimatedCostPerPerson,
        totalCostGroup,
        recommendedPrice,
        manualPrice,
        finalPrice,
        totalProfit,
        dwellMinutes,
        travelMinutes,
        totalMinutes,
    };
}

function formatCurrency(value) {
    return new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function RouteMapViewport({ center }) {
    const map = useMap();
    useEffect(() => {
        if (center) map.fitBounds(center, { padding: [24, 24], maxZoom: 14 });
    }, [center, map]);
    return null;
}

function RouteMap({ points, geometry }) {
    const hasCoordinates = (point) => point.latitude !== null && point.latitude !== undefined && point.latitude !== "" && point.longitude !== null && point.longitude !== undefined && point.longitude !== "";
    const coordinates = points.filter(hasCoordinates)
        .map((point) => [Number(point.latitude), Number(point.longitude)]);
    const center = coordinates.length > 1 ? coordinates : [[6.2442, -75.5812]];
    const routeLine = geometry?.coordinates?.map(([longitude, latitude]) => [latitude, longitude]) ?? [];

    if (!coordinates.length) {
        return <div className="flex min-h-48 items-center justify-center rounded-md border bg-muted/20 p-5 text-center text-sm text-muted-foreground">Selecciona el punto de salida y al menos otro punto con coordenadas para mostrar el recorrido.</div>;
    }

    return (
        <div className="h-72 overflow-hidden rounded-md border">
            <MapContainer bounds={coordinates.length > 1 ? coordinates : undefined} center={coordinates[0]} zoom={13} scrollWheelZoom className="h-full w-full">
                <RouteMapViewport center={coordinates.length > 1 ? coordinates : null} />
                <TileLayer
                    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {routeLine.length > 1 && <Polyline positions={routeLine} pathOptions={{ color: "#047857", weight: 5 }} />}
                {points.map((point, index) => hasCoordinates(point) && (
                    <CircleMarker key={`${point.key}-${index}`} center={[Number(point.latitude), Number(point.longitude)]} radius={9} pathOptions={{ color: index === 0 ? "#b8860b" : "#047857", fillColor: index === 0 ? "#b8860b" : "#047857", fillOpacity: 0.9 }}>
                        <Tooltip permanent direction="top">{point.kind === "origin" ? "Salida" : point.kind === "return" ? "Regreso" : point.kind === "destination" ? "Destino" : String(index)}</Tooltip>
                    </CircleMarker>
                ))}
            </MapContainer>
        </div>
    );
}

function CoordinateInputs({ label, latitude, longitude, onChange }) {
    const [showManual, setShowManual] = useState(false);
    const hasCoords = latitude !== null && latitude !== undefined && latitude !== "" && longitude !== null && longitude !== undefined && longitude !== "";
    const updateValue = (field, value) => onChange({ [field]: value === "" ? null : Number(value) });
    return (
        <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs">
                <span className={hasCoords ? "text-emerald-700 font-medium" : "text-muted-foreground"}>
                    {hasCoords
                        ? `📍 Coordenadas listas (${Number(latitude).toFixed(4)}, ${Number(longitude).toFixed(4)})`
                        : "Sin coordenadas asignadas aún"}
                </span>
                <button
                    type="button"
                    className="text-primary hover:underline font-medium"
                    onClick={() => setShowManual((prev) => !prev)}
                >
                    {showManual ? "Ocultar coordenadas" : "Ajustar coordenadas manuales"}
                </button>
            </div>
            {showManual && (
                <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/20 p-2.5">
                    <div className="space-y-1">
                        <Label className="text-xs">Latitud ({label})</Label>
                        <Input type="number" min="-90" max="90" step="any" value={latitude ?? ""} onChange={(event) => updateValue("latitude", event.target.value)} placeholder="6.244200" className="h-8 text-xs" />
                    </div>
                    <div className="space-y-1">
                        <Label className="text-xs">Longitud ({label})</Label>
                        <Input type="number" min="-180" max="180" step="any" value={longitude ?? ""} onChange={(event) => updateValue("longitude", event.target.value)} placeholder="-75.581200" className="h-8 text-xs" />
                    </div>
                </div>
            )}
        </div>
    );
}

function newStop() {
    return { clientId: crypto.randomUUID(), nombre: "", direccion: "", latitud: null, longitud: null, tiempo_permanencia_minutos: 0, entrada_gratuita: true, costo_entrada_por_persona: 0, descripcion: "" };
}

function newCost() {
    return { clientId: crypto.randomUUID(), tipo_costo: "OTRO", descripcion: "", valor: 0, clasificacion: "GENERAL", aplica: true, condicion: "" };
}

export function emptyTourRoutePricing() {
    return {
        punto_encuentro_latitud: null,
        punto_encuentro_longitud: null,
        destino_latitud: null,
        destino_longitud: null,
        requiere_paradas: false,
        regreso_salida: false,
        paradas: [],
        costos: [],
        minimo_participantes: 1,
        participantes_previstos: 10,
        margen_ganancia_porcentaje: 30,
        tipo_margen: "RECARGO",
        modelo_precio: "CALCULADO",
        precio_manual: null,
        medio_transporte: "CAR",
        distancia_total_metros: null,
        tiempo_desplazamiento_minutos: null,
        ruta_geometria: null,
    };
}

export function TourRoutePricingSection({ form, value = {}, onChange, active, schemaAvailable, tourId }) {
    const routeState = { ...emptyTourRoutePricing(), ...value };
    const routeStateRef = useRef(routeState);
    const onChangeRef = useRef(onChange);
    const requestId = useRef(0);
    const [routeLoading, setRouteLoading] = useState(false);
    const [routeError, setRouteError] = useState("");
    const [routeWarning, setRouteWarning] = useState("");
    const [pricingStats, setPricingStats] = useState(null);
    const [pricingStatsError, setPricingStatsError] = useState("");

    useEffect(() => { routeStateRef.current = routeState; }, [routeState]);
    useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
    useEffect(() => {
        if (!active || schemaAvailable !== true || !tourId) {
            setPricingStats(null);
            return undefined;
        }
        let current = true;
        api.get(`/tours/${tourId}/pricing-stats`)
            .then((stats) => { if (current) { setPricingStats(stats); setPricingStatsError(""); } })
            .catch((error) => { if (current) { setPricingStats(null); setPricingStatsError(error.message || "No se pudo consultar la ocupación confirmada."); } });
        return () => { current = false; };
    }, [active, schemaAvailable, tourId]);
    useEffect(() => {
        form.register("punto_encuentro_latitud");
        form.register("punto_encuentro_longitud");
        form.register("destino_latitud");
        form.register("destino_longitud");
    }, [form.register]);

    const updateRouteState = (patch) => {
        const nextState = { ...routeStateRef.current, ...patch };
        routeStateRef.current = nextState;
        onChangeRef.current(nextState);
    };
    const stops = Array.isArray(routeState.paradas) ? routeState.paradas : [];
    const costs = Array.isArray(routeState.costos) ? routeState.costos : [];
    const originAddress = form.watch("punto_encuentro") ?? "";
    const originLatitude = routeState.punto_encuentro_latitud ?? form.watch("punto_encuentro_latitud");
    const originLongitude = routeState.punto_encuentro_longitud ?? form.watch("punto_encuentro_longitud");
    const destinationAddress = form.watch("destino") ?? "";
    const destinationLatitude = routeState.destino_latitud ?? form.watch("destino_latitud");
    const destinationLongitude = routeState.destino_longitud ?? form.watch("destino_longitud");
    const capacity = Number(form.watch("capacidad_maxima") ?? 0);
    const plannedParticipants = Number(routeState.participantes_previstos ?? 0);

    const points = useMemo(() => {
        const result = [{
            key: "origin",
            kind: "origin",
            name: "Punto de salida",
            latitude: originLatitude,
            longitude: originLongitude,
        }, ...stops.map((stop, index) => ({
            key: stop.clientId ?? stop.id_parada ?? `stop-${index}`,
            kind: "stop",
            name: stop.nombre || `Lugar ${index + 1}`,
            latitude: stop.latitud,
            longitude: stop.longitud,
        }))];
        if (destinationLatitude != null && destinationLongitude != null) result.push({ key: "destination", kind: "destination", name: "Destino final", latitude: destinationLatitude, longitude: destinationLongitude });
        if (routeState.regreso_salida && originLatitude != null && originLongitude != null) result.push({ key: "return", kind: "return", name: "Regreso a la salida", latitude: originLatitude, longitude: originLongitude });
        return result;
    }, [originLatitude, originLongitude, stops, destinationLatitude, destinationLongitude, routeState.regreso_salida]);

    const routeSignature = JSON.stringify({
        mode: routeState.medio_transporte,
        points: points.map(({ latitude, longitude }) => [latitude, longitude]),
    });

    useEffect(() => {
        const currentRequestId = ++requestId.current;
        const validPoints = points.filter((point) => point.latitude !== null && point.latitude !== undefined && point.latitude !== "" && point.longitude !== null && point.longitude !== undefined && point.longitude !== "" && Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude)));
        if (!active || routeState.medio_transporte === "PUBLIC_TRANSIT" || validPoints.length < 2 || validPoints.length !== points.length) {
            setRouteLoading(false);
            if (routeState.medio_transporte === "PUBLIC_TRANSIT") setRouteWarning("El proveedor actual no calcula transporte público. Introduce distancia y tiempo manualmente.");
            else setRouteWarning("");
            return undefined;
        }

        const timer = window.setTimeout(async () => {
            setRouteLoading(true);
            setRouteError("");
            setRouteWarning("");
            updateRouteState({ ruta_geometria: null });
            try {
                const result = await api.post("/routes/estimate", {
                    points: validPoints.map((point) => ({ latitude: Number(point.latitude), longitude: Number(point.longitude) })),
                    mode: routeState.medio_transporte,
                });
                if (currentRequestId !== requestId.current) return;
                updateRouteState({
                    distancia_total_metros: result.distanceMeters,
                    tiempo_desplazamiento_minutos: result.durationSeconds / 60,
                    ruta_geometria: result.geometry,
                    proveedor_ruta: result.provider,
                    aviso_medio_transporte: result.modeNote ?? "",
                });
                setRouteWarning(result.modeNote ?? "");
            } catch (error) {
                if (currentRequestId !== requestId.current) return;
                setRouteError(error.message || "No se pudo calcular la ruta. Puedes registrar las métricas manualmente.");
                updateRouteState({ ruta_geometria: null });
            } finally {
                if (currentRequestId === requestId.current) setRouteLoading(false);
            }
        }, 1200);
        return () => window.clearTimeout(timer);
    }, [active, routeSignature, routeState.medio_transporte, points]);

    const moveStop = (index, direction) => {
        const target = index + direction;
        if (target < 0 || target >= stops.length) return;
        const nextStops = [...stops];
        [nextStops[index], nextStops[target]] = [nextStops[target], nextStops[index]];
        updateRouteState({ paradas: nextStops });
    };

    const updateStop = (index, patch) => updateRouteState({ paradas: stops.map((stop, current) => current === index ? { ...stop, ...patch } : stop) });
    const updateCost = (index, patch) => updateRouteState({ costos: costs.map((cost, current) => current === index ? { ...cost, ...patch } : cost) });

    const durationHours = Number(form.watch("duracion_horas") || 3);
    const categoryId = form.watch("id_categoria");
    const calc = calculateColombianTourPricing({
        routeState,
        durationHours,
        categoryId,
    });
    const {
        effectiveHours,
        distanceKm,
        kmRateGroup,
        baseOperativaGrupo,
        costoGuiaGrupo,
        costoKilometrajeGrupo,
        costoBaseIngenieriaPax,
        generalExtraCosts,
        individualExtraCostsPax,
        extraCostPerPerson,
        estimatedCostPerPerson,
        totalCostGroup,
        recommendedPrice,
        manualPrice,
        finalPrice,
        totalProfit,
        dwellMinutes,
        travelMinutes,
        totalMinutes,
    } = calc;
    const coordinatesReady = points.length >= 2 && points.every((point) => point.latitude !== null && point.latitude !== undefined && point.latitude !== "" && point.longitude !== null && point.longitude !== undefined && point.longitude !== "" && Number.isFinite(Number(point.latitude)) && Number.isFinite(Number(point.longitude)));
    const canEstimateRoute = routeState.medio_transporte !== "PUBLIC_TRANSIT" && coordinatesReady;
    const routeManualRequired = !routeState.ruta_geometria && !routeLoading;
    const minimumStopMissing = Boolean(routeState.requiere_paradas && stops.length === 0);

    useEffect(() => {
        if (totalMinutes > 0) {
            form.setValue("duracion_horas", Number((totalMinutes / 60).toFixed(2)), { shouldDirty: true, shouldValidate: true });
        }
    }, [form, totalMinutes]);

    useEffect(() => {
        if (Number.isFinite(finalPrice) && finalPrice > 0) {
            form.setValue("precio_base", finalPrice, { shouldDirty: true, shouldValidate: true });
        }
    }, [form, finalPrice]);

    return (
        <Accordion type="multiple" defaultValue={["route", "costs"]} className="col-span-2 space-y-4">
            <AccordionItem value="route" className="rounded-xl border bg-card px-5 shadow-sm">
                <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
                    <div className="text-left">
                        <div className="text-base font-semibold text-foreground">2. Ruta y Paradas del Recorrido</div>
                        <p className="text-xs font-normal text-muted-foreground mt-0.5">
                            Define el punto de encuentro, el destino y los lugares intermedios que visitará el grupo
                        </p>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-5 pt-2 pb-5">
                    {schemaAvailable === false && <p role="alert" className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">El esquema actual no tiene las migraciones 0006 y 0007. Aplícalas para guardar recorrido, regreso, mínimo y costos; los tours existentes siguen disponibles.</p>}
                    <div className="grid gap-4 md:grid-cols-2">
                        <div className="space-y-2 rounded-lg border bg-muted/15 p-3.5">
                            <Label className="font-semibold text-sm">Punto de salida (Encuentro) *</Label>
                            <TourLocationPicker
                                label="punto de salida"
                                address={originAddress}
                                latitude={originLatitude}
                                longitude={originLongitude}
                                onLocationChange={(location) => {
                                    form.setValue("punto_encuentro", location.label, { shouldDirty: true, shouldValidate: true });
                                    form.setValue("punto_encuentro_latitud", location.latitude, { shouldDirty: true, shouldValidate: true });
                                    form.setValue("punto_encuentro_longitud", location.longitude, { shouldDirty: true, shouldValidate: true });
                                    updateRouteState({ punto_encuentro_latitud: location.latitude, punto_encuentro_longitud: location.longitude });
                                }}
                            />
                            <CoordinateInputs label="salida" latitude={originLatitude} longitude={originLongitude} onChange={(coordinates) => {
                                const latitude = Object.hasOwn(coordinates, "latitude") ? coordinates.latitude : originLatitude;
                                const longitude = Object.hasOwn(coordinates, "longitude") ? coordinates.longitude : originLongitude;
                                form.setValue("punto_encuentro_latitud", latitude, { shouldDirty: true, shouldValidate: true });
                                form.setValue("punto_encuentro_longitud", longitude, { shouldDirty: true, shouldValidate: true });
                                updateRouteState({ punto_encuentro_latitud: latitude, punto_encuentro_longitud: longitude });
                            }} />
                        </div>
                        <div className="space-y-2 rounded-lg border bg-muted/15 p-3.5">
                            <Label className="font-semibold text-sm">Destino final (opcional)</Label>
                            <TourLocationPicker
                                label="destino final"
                                address={destinationAddress}
                                latitude={destinationLatitude}
                                longitude={destinationLongitude}
                                onLocationChange={(location) => {
                                    form.setValue("destino", location.label, { shouldDirty: true, shouldValidate: true });
                                    form.setValue("destino_latitud", location.latitude, { shouldDirty: true, shouldValidate: true });
                                    form.setValue("destino_longitud", location.longitude, { shouldDirty: true, shouldValidate: true });
                                    updateRouteState({ destino_latitud: location.latitude, destino_longitud: location.longitude });
                                }}
                            />
                            <CoordinateInputs label="destino" latitude={destinationLatitude} longitude={destinationLongitude} onChange={(coordinates) => {
                                const latitude = Object.hasOwn(coordinates, "latitude") ? coordinates.latitude : destinationLatitude;
                                const longitude = Object.hasOwn(coordinates, "longitude") ? coordinates.longitude : destinationLongitude;
                                form.setValue("destino_latitud", latitude, { shouldDirty: true, shouldValidate: true });
                                form.setValue("destino_longitud", longitude, { shouldDirty: true, shouldValidate: true });
                                updateRouteState({ destino_latitud: latitude, destino_longitud: longitude });
                            }} />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/10 p-3">
                        <div className="flex flex-wrap items-center gap-6">
                            <div className="flex items-center gap-2">
                                <Switch checked={Boolean(routeState.requiere_paradas)} onCheckedChange={(checked) => updateRouteState({ requiere_paradas: checked })} aria-label="El tour requiere lugares de visita" />
                                <Label className="text-sm cursor-pointer">Incluir paradas intermedias</Label>
                            </div>
                            <div className="flex items-center gap-2">
                                <Switch checked={Boolean(routeState.regreso_salida)} onCheckedChange={(regreso_salida) => updateRouteState({ regreso_salida })} aria-label="Regresar al punto de salida" />
                                <Label className="text-sm cursor-pointer">Regresar al punto de salida</Label>
                            </div>
                        </div>
                        <Button type="button" variant="outline" size="sm" onClick={() => updateRouteState({ requiere_paradas: true, paradas: [...stops, newStop()] })}>
                            <Plus className="mr-1.5 h-4 w-4" />Agregar parada
                        </Button>
                    </div>
                    {minimumStopMissing && <p className="text-sm text-destructive">Agrega al menos una parada o desactiva la opción de paradas intermedias.</p>}

                    {stops.length > 0 && (
                        <div className="space-y-3">
                            {stops.map((stop, index) => (
                                <section key={stop.clientId ?? stop.id_parada ?? index} className="space-y-3 rounded-xl border bg-background p-4 shadow-sm">
                                    <div className="flex items-center justify-between gap-2 border-b pb-2.5">
                                        <div className="flex items-center gap-2">
                                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                                                {index + 1}
                                            </span>
                                            <h4 className="font-semibold text-sm">
                                                {stop.nombre ? `Parada ${index + 1}: ${stop.nombre}` : `Parada ${index + 1}`}
                                            </h4>
                                        </div>
                                        <div className="flex gap-1">
                                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Subir lugar ${index + 1}`} disabled={index === 0} onClick={() => moveStop(index, -1)}><ArrowUp className="h-3.5 w-3.5" /></Button>
                                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Bajar lugar ${index + 1}`} disabled={index === stops.length - 1} onClick={() => moveStop(index, 1)}><ArrowDown className="h-3.5 w-3.5" /></Button>
                                            <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label={`Eliminar lugar ${index + 1}`} onClick={() => updateRouteState({ paradas: stops.filter((_, current) => current !== index) })}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                                        </div>
                                    </div>
                                    <div className="grid gap-3 md:grid-cols-2">
                                        <div className="space-y-2">
                                            <Label className="text-xs font-semibold">Nombre del lugar *</Label>
                                            <div className="space-y-1.5">
                                                <Input value={stop.nombre ?? ""} onChange={(event) => updateStop(index, { nombre: event.target.value })} placeholder="Ej: Plaza Botero, Escaleras Comuna 13..." />
                                                <Select
                                                    onValueChange={(val) => {
                                                        const place = POPULAR_TOUR_LOCATIONS.find((p) => p.id === val);
                                                        if (place) {
                                                            updateStop(index, {
                                                                nombre: place.nombre,
                                                                direccion: place.direccion,
                                                                latitud: place.latitud,
                                                                longitud: place.longitud,
                                                            });
                                                        }
                                                    }}
                                                >
                                                    <SelectTrigger className="h-8 text-xs text-muted-foreground">
                                                        <SelectValue placeholder="O elige un lugar turístico sugerido..." />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {POPULAR_TOUR_LOCATIONS.map((place) => (
                                                            <SelectItem key={place.id} value={place.id}>
                                                                {place.nombre} · {place.categoria}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="text-xs font-semibold">Ubicación / Dirección *</Label>
                                            <TourLocationPicker label={`lugar ${index + 1}`} address={stop.direccion ?? ""} latitude={stop.latitud} longitude={stop.longitud} onLocationChange={(location) => updateStop(index, { direccion: location.label, latitud: location.latitude, longitud: location.longitude, nombre: stop.nombre || location.label.split(",")[0] })} />
                                        </div>
                                        <div className="md:col-span-2">
                                            <CoordinateInputs label={`parada ${index + 1}`} latitude={stop.latitud} longitude={stop.longitud} onChange={(coordinates) => updateStop(index, {
                                                latitud: Object.hasOwn(coordinates, "latitude") ? coordinates.latitude : stop.latitud,
                                                longitud: Object.hasOwn(coordinates, "longitude") ? coordinates.longitude : stop.longitud,
                                            })} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label className="text-xs font-semibold">Tiempo de visita (minutos)</Label>
                                            <Input type="number" min="0" step="5" value={stop.tiempo_permanencia_minutos ?? 0} onChange={(event) => updateStop(index, { tiempo_permanencia_minutos: Number(event.target.value) || 0 })} />
                                        </div>
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <Label className="text-xs font-semibold">Costo de entrada (COP)</Label>
                                                <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                                                    <Checkbox id={`free-entry-${stop.clientId ?? index}`} checked={Boolean(stop.entrada_gratuita)} onCheckedChange={(checked) => updateStop(index, { entrada_gratuita: Boolean(checked), costo_entrada_por_persona: checked ? 0 : stop.costo_entrada_por_persona })} />
                                                    <span>Entrada gratuita</span>
                                                </label>
                                            </div>
                                            {stop.entrada_gratuita ? (
                                                <div className="flex h-10 items-center rounded-md border bg-muted/30 px-3 text-xs text-muted-foreground">
                                                    Sin costo de entrada ($ 0 COP)
                                                </div>
                                            ) : (
                                                <CurrencyInput value={stop.costo_entrada_por_persona ?? 0} onChange={(val) => updateStop(index, { costo_entrada_por_persona: val })} placeholder="$ 0" />
                                            )}
                                        </div>
                                        <div className="space-y-1.5 md:col-span-2">
                                            <Label className="text-xs font-semibold">Qué se hará en esta parada (opcional)</Label>
                                            <Textarea rows={2} value={stop.descripcion ?? ""} onChange={(event) => updateStop(index, { descripcion: event.target.value })} placeholder="Breve descripción de la actividad en este punto..." />
                                        </div>
                                    </div>
                                </section>
                            ))}
                        </div>
                    )}

                    <div className="grid gap-4 md:grid-cols-[minmax(240px,1fr)_2fr] rounded-lg border bg-muted/10 p-3.5">
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Medio de transporte principal</Label>
                            <Select value={routeState.medio_transporte} onValueChange={(medio_transporte) => updateRouteState({ medio_transporte })}>
                                <SelectTrigger><SelectValue /></SelectTrigger>
                                <SelectContent>{TRAVEL_MODES.map((mode) => <SelectItem key={mode.value} value={mode.value}>{mode.label}</SelectItem>)}</SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-1.5">
                            <Label className="text-xs font-semibold">Resumen del trayecto</Label>
                            <p className="rounded-md border bg-background p-2.5 text-sm">
                                <strong>Salida:</strong> {originAddress || "Por definir"}
                                {stops.map((stop, index) => ` → ${stop.nombre || `Parada ${index + 1}`}`).join("")}
                                {destinationAddress ? ` → ${destinationAddress}` : ""}
                                {routeState.regreso_salida ? " → Regreso a Salida" : ""}
                            </p>
                        </div>
                    </div>

                    {routeLoading && <p role="status" className="text-sm text-muted-foreground">Calculando ruta real con OpenStreetMap…</p>}
                    {routeError && <p role="alert" className="text-sm text-destructive">{routeError}</p>}
                    {routeWarning && <p className="text-sm text-amber-700">{routeWarning}</p>}
                    {routeManualRequired && (
                        <div className="grid gap-3 rounded-lg border border-dashed bg-muted/10 p-3.5 md:grid-cols-2">
                            <p className="text-xs text-muted-foreground md:col-span-2">
                                Puedes ajustar manualmente la distancia y el tiempo estimado de traslado si lo deseas:
                            </p>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Distancia estimada (km)</Label>
                                <Input type="number" min="0" step="0.1" placeholder="Ej: 5" value={routeState.distancia_manual_km ?? (routeState.distancia_total_metros != null ? Number(routeState.distancia_total_metros) / 1000 : "")} onChange={(event) => updateRouteState({ distancia_manual_km: event.target.value === "" ? "" : Number(event.target.value), distancia_total_metros: event.target.value === "" ? null : Number(event.target.value) * 1000, ruta_geometria: null })} />
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-semibold">Tiempo de traslado (minutos)</Label>
                                <Input type="number" min="0" step="1" placeholder="Ej: 45" value={routeState.tiempo_manual_minutos ?? routeState.tiempo_desplazamiento_minutos ?? ""} onChange={(event) => updateRouteState({ tiempo_manual_minutos: event.target.value === "" ? "" : Number(event.target.value), tiempo_desplazamiento_minutos: event.target.value === "" ? null : Number(event.target.value) })} />
                            </div>
                        </div>
                    )}
                    <RouteMap points={points} geometry={routeState.ruta_geometria} />
                    <div className="grid gap-3 rounded-lg border bg-muted/20 p-3 text-sm sm:grid-cols-3 text-center">
                        <div><span className="text-xs text-muted-foreground block">Distancia Total</span><strong>{distanceKm.toFixed(1)} km</strong></div>
                        <div><span className="text-xs text-muted-foreground block">Tiempo en Traslados</span><strong>{travelMinutes > 0 ? `${Math.round(travelMinutes)} min` : "Según duración"}</strong></div>
                        <div><span className="text-xs text-muted-foreground block">Tiempo en Paradas</span><strong>{dwellMinutes} min</strong></div>
                    </div>
                </AccordionContent>
            </AccordionItem>

            <AccordionItem value="costs" className="rounded-xl border bg-card px-5 shadow-sm">
                <AccordionTrigger className="text-base font-semibold hover:no-underline py-4">
                    <div className="text-left">
                        <div className="text-base font-semibold text-foreground">3. Tarifas, Costos Adicionales y Precio en Pesos (COP)</div>
                        <p className="text-xs font-normal text-muted-foreground mt-0.5">
                            Cálculo automático de ingeniería en pesos colombianos con opción de sumar valores adicionales
                        </p>
                    </div>
                </AccordionTrigger>
                <AccordionContent className="space-y-5 pt-2 pb-5">
                    {schemaAvailable === false && <p role="alert" className="rounded-md border border-amber-400 bg-amber-50 p-3 text-sm text-amber-900">Los costos y precios calculados requieren las migraciones 0006 y 0007 antes de guardarse en PostgreSQL.</p>}
                    <div className="grid gap-4 md:grid-cols-3">
                        <div className="space-y-2"><Label>Mínimo de participantes *</Label><Input type="number" min="1" max={capacity || undefined} value={routeState.minimo_participantes} onChange={(event) => updateRouteState({ minimo_participantes: Number(event.target.value) || 0 })} /><p className="text-xs text-muted-foreground">Mínimo operativo; no es la capacidad ni la previsión de ventas.</p></div>
                        <div className="space-y-2"><Label>Participantes previstos *</Label><Input type="number" min="1" max={capacity || undefined} value={routeState.participantes_previstos} onChange={(event) => updateRouteState({ participantes_previstos: Number(event.target.value) || 0 })} /><p className="text-xs text-muted-foreground">Máximo: {capacity || "define primero la capacidad"}. Se usa para dividir costos generales.</p></div>
                        <div className="space-y-2"><Label>Margen (%)</Label><Input type="number" min="0" max="95" step="0.5" value={routeState.margen_ganancia_porcentaje} onChange={(event) => updateRouteState({ margen_ganancia_porcentaje: Number(event.target.value) || 0 })} /></div>
                        <div className="space-y-2"><Label>Modelo del margen</Label><Select value={routeState.tipo_margen} onValueChange={(tipo_margen) => updateRouteState({ tipo_margen })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="RECARGO">Recargo sobre costo</SelectItem><SelectItem value="MARGEN_BRUTO">Margen bruto sobre venta</SelectItem></SelectContent></Select><p className="text-xs text-muted-foreground">El recargo suma un porcentaje al costo; el margen bruto calcula el precio para que la utilidad sea ese porcentaje de la venta.</p></div>
                    </div>
                    {plannedParticipants < Number(routeState.minimo_participantes ?? 1) && <p role="alert" className="text-sm text-amber-800">La previsión está por debajo del mínimo operativo; no se presenta como ganancia confirmada.</p>}
                    <div className="rounded-lg border bg-primary/5 p-3.5 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-semibold text-sm text-primary">Tarifa Base de Ingeniería (Mercado Colombiano COP)</h4>
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-primary/15 text-primary">
                                Base por persona: {formatCurrency(costoBaseIngenieriaPax)}
                            </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                            Calculada automáticamente según kilometraje ({distanceKm.toFixed(1)} km × {formatCurrency(kmRateGroup)}/km), honorarios de guía ({effectiveHours} h × {formatCurrency(COLOMBIAN_PRICING_RATES.GUIA_POR_HORA_GRUPO)}/h), base logística del grupo ({formatCurrency(baseOperativaGrupo)}), póliza/hidratación ({formatCurrency(COLOMBIAN_PRICING_RATES.SEGURO_HIDRATACION_PAX)}/pax) y categoría del tour.
                        </p>
                    </div>
                    <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h4 className="font-medium">Valores adicionales (opcionales)</h4>
                                <p className="text-xs text-muted-foreground">Agrega refrigerios, entradas, transporte extra, suvenires o cualquier valor adicional al tour.</p>
                            </div>
                            <Button type="button" variant="outline" onClick={() => updateRouteState({ costos: [...costs, newCost()] })}><Plus className="mr-2 h-4 w-4" />Agregar valor adicional</Button>
                        </div>
                        {costs.map((cost, index) => <div key={cost.clientId ?? cost.id_costo ?? index} className={`grid gap-2 rounded-md border p-3 md:grid-cols-[1.2fr_1.4fr_1fr_1fr_auto_auto] ${cost.aplica === false ? "opacity-60" : ""}`}>
                            <Select value={cost.tipo_costo} onValueChange={(tipo_costo) => updateCost(index, { tipo_costo })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{COST_TYPES.map((type) => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}</SelectContent></Select>
                            <Input value={cost.descripcion} onChange={(event) => updateCost(index, { descripcion: event.target.value })} placeholder="Ej: Degustación, entrada, kit, transporte extra..." />
                            <CurrencyInput value={cost.valor} onChange={(val) => updateCost(index, { valor: val })} placeholder="$ 0" aria-label="Valor del costo en COP" />
                            <Select value={cost.clasificacion} onValueChange={(clasificacion) => updateCost(index, { clasificacion })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="GENERAL">General (dividido en grupo)</SelectItem><SelectItem value="POR_PERSONA">Por persona (+ directo)</SelectItem></SelectContent></Select>
                            <div className="flex items-center gap-2"><Switch checked={cost.aplica !== false} onCheckedChange={(aplica) => updateCost(index, { aplica })} aria-label={`Aplicar costo ${index + 1}`} /><Label className="text-xs">Aplica</Label></div>
                            <Button type="button" variant="ghost" size="icon" aria-label={`Eliminar costo ${index + 1}`} onClick={() => updateRouteState({ costos: costs.filter((_, current) => current !== index) })}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                            <div className="space-y-1 md:col-span-6"><Label className="text-xs">Condición (opcional)</Label><Input value={cost.condicion ?? ""} onChange={(event) => updateCost(index, { condicion: event.target.value })} placeholder="Ej.: solo si el cliente solicita almuerzo o entrada VIP" /></div>
                        </div>)}
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                        <div className="space-y-2"><Label>Precio comercial a cobrar</Label><Select value={routeState.modelo_precio} onValueChange={(modelo_precio) => updateRouteState({ modelo_precio })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CALCULADO">Usar tarifa recomendada de ingeniería (+ adicionales)</SelectItem><SelectItem value="MANUAL">Definir precio manual fijo</SelectItem></SelectContent></Select></div>
                        {routeState.modelo_precio === "MANUAL" && <div className="space-y-2"><Label>Precio manual por persona (COP)</Label><CurrencyInput value={routeState.precio_manual ?? 0} onChange={(val) => updateRouteState({ precio_manual: val || null })} placeholder="$ 0" /></div>}
                    </div>
                    {routeState.modelo_precio === "MANUAL" && manualPrice < estimatedCostPerPerson && <p role="alert" className="text-sm text-destructive">El precio manual está por debajo del costo estimado por persona.</p>}
                    {minimumStopMissing && <p className="text-sm text-destructive">Agrega al menos un lugar antes de guardar.</p>}
                    <div className="grid gap-3 rounded-md border bg-emerald-50/60 p-4 sm:grid-cols-2 lg:grid-cols-4">
                        <div><p className="text-xs text-muted-foreground">Distancia / Duración</p><p className="text-xl font-semibold">{distanceKm.toFixed(1)} km · {effectiveHours} h</p><p className="text-xs text-muted-foreground">{stops.length} paradas en ruta</p></div>
                        <div><p className="text-xs text-muted-foreground">Costo base ingeniería / pax</p><p className="font-semibold">{formatCurrency(costoBaseIngenieriaPax)}</p><p className="text-xs text-muted-foreground">Km + Guía + Logística + Póliza</p></div>
                        <div><p className="text-xs text-muted-foreground">Adicionales por persona</p><p className="font-semibold">+ {formatCurrency(extraCostPerPerson)}</p><p className="text-xs text-muted-foreground">Gastos grupo: {formatCurrency(generalExtraCosts)} · Pax: {formatCurrency(individualExtraCostsPax)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Costo total por persona</p><p className="font-semibold">{formatCurrency(estimatedCostPerPerson)}</p><p className="text-xs text-muted-foreground">Grupo ({plannedParticipants} pax): {formatCurrency(totalCostGroup)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Margen / recargo</p><p className="font-semibold">{Number(routeState.margen_ganancia_porcentaje)} % · {routeState.tipo_margen === "MARGEN_BRUTO" ? "bruto" : "sobre costo"}</p></div>
                        <div><p className="text-xs text-muted-foreground">Precio recomendado por persona</p><p className="text-lg font-bold text-emerald-800">{formatCurrency(recommendedPrice)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Precio final a cobrar / pax</p><p className="text-lg font-bold text-primary">{formatCurrency(finalPrice)}</p></div>
                        <div><p className="text-xs text-muted-foreground">Ganancia neta del grupo</p><p className="font-semibold text-emerald-700">{formatCurrency(totalProfit)}</p><p className="text-xs text-muted-foreground">Ingreso grupo: {formatCurrency(finalPrice * plannedParticipants)}</p></div>
                    </div>
                    <p className="text-xs text-muted-foreground">OSM © OpenStreetMap contributors · Rutas de OSRM comunitario. Las estimaciones dependen del proveedor y del perfil disponible.</p>
                </AccordionContent>
            </AccordionItem>
        </Accordion>
    );
}