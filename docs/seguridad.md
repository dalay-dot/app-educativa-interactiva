# Seguridad

## Autenticación y sesiones
- Contraseñas con **Argon2id**. Nunca se almacenan ni se registran en claro.
- Acceso mediante **JWT de 15 minutos** + **refresh token opaco** de 30 días, almacenado solo como hash SHA-256 y **rotado en cada uso**.
- **Detección de reutilización:** si se presenta un refresh token ya rotado, se revoca toda la familia de sesiones.
- Bloqueo temporal de 10 minutos tras 5 intentos fallidos; respuesta de tiempo constante para usuarios inexistentes; mensaje genérico ("usuario o contraseña incorrectos").
- Desactivar a un usuario o cambiar/restablecer su contraseña **revoca todas sus sesiones**.
- Las contraseñas iniciales son aleatorias, se muestran una sola vez y obligan a cambio de contraseña (adultos).
- No existen credenciales por defecto. El primer administrador se crea con `npm run bootstrap:admin`.

## Autorización (RBAC)
- Guard global JWT + guard de roles por decorador `@Roles(...)`.
- Control a nivel de dato con `AccessPolicy`: un estudiante solo se ve a sí mismo; un representante solo a sus representados vinculados; el administrador a todos.
- Un estudiante no puede abrir lecciones de niveles superiores al de su aula ni saltarse el orden de desbloqueo.

## Protección de la API
- `helmet`, límite de cuerpo (100 KB), CORS con lista blanca, `x-powered-by` desactivado.
- Validación estricta con `class-validator` (`whitelist` + `forbidNonWhitelisted`).
- Límite de peticiones: 120/min por IP, 10/min en login.
- Documentación Swagger deshabilitada en producción.
- Registro de auditoría de eventos sensibles (altas, cambios, restablecimientos, vínculos, reutilización de tokens).
- Logs estructurados con redacción de `Authorization`, contraseñas y tokens.

## Contenedores y despliegue
- Imagen multi-etapa, usuario no root, sistema de archivos de solo lectura, `cap_drop: ALL`, `no-new-privileges`, límites de memoria.
- Base de datos sin puertos publicados: solo accesible desde la red interna del stack.
- TLS con Let's Encrypt y HSTS en Traefik. Secretos solo en variables de entorno del servidor (`infra/.env.prod`, permisos 600, fuera de Git).

## Protección de menores y datos personales
- Datos mínimos: nombre para mostrar, usuario, avatar, progreso. Sin correos, teléfonos ni geolocalización de niños.
- Sin publicidad, sin SDKs de analítica de terceros, sin fuentes remotas.
- Zona de adultos protegida con reto matemático (control parental).
- Diseñado para alinearse con la Ley Orgánica de Protección de Datos Personales del Ecuador: finalidad educativa, minimización y consentimiento del representante. **La institución debe publicar su aviso de privacidad y recoger el consentimiento antes del lanzamiento.**

## Pendientes recomendados antes de escalar
- Rotar `JWT_ACCESS_SECRET` periódicamente y mover los secretos a un gestor (Docker secrets / Vault).
- Respaldos externos cifrados (el stack guarda copias diarias en un volumen local).
- Monitoreo y alertas (Uptime Kuma o similar) sobre `/health/ready`.
- Pruebas de carga (k6) y de penetración antes de abrir al público.
