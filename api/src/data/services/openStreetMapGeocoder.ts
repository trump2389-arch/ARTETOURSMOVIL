import { env } from '../../config/env.js';

export type LocationResult = {
	label: string;
	latitude: number;
	longitude: number;
};

type NominatimResult = {
	display_name?: string;
	lat?: string;
	lon?: string;
};

export class OpenStreetMapGeocoder {
	private readonly cache = new Map<string, LocationResult[]>();
	private queue: Promise<void> = Promise.resolve();
	private nextRequestAt = 0;

	async search(query: string): Promise<LocationResult[]> {
		const normalizedQuery = query.trim();
		const cacheKey = `search:${normalizedQuery.toLocaleLowerCase()}`;
		const cached = this.cache.get(cacheKey);
		if (cached) return cached;

		const url = new URL('/search', env.OSM_GEOCODER_BASE_URL);
		url.searchParams.set('format', 'jsonv2');
		url.searchParams.set('addressdetails', '1');
		url.searchParams.set('limit', '6');
		url.searchParams.set('q', normalizedQuery);
		const results = await this.request(url, (payload) => (payload as NominatimResult[]).map(mapResult).filter(Boolean) as LocationResult[]);
		this.cache.set(cacheKey, results);
		return results;
	}

	async reverse(latitude: number, longitude: number): Promise<LocationResult | null> {
		const roundedLatitude = Number(latitude.toFixed(5));
		const roundedLongitude = Number(longitude.toFixed(5));
		const cacheKey = `reverse:${roundedLatitude}:${roundedLongitude}`;
		const cached = this.cache.get(cacheKey);
		if (cached) return cached[0] ?? null;

		const url = new URL('/reverse', env.OSM_GEOCODER_BASE_URL);
		url.searchParams.set('format', 'jsonv2');
		url.searchParams.set('lat', String(roundedLatitude));
		url.searchParams.set('lon', String(roundedLongitude));
		const results = await this.request(url, (payload) => {
			const result = mapResult(payload as NominatimResult);
			return result ? [result] : [];
		});
		this.cache.set(cacheKey, results);
		return results[0] ?? null;
	}

	private async request<T>(url: URL, parse: (payload: unknown) => T): Promise<T> {
		let resolveQueue!: () => void;
		const currentRequest = this.queue.then(async () => {
			const waitMs = Math.max(0, this.nextRequestAt - Date.now());
			if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
			this.nextRequestAt = Date.now() + 1100;
			let response: Response;
			try {
				response = await fetch(url, {
					headers: {
					'User-Agent': 'ArteTours/1.0 (tour location search)',
					'Accept-Language': 'es',
				},
					signal: AbortSignal.timeout(15000),
				});
			} catch {
				throw Object.assign(new Error('No se pudo conectar con el servicio de búsqueda de lugares OpenStreetMap/Nominatim. Puedes seleccionar el punto en el mapa o ingresar coordenadas manualmente.'), { status: 502 });
			}
			if (!response.ok) throw Object.assign(new Error(`OpenStreetMap respondió HTTP ${response.status}`), { status: 502 });
			return parse(await response.json());
		});
		this.queue = new Promise<void>((resolve) => { resolveQueue = resolve; });
		void currentRequest.then(resolveQueue, resolveQueue);
		return currentRequest;
	}
}

function mapResult(result: NominatimResult): LocationResult | null {
	const latitude = Number(result.lat);
	const longitude = Number(result.lon);
	if (!result.display_name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
	return { label: result.display_name, latitude, longitude };
}