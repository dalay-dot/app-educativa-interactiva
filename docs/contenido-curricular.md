# Contenido curricular

## Niveles
Inicial 1, 2 y 3; 1.º a 7.º de Educación General Básica. La complejidad crece con el nivel.

## Áreas
| Código | Área | Enfoque |
|---|---|---|
| `LENG` | Lenguaje y Palabras | Conciencia fonológica, sílabas, lectura, gramática, tipos de texto. |
| `MATE` | Matemática | Conteo, operaciones, método concreto → pictórico → abstracto, fracciones, geometría, álgebra inicial. |
| `CIEN` | Ciencias Naturales | Seres vivos, materia, cuerpo humano, ecosistemas (incluye manglar y fauna de Ecuador). |
| `SOCI` | Estudios Sociales y Valores | Convivencia, Ecuador, América y el mundo, ciudadanía global. |
| `ENGL` | Inglés | Vocabulario y gramática de Pre-A1 a A2. |
| `ARTE` | Arte, Cultura y Movimiento | Color, ritmo, música (marimba, pasillo), educación física. |

## Cómo se genera
- `services/api/prisma/content/` define el contenido en código tipado:
  - `words.ts`: vocabulario ilustrado (español, inglés, emoji, sílabas).
  - `generators.ts` y `math.ts`: generadores de actividades con semilla fija (mismo resultado en cada carga).
  - `facts.ts`: preguntas redactadas a mano por nivel y área.
  - `build.ts`: ensambla unidades, lecciones y actividades.
- `npx ts-node prisma/seed-content.ts` carga o actualiza el currículo de forma idempotente (los identificadores son estables, por lo que el progreso de los estudiantes se conserva).

## Estado actual
**Material inicial, pendiente de revisión pedagógica.** Todas las lecciones nacen como `PENDING_REVIEW`. Los niveles 4.º–7.º tienen menos lecciones (preguntas redactadas a mano) que Inicial–3.º, donde los generadores producen más variedad.

Flujo recomendado:
1. Docentes revisan por nivel y área.
2. El administrador aprueba lecciones (`PATCH /v1/curriculum/lessons/:id/review`).
3. Con `CONTENT_REQUIRE_REVIEW=true` solo se muestran a estudiantes las lecciones aprobadas.

## Sobre los estándares
La estructura se inspira en prácticas reconocidas (aprendizaje por juego, fonética sintética, método de Singapur para matemática, dominio progresivo, niveles del MCER para inglés) y en las áreas del currículo ecuatoriano. La alineación fina con las destrezas con criterio de desempeño del Ministerio de Educación debe validarla el equipo docente.
