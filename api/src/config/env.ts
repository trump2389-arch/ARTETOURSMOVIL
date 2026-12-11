import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
loadEnv({ path: [fileURLToPath(new URL('../../../.env', import.meta.url)), fileURLToPath(new URL('../../.env', import.meta.url))] });
const cleanEnvString = (v: unknown) =>
	typeof v === 'string' ? v.trim().replace(/^["']|["']$/g, '') : v;

const schema = z.object({
	PORT: z.coerce.number().default(3000),
	DATABASE_URL: z.preprocess(cleanEnvString, z.string().url()),
	JWT_SECRET: z.preprocess(cleanEnvString, z.string().min(32)),
	CORS_ORIGIN: z.preprocess(cleanEnvString, z.string().default('*')),
	OSM_ROUTING_BASE_URL: z.preprocess(cleanEnvString, z.string().url().default('https://routing.openstreetmap.de')),
	OSM_GEOCODER_BASE_URL: z.preprocess(cleanEnvString, z.string().url().default('https://nominatim.openstreetmap.org')),
});

export const env = schema.parse(process.env);