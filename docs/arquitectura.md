# Arquitectura

## Vista general

```
App Flutter (Android / iOS / web) ──HTTPS──▶ Traefik ──▶ API NestJS ──▶ PostgreSQL
     │  caché local + cola offline                          (réplicas sin estado)
     └─ TTS (flutter_tts) · STT (speech_to_text)
```

## Backend (`services/api`)

Módulos desacoplados, cada uno con su controlador, servicio y DTO:

| Módulo | Responsabilidad |
|---|---|
| `auth` | Login, rotación de refresh tokens, cambio de contraseña. |
| `users` | Alta/baja de usuarios, restablecer contraseña, vínculos representante–estudiante. |
| `institution` | Aulas (nivel + paralelo + año lectivo). |
| `curriculum` | Mapa de progreso y lecciones; desbloqueo secuencial; estado de revisión pedagógica. |
| `progress` | Registro de intentos, estrellas, XP, racha, insignias, tiempo de uso, límite diario. |
| `reports` | Resumen por estudiante y panorama institucional. |
| `common` | Guards (JWT, roles), `AccessPolicy`, auditoría, hashing. |

Principios aplicados:

- **Única fuente de autorización de datos:** `AccessPolicy.assertCanViewStudent` decide quién ve a qué estudiante; ningún servicio replica esa lógica.
- **Reglas de juego puras y probadas:** `progress/gamification.ts` no toca la base de datos (estrellas, XP, racha con comodines, insignias).
- **Abierto/cerrado en el contenido:** cada actividad es un `type` + `config` JSON. Agregar un tipo nuevo requiere un widget en la app, no cambios en el API.
- **Idempotencia:** `POST /progress/attempts` acepta `clientId`; reenviar tras un corte de red no duplica el avance.
- **Escalado horizontal:** el API no guarda estado en memoria (las sesiones viven en PostgreSQL), por lo que se puede ejecutar en varias réplicas detrás de Traefik.

## Contrato de actividades

| `type` | Interacción |
|---|---|
| `choose` | Elegir una opción (texto o emoji), con enunciado leído en voz alta. |
| `order` | Ordenar sílabas, letras o números. |
| `match` | Unir dibujos con palabras. |
| `sort` | Clasificar elementos en dos grupos. |
| `say` | Pronunciar una palabra (STT) con retroalimentación; nunca bloquea al niño. |
| `trace` | Trazar una letra o un número con el dedo. |

## Aplicación (`apps/mobile`)

- **Capas:** `core/` (API, sesión, voz, almacenamiento), `features/<rol>/`, `widgets/`.
- **Sesión:** tokens en almacenamiento seguro del sistema; renovación automática con una sola petición en vuelo.
- **Sin conexión:** el mapa y las lecciones vistas se guardan en caché; los intentos hechos sin internet se encolan y se reenvían al reconectar.
- **Enrutamiento:** `go_router` con redirección única por sesión y rol.
- **Aprendizaje sin frustración:** completar una lección siempre da al menos 1 estrella; las respuestas falladas se repiten una vez al final como repaso; la racha tiene comodines.
