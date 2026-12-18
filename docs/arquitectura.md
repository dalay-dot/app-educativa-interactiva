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
| `academic` | Ajustes institucionales, años lectivos, aulas (curso + paralelo + jornada por año), asignación de docentes (tutor o materia), matrículas con histórico y promoción de fin de año. |
| `curriculum` | Mapa de progreso y lecciones; desbloqueo secuencial; estado de revisión pedagógica. |
| `progress` | Registro de intentos, estrellas, XP, racha, insignias, tiempo de uso, límite diario. |
| `reports` | Informe por estudiante (con histórico escolar), por aula (alertas) y panorama institucional. |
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

## Modelo académico

- **SchoolYear** → **Classroom** (nivel + paralelo + jornada + capacidad, únicos por año) → **Enrollment** (estudiante en un aula de un año).
- Cada matrícula guarda al cerrarse una instantánea (lecciones, estrellas, aciertos, minutos), por lo que el histórico del estudiante se conserva aunque cambie de nivel. El progreso (`LessonProgress`, `Attempt`) no se borra nunca.
- El nivel de contenido del estudiante es el de su aula vigente (`User.classroomId`). La **promoción** (`POST /school-years/promote`, con `dryRun`) lo pasa al siguiente curso, genera las aulas destino que falten, marca repetidores y egresados y deja vigente el año nuevo.
- **TeacherAssignment**: un docente puede tener muchas asignaciones; `TUTOR` (uno por aula) o `SUBJECT` con el área que dicta. Un docente solo ve los estudiantes de las aulas donde está asignado.
- **Setting**: ajustes editables (institución, niveles habilitados, umbrales de alerta).
