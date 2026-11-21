# Arte Tours API

API Node.js + TypeScript con Clean Architecture, Express y PostgreSQL remoto en Neon. La autenticación en modo Neon usa contraseñas con `scrypt` y tokens JWT propios.

## Desarrollo local

```bash
cd api
copy .env.example .env
npm install
npm run dev
```

Para Neon configura en `api/.env` `DATABASE_URL` con la cadena de conexión del proyecto y `JWT_SECRET` con una clave aleatoria de al menos 32 caracteres. Mantén ambas variables únicamente en el servidor. El frontend local apunta a la API con `VITE_API_URL=http://localhost:3000` en el `.env` de la raíz.

Ejecuta `supabase/migrations/0002_artetours_full_schema.sql` y después `0004`, `0005`, `0006`, `0007` y `0008` en la base PostgreSQL. Estos archivos son scripts SQL del esquema, no requieren conectar el proyecto a Supabase. No ejecutes `0000` ni `0003`: el primero es un esquema base alternativo y el segundo contiene permisos exclusivos de Supabase. En `0006`, omite las políticas y permisos destinados a `service_role`; la API se conecta directamente con PostgreSQL. Verifica `GET /health/database`; debe responder `200` con `database: connected`.

Si ya tienes datos en Supabase, expórtalos e impórtalos en PostgreSQL antes de retirar o eliminar ese proyecto. Cambiar la conexión de la aplicación no copia automáticamente los datos.

La API escucha en `PORT`; `GET /health` solo comprueba que el proceso está activo. `GET /health/database` además prueba la lectura de `artetours.usuarios`.

## Endpoints

- `POST /auth/login`
- `POST /auth/register`
- `POST /auth/forgot-password`
- `GET|POST|PUT|DELETE /users`
- `GET|POST|PUT|DELETE /guides`
- `GET|POST|PUT|DELETE /roles`
- `GET|POST|PUT|DELETE /tours`
- `GET|POST|PUT|DELETE /tour-categories`
- `GET|POST|PUT|DELETE /departures`
- `GET|POST|PUT|DELETE /bookings`
- `GET|POST|PUT|DELETE /clients`
- `GET|POST|PUT|DELETE /sales`
- `GET|POST|PUT|DELETE /payments`
- `POST|GET /payments/:id/comprobante` (subir o consultar una imagen JPG, PNG o WEBP de hasta 5 MB)
- `GET /payment-methods`
- `GET /permissions`
- `GET /settings`
- `PUT /settings/:section` (`profile`, `notifications`, `security`, `preferences`, `billing`, `integrations`)
- `GET /languages`
- `GET /reports/kpis`
- `GET /reports/sales?from=YYYY-MM-DD&to=YYYY-MM-DD`
- `GET /reports/top-tours`

Todos los endpoints excepto login, registro y recuperación exigen `Authorization: Bearer <jwt-token>`. Las mutaciones exigen roles según el recurso; eliminar exige `ADMINISTRADOR`.

El registro y login usan contraseñas cifradas con `scrypt` y sesiones JWT. Ajustes de facturación e integraciones requieren rol `ADMINISTRADOR`; los secretos se guardan en `ajustes_sistema` y nunca se devuelven al cliente.

## Despliegue en Render

1. En Render selecciona **New > Blueprint** y conecta `anarvaez0708-spec/Proyecto_Modelado`.
2. Render detectará el `render.yaml` de la raíz y usará `api/` como `rootDir`.
3. En el dashboard completa `DATABASE_URL`, `JWT_SECRET` y `CORS_ORIGIN`. Mantén `DATABASE_URL` y `JWT_SECRET` únicamente en las variables del servicio API.
4. Confirma el build `npm install && npm run build`, espera el despliegue y verifica `https://<servicio>.onrender.com/health`.

## Conectar el frontend

En los servicios del frontend sustituye los mocks por un cliente HTTP con una variable como:

```env
VITE_API_URL=https://<servicio>.onrender.com
```

Incluye el token JWT en cada llamada protegida:

```ts
fetch(`${import.meta.env.VITE_API_URL}/tours`, {
  headers: { Authorization: `Bearer ${jwt}` }
});
```

Los módulos actuales en `src/features/admin/*/*Services.js` son los puntos naturales para reemplazar las implementaciones mock.

## Nota del modelo

La tabla `usuarios` conserva `id_usuario BIGINT`; el JWT propio identifica al usuario mediante el claim `sub` y se valida contra ese perfil.