# Wamuna App

Plataforma educativa gamificada para estudiantes de Inicial 1–3 y de 1.º a 7.º de Educación General Básica,
de la **Unidad Educativa Fiscomisional Monseñor Ángel Barbisotti** (Esmeraldas, Ecuador).

| Componente | Tecnología | Carpeta |
|---|---|---|
| Aplicación (Android, iOS, web) | Flutter 3 · Riverpod · go_router | [`apps/mobile`](apps/mobile) |
| API | NestJS 11 · Prisma 7 · PostgreSQL 17 | [`services/api`](services/api) |
| Infraestructura | Docker Compose · Traefik | [`infra`](infra) |
| Documentación | | [`docs`](docs) |

## Roles

| Rol | Qué puede hacer |
|---|---|
| **Administrador** | Configura la institución: años lectivos, cursos y paralelos, niveles habilitados, usuarios, docentes y su asignación (tutor o materia), matrículas, promoción de fin de año y vínculos familiares. Ve la analítica de toda la institución. |
| **Docente** | Puede estar asignado a varios cursos, como tutor y/o por materia. Ve el avance, los aciertos y las alertas de los estudiantes de sus cursos. |
| **Representante** | Ve únicamente el progreso, el tiempo de uso, los logros y las áreas por reforzar de sus representados; define el límite diario de uso. |
| **Estudiante** | Aprende en su nivel con lecciones gamificadas (rachas, estrellas, insignias) y voz guiada. No accede a configuraciones ni a datos de otros alumnos. |

## Desarrollo local

Requisitos: Node 22+, Docker, Flutter 3.50+.

```bash
# 1. Base de datos y API
docker run -d --name wamuna-pg -e POSTGRES_USER=wamuna -e POSTGRES_PASSWORD=<clave-local> -e POSTGRES_DB=wamuna -p 5432:5432 postgres:17-alpine
cd services/api
cp .env.example .env          # completar DATABASE_URL y JWT_ACCESS_SECRET (>= 32 caracteres aleatorios)
npm ci
npx prisma migrate deploy
npx ts-node prisma/seed-content.ts          # carga el currículo
ADMIN_USERNAME=coordinacion npm run bootstrap:admin   # crea el primer administrador (imprime la clave una vez)
npm run start:dev

# 2. Aplicación
cd ../../apps/mobile
flutter pub get
flutter run --dart-define=API_BASE=http://localhost:3000/v1
```

Pruebas: `npm test` y `npm run test:e2e` (API, requiere PostgreSQL) · `flutter test` (app).

## Documentación

- [Arquitectura](docs/arquitectura.md)
- [Seguridad](docs/seguridad.md)
- [Operación y despliegue](docs/operacion.md)
- [Contenido curricular](docs/contenido-curricular.md)
