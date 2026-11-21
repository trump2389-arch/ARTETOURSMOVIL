import { env } from '../../config/env.js';

export type RoutePoint = { latitude: number; longitude: number };
export type RouteMode = 'WALKING' | 'MOTORCYCLE' | 'CAR' | 'PUBLIC_TRANSIT';
export type RouteEstimate = {
	distanceMeters: number;
	durationSeconds: number;
	geometry: { type: 'LineString'; coordinates: [number, number][] };
	provider: string;
	profile: string;
	modeNote?: string;
};

type OsrmResponse = {
	code?: string;
	message?: string;
	routes?: Array<{
		distance?: number;
		duration?: number;
		geometry?: { type?: string; coordinates?: [number, number][] };
	}>;
};

export class OpenStreetMapRouter {
	private readonly cache = new Map<string, { expiresAt: number; result: RouteEstimate }>();
	private queue: Promise<void> = Promise.resolve();
	private nextRequestAt = 0;

	async estimate(points: RoutePoint[], mode: RouteMode): Promise<RouteEstimate> {
		if (mode === 'PUBLIC_TRANSIT') {
			throw Object.assign(new Error('El proveedor OpenStreetMap seleccionado no ofrece cálculo de transporte público. Usa otra modalidad o ingresa distancia y tiempo manualmente.'), { status: 422 });
		}
		const profile = mode === 'WALKING' ? 'routed-foot' : 'routed-car';
		const osrmProfile = 'driving';
		const coordinates = points.map(({ longitude, latitude }) => `${longitude.toFixed(6)},${latitude.toFixed(6)}`).join(';');
		const cacheKey = `${profile}:${coordinates}`;
		const cached = this.cache.get(cacheKey);
		if (cached && cached.expiresAt > Date.now()) return cached.result;

		const baseUrl = env.OSM_ROUTING_BASE_URL.replace(/\/$/, '');
		const url = `${baseUrl}/${profile}/route/v1/${osrmProfile}/${coordinates}?overview=full&geometries=geojson&steps=false`;
		const payload = await this.request(url);
		const route = payload.routes?.[0];
		if (payload.code !== 'Ok' || !route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration) || route.geometry?.type !== 'LineString' || !Array.isArray(route.geometry.coordinates)) {
			throw Object.assign(new Error(payload.message || 'El proveedor no pudo calcular una ruta para esos puntos. Puedes ingresar distancia y tiempo manualmente.'), { status: 502 });
		}

		const result: RouteEstimate = {
			distanceMeters: Number(route.distance),
			durationSeconds: Number(route.duration),
			geometry: { type: 'LineString', coordinates: route.geometry.coordinates },
			provider: 'OpenStreetMap / OSRM community routing',
			profile: mode === 'WALKING' ? 'foot' : 'car',
			...(mode === 'MOTORCYCLE' ? { modeNote: 'Estimación basada en el perfil de automóvil; no representa restricciones específicas para motocicletas.' } : {}),
		};
		this.cache.set(cacheKey, { expiresAt: Date.now() + 15 * 60 * 1000, result });
		return result;
	}

	private async request(url: string): Promise<OsrmResponse> {
		let releaseQueue!: () => void;
		const currentRequest = this.queue.then(async () => {
			const waitMs = Math.max(0, this.nextRequestAt - Date.now());
			if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
			this.nextRequestAt = Date.now() + 1100;
			let response: Response;
			try {
				response = await fetch(url, {
					headers: { 'User-Agent': 'ArteTours/1.0 (tour route planning)', 'Accept-Language': 'es' },
					signal: AbortSignal.timeout(20000),
				});
			} catch {
				throw Object.assign(new Error('No se pudo conectar con el proveedor de rutas OpenStreetMap/OSRM. Comprueba la red o introduce las métricas manualmente.'), { status: 502 });
			}
			if (!response.ok) throw Object.assign(new Error(`El servicio de rutas respondió HTTP ${response.status}. Puedes ingresar distancia y tiempo manualmente.`), { status: 502 });
			return response.json() as Promise<OsrmResponse>;
		});
		this.queue = new Promise<void>((resolve) => { releaseQueue = resolve; });
		void currentRequest.then(releaseQueue, releaseQueue);
		return currentRequest;
	}
}