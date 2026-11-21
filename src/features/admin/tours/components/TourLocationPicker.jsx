import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from "react-leaflet";
import { MapPinned, Search } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { POPULAR_TOUR_LOCATIONS } from "@/shared/constants/locationOptions";
import { api } from "@/shared/lib/api";
import "leaflet/dist/leaflet.css";

function MapViewport({ center }) {
    const map = useMap();
    useEffect(() => {
        map.setView(center, Math.max(map.getZoom(), 14));
    }, [center, map]);
    return null;
}

function MapClickHandler({ onSelect }) {
    useMapEvents({
        click: ({ latlng }) => onSelect(latlng.lat, latlng.lng),
    });
    return null;
}

export function TourLocationPicker({ label, address, latitude, longitude, onLocationChange }) {
    const [query, setQuery] = useState(address ?? "");
    const [results, setResults] = useState([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");
    const [mapOpen, setMapOpen] = useState(false);
    const hasCoordinates = latitude !== null && latitude !== undefined && latitude !== ""
        && longitude !== null && longitude !== undefined && longitude !== ""
        && Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude));

    useEffect(() => {
        setQuery(address ?? "");
    }, [address]);

    const searchLocations = async () => {
        const searchTerm = query.trim();
        if (searchTerm.length < 3) {
            setResults([]);
            setError("Escribe al menos 3 caracteres para buscar.");
            return;
        }
        setIsLoading(true);
        setError("");
        try {
            const found = await api.get(`/locations/search?q=${encodeURIComponent(searchTerm)}`);
            setResults(Array.isArray(found) ? found : []);
            if (!found?.length) setError("No se encontraron lugares. Puedes seleccionar el punto en el mapa.");
        } catch (requestError) {
            setResults([]);
            setError(requestError.message || "No se pudo buscar la ubicación.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleSearchKeyDown = (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            void searchLocations();
        }
    };

    const chooseLocation = (location) => {
        setQuery(location.label);
        setResults([]);
        setError("");
        onLocationChange(location);
    };

    const reverseLookup = async (selectedLatitude, selectedLongitude) => {
        try {
            const location = await api.get(`/locations/reverse?lat=${selectedLatitude}&lon=${selectedLongitude}`);
            if (location) chooseLocation(location);
            else onLocationChange({ label: address ?? "", latitude: selectedLatitude, longitude: selectedLongitude });
        } catch (requestError) {
            setError(requestError.message || "No se pudo identificar esta ubicación.");
        }
    };

    const mapCenter = hasCoordinates
        ? [Number(latitude), Number(longitude)]
        : [6.2442, -75.5812];

    return (
        <div className="space-y-2">
            <div className="flex gap-2">
                <input
                    className="flex h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={query}
                    onChange={(event) => {
                        const val = event.target.value;
                        setQuery(val);
                        onLocationChange({
                            label: val,
                            latitude: hasCoordinates ? Number(latitude) : 6.2442,
                            longitude: hasCoordinates ? Number(longitude) : -75.5812,
                        });
                    }}
                    onKeyDown={handleSearchKeyDown}
                    placeholder={`Buscar ${label.toLowerCase()}...`}
                    autoComplete="off"
                    aria-label={`Buscar ${label}`}
                />
                <Button type="button" variant="outline" size="icon" title={`Buscar ${label.toLowerCase()}`} aria-label={`Buscar ${label.toLowerCase()}`} onClick={() => void searchLocations()} disabled={isLoading}>
                    <Search className="h-4 w-4" />
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    title={`Abrir mapa para ${label.toLowerCase()}`}
                    aria-label={`Abrir mapa para ${label.toLowerCase()}`}
                    onClick={() => setMapOpen(true)}
                >
                    <MapPinned className="h-4 w-4" />
                </Button>
            </div>
            <Select
                onValueChange={(val) => {
                    const place = POPULAR_TOUR_LOCATIONS.find((p) => p.id === val);
                    if (place) {
                        chooseLocation({
                            label: place.direccion ? `${place.nombre} (${place.direccion})` : place.nombre,
                            latitude: place.latitud,
                            longitude: place.longitud,
                        });
                    }
                }}
            >
                <SelectTrigger className="h-8 text-xs text-muted-foreground">
                    <SelectValue placeholder="O selecciona un lugar sugerido de la lista..." />
                </SelectTrigger>
                <SelectContent>
                    {POPULAR_TOUR_LOCATIONS.map((place) => (
                        <SelectItem key={place.id} value={place.id}>
                            {place.nombre} · {place.categoria}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            {isLoading && <p className="text-xs text-muted-foreground">Buscando lugares…</p>}
            {error && <p className="text-xs text-destructive">{error}</p>}
            {results.length > 0 && (
                <ul className="max-h-48 overflow-y-auto rounded-md border bg-background" aria-label={`Resultados para ${label}`}>
                    {results.map((result, index) => (
                        <li key={`${result.latitude}-${result.longitude}-${index}`}>
                            <button
                                type="button"
                                className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
                                onClick={() => chooseLocation(result)}
                            >
                                {result.label}
                            </button>
                        </li>
                    ))}
                </ul>
            )}
            <Dialog open={mapOpen} onOpenChange={setMapOpen}>
                <DialogContent className="flex max-h-[90vh] max-w-4xl flex-col">
                    <DialogHeader>
                        <DialogTitle>Seleccionar {label.toLowerCase()}</DialogTitle>
                        <DialogDescription>Busca un lugar o selecciónalo directamente en el mapa.</DialogDescription>
                    </DialogHeader>
                    <input
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder={`Buscar ${label.toLowerCase()}...`}
                        autoComplete="off"
                        aria-label={`Buscar ${label} en el mapa`}
                    />
                    <Select
                        onValueChange={(val) => {
                            const place = POPULAR_TOUR_LOCATIONS.find((p) => p.id === val);
                            if (place) {
                                chooseLocation({
                                    label: place.direccion ? `${place.nombre} (${place.direccion})` : place.nombre,
                                    latitude: place.latitud,
                                    longitude: place.longitud,
                                });
                            }
                        }}
                    >
                        <SelectTrigger className="h-9 text-xs">
                            <SelectValue placeholder="O selecciona un lugar sugerido de la lista..." />
                        </SelectTrigger>
                        <SelectContent>
                            {POPULAR_TOUR_LOCATIONS.map((place) => (
                                <SelectItem key={place.id} value={place.id}>
                                    {place.nombre} — {place.direccion}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    {isLoading && <p className="text-xs text-muted-foreground">Buscando lugares…</p>}
                    {error && <p className="text-xs text-destructive">{error}</p>}
                    {results.length > 0 && (
                        <ul className="max-h-36 overflow-y-auto rounded-md border bg-background" aria-label={`Resultados para ${label}`}>
                            {results.map((result, index) => (
                                <li key={`${result.latitude}-${result.longitude}-${index}`}>
                                    <button
                                        type="button"
                                        className="w-full px-3 py-2 text-left text-sm hover:bg-muted"
                                        onClick={() => chooseLocation(result)}
                                    >
                                        {result.label}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                    <div className="h-[min(52vh,480px)] min-h-64 overflow-hidden rounded-md border" aria-label={`Mapa de ${label}`}>
                        <MapContainer center={mapCenter} zoom={hasCoordinates ? 14 : 12} scrollWheelZoom className="h-full w-full">
                            <MapViewport center={mapCenter} />
                            <MapClickHandler onSelect={reverseLookup} />
                            <TileLayer
                                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>'
                                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                            />
                            {hasCoordinates && (
                                <CircleMarker center={[Number(latitude), Number(longitude)]} radius={9} pathOptions={{ color: "#ea580c", fillColor: "#ea580c", fillOpacity: 0.8 }} />
                            )}
                        </MapContainer>
                    </div>
                    <DialogFooter>
                        <Button type="button" onClick={() => setMapOpen(false)}>Usar ubicación</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}