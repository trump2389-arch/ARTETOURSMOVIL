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
const auth = new PostgresAuthService();
const repositories = createPostgresRepositories();
app.use(cors({
	origin: (origin, callback) => {
		const isLocalFlutterOrigin = !origin || /^https?:\/\/localhost(:\d+)?$/.test(origin);
		const isConfiguredOrigin = env.CORS_ORIGIN === '*' || origin === env.CORS_ORIGIN;
		callback(null, isLocalFlutterOrigin || isConfiguredOrigin);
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
app.listen(env.PORT, () => console.log(`Arte Tours API listening on port ${env.PORT}`));