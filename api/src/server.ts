import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { checkPostgresConnection } from './data/datasources/postgres.js';
import { PostgresAuthService } from './data/services/postgresAuth.js';
import { createPostgresRepositories } from './data/repositories/postgresRepositories.js';
import { buildRoutes } from './presentation/routes/routes.js';
import { OpenStreetMapGeocoder } from './data/services/openStreetMapGeocoder.js';
import { OpenStreetMapRouter } from './data/services/openStreetMapRouter.js';
import { errorHandler } from './presentation/middlewares/http.js';
const app = express();
app.set('trust proxy', 1);
const auth = new PostgresAuthService();
const repositories = createPostgresRepositories();
const configuredOrigins = env.CORS_ORIGIN.split(',').map((item) => item.trim()).filter(Boolean);
app.use(cors({
	origin: (origin, callback) => {
		const isLocalOrAppOrigin =
			!origin ||
			/^https?:\/\/localhost(:\d+)?$/.test(origin) ||
			/^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin) ||
			origin === 'capacitor://localhost' ||
			origin === 'ionic://localhost';
		const isConfiguredOrigin =
			configuredOrigins.includes('*') ||
			(origin !== undefined && configuredOrigins.includes(origin));
		callback(null, isLocalOrAppOrigin || isConfiguredOrigin);
	},
}));
app.use(express.json({ limit: '10mb' }));
app.get('/health', (_req, res) => res.status(200).json({ status: 'ok', service: 'artetours-api' }));
app.get('/health/database', async (_req, res) => {
	try {
		await checkPostgresConnection();
		return res.status(200).json({ status: 'ok', database: 'connected', schema: 'artetours' });
	} catch (error) {
		console.error('Database health check failed:', error instanceof Error ? error.message : error);
		return res.status(503).json({ status: 'error', database: 'unavailable', schema: 'artetours' });
	}
});
app.use(buildRoutes({ auth, ...repositories, locations: new OpenStreetMapGeocoder(), routing: new OpenStreetMapRouter() }));
app.use(errorHandler);
app.listen(env.PORT, '0.0.0.0', () => console.log(`Arte Tours API listening on port ${env.PORT}`));