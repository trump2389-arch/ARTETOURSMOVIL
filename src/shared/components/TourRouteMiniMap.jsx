import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { MapPin } from "lucide-react";

function toCoord(lat, lon) {
    const la = Number(lat);
    const lo = Number(lon);
    if (!Number.isFinite(la) || !Number.isFinite(lo)) return null;
    if (la < -90 || la > 90 || lo < -180 || lo > 180) return null;
    if (la === 0 && lo === 0) return null;
    return [la, lo];
}

export function TourRouteMiniMap({ tour, height = "220px" }) {
    const containerRef = useRef(null);
    const mapRef = useRef(null);

    const points = [];
    const origin =
        toCoord(tour?.punto_encuentro_latitud, tour?.punto_encuentro_longitud) ??
        toCoord(tour?.latitud, tour?.longitud);
    if (origin) {
        points.push({
            coord: origin,
            label: `Punto de encuentro: ${tour?.punto_encuentro || "Inicio"}`,
            color: "#2E7D32",
        });
    }
    const stops = Array.isArray(tour?.paradas) ? tour.paradas : [];
    stops.forEach((s, idx) => {
        const c = toCoord(s.latitud, s.longitud);
        if (c) {
            points.push({
                coord: c,
                label: `Parada ${idx + 1}: ${s.nombre || s.direccion || "Parada"}`,
                color: "#FF7A00",
            });
        }
    });
    const dest = toCoord(tour?.destino_latitud, tour?.destino_longitud);
    if (dest) {
        points.push({
            coord: dest,
            label: `Destino: ${tour?.destino || "Fin del recorrido"}`,
            color: "#DC2626",
        });
    }

    const coordSignature = points.map((p) => p.coord.join(",")).join("|");

    useEffect(() => {
        if (!containerRef.current || points.length === 0) return undefined;

        if (mapRef.current) {
            mapRef.current.remove();
            mapRef.current = null;
        }

        const map = L.map(containerRef.current, {
            scrollWheelZoom: false,
            attributionControl: false,
        });
        mapRef.current = map;

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
            maxZoom: 18,
        }).addTo(map);

        const latLngs = points.map((p) => p.coord);
        points.forEach((p) => {
            L.circleMarker(p.coord, {
                radius: 8,
                fillColor: p.color,
                color: "#ffffff",
                weight: 2.5,
                opacity: 1,
                fillOpacity: 0.95,
            })
                .bindPopup(`<div style="font-size:12px;font-weight:600;">${p.label}</div>`)
                .addTo(map);
        });

        if (latLngs.length >= 2) {
            L.polyline(latLngs, {
                color: "#FF7A00",
                weight: 3.5,
                opacity: 0.85,
                dashArray: "6 6",
            }).addTo(map);
            map.fitBounds(L.latLngBounds(latLngs), { padding: [28, 28], maxZoom: 15 });
        } else {
            map.setView(latLngs[0], 14);
        }

        setTimeout(() => map.invalidateSize(), 120);

        return () => {
            map.remove();
            mapRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [coordSignature]);

    if (points.length === 0) return null;

    return (
        <div className="rounded-xl border overflow-hidden bg-muted/20">
            <div className="px-3 py-2 border-b bg-muted/30 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#FF7A00]" />
                    Mapa interactivo del recorrido
                </span>
                <div className="flex items-center gap-2.5 text-[10px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#2E7D32]" /> Encuentro</span>
                    {stops.length > 0 && <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#FF7A00]" /> Paradas</span>}
                    {dest && <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#DC2626]" /> Destino</span>}
                </div>
            </div>
            <div ref={containerRef} style={{ height, width: "100%", zIndex: 1 }} />
        </div>
    );
}
