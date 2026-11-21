import { Pool, type QueryResultRow } from 'pg';
import { env } from '../../config/env.js';

if (!env.DATABASE_URL) {
	console.warn('DATABASE_URL no está configurada; PostgreSQL directo permanece desactivado durante la transición.');
}

export const postgres = new Pool({
	connectionString: env.DATABASE_URL,
	max: 10,
	ssl: env.DATABASE_URL?.includes('neon.tech') ? { rejectUnauthorized: false } : undefined,
});

export async function query<T extends QueryResultRow = QueryResultRow>(text: string, values: unknown[] = []) {
	if (!env.DATABASE_URL) throw new Error('DATABASE_URL no está configurada.');
	return postgres.query<T>(text, values);
}

export async function checkPostgresConnection() {
	await query('select 1 from artetours.usuarios limit 1');
}