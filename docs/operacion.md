# Operación y despliegue

## Requisitos del servidor
Docker + Compose, Traefik en la red externa `dokploy-network` con el resolvedor de certificados `letsencrypt`, y un registro DNS A para `wamunaback.roltov.com` apuntando al servidor.

## Primer despliegue

```bash
git clone <repositorio> wamuna && cd wamuna
cp infra/.env.prod.example infra/.env.prod
# Editar infra/.env.prod: generar DB_PASSWORD y JWT_ACCESS_SECRET con `openssl rand -base64 48`
./infra/deploy.sh      # migra la base, carga/actualiza el currículo y levanta el API

# Crear el primer administrador (una sola vez; imprime la contraseña una única vez)
docker compose --env-file infra/.env.prod -f infra/compose.prod.yml run --rm --no-deps \
  -e ADMIN_USERNAME=coordinacion -e ADMIN_NAME="Coordinación" \
  -e DATABASE_URL=postgresql://wamuna:<DB_PASSWORD>@db:5432/wamuna api node dist/scripts/bootstrap-admin.js
```

El currículo se recarga en cada despliegue (idempotente); el progreso de los estudiantes se conserva.

## Datos de demostración

```bash
# Cargar (docentes, familias, estudiantes con histórico y progreso). Imprime las credenciales en CSV por la salida estándar.
docker compose --env-file infra/.env.prod -f infra/compose.prod.yml run --rm --no-deps -e DEMO_RESET=1 \
  -e DATABASE_URL=postgresql://wamuna:<DB_PASSWORD>@db:5432/wamuna api node dist/scripts/seed-demo.js > credenciales-demo.csv

# Retirar toda la demostración (solo usuarios marcados como demo y lo que quede vacío)
docker compose --env-file infra/.env.prod -f infra/compose.prod.yml run --rm --no-deps \
  -e DATABASE_URL=postgresql://wamuna:<DB_PASSWORD>@db:5432/wamuna api node dist/scripts/purge-demo.js
```

Las credenciales no se guardan en claro en ninguna parte; el CSV generado debe custodiarse y borrarse después de la demostración.

## Actualizar
```bash
git pull && ./infra/deploy.sh      # compila la imagen, ejecuta migraciones y reinicia el API
```

## Salud y diagnóstico
- `GET /health/live` (proceso) y `GET /health/ready` (base de datos).
- `docker compose -f infra/compose.prod.yml logs -f api`

## Respaldos
El servicio `backup` guarda un `pg_dump` comprimido por día en el volumen `wamuna-backups`. Rotación manual recomendada (conservar 14 días) con una tarea programada del servidor. Copiar periódicamente fuera del servidor.

Restaurar:
```bash
gunzip -c wamuna-AAAA-MM-DD.sql.gz | docker compose -f infra/compose.prod.yml exec -T db psql -U wamuna wamuna
```

## Capacidad
Un contenedor de API atiende cientos de solicitudes concurrentes (las peticiones son cortas y el cálculo pesado se limita al hash de contraseñas en el login). Para más carga: aumentar réplicas del servicio `api` y el tamaño del pool (`max` en `prisma.service.ts`), y medir con k6 antes del lanzamiento.

## Publicación de la app
```bash
cd apps/mobile
flutter build apk --release --dart-define=API_BASE=https://wamunaback.roltov.com/v1
```
Firmar el APK con una llave propia de la institución (no incluida en el repositorio) y distribuirlo internamente.
