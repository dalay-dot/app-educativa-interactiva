import { Activity, Rng, choose, pick, sample, shuffle } from './engine';

type Gen = (r: Rng, level: number) => Activity;

/** Elige un valor de una tabla [clave, valor] y usa los demás valores como distractores. */
function fromTable(r: Rng, table: readonly (readonly [string, string])[], prompt: (k: string) => string, extra: Record<string, unknown> = {}): Activity {
  const [k, v] = pick(r, table);
  const others = [...new Set(table.map((t) => t[1]).filter((x) => x !== v))];
  return choose(r, prompt(k), v, sample(r, others, 3), { speak: prompt(k), ...extra });
}

// ───────── Lenguaje ─────────
const SYNONYMS = [['feliz', 'contento'], ['grande', 'enorme'], ['rápido', 'veloz'], ['bonito', 'hermoso'], ['casa', 'hogar'], ['hablar', 'conversar'], ['comenzar', 'empezar'], ['pequeño', 'diminuto'], ['valiente', 'audaz'], ['difícil', 'complicado'], ['amigo', 'compañero'], ['caminar', 'andar']] as const;
const ANTONYMS = [['alto', 'bajo'], ['día', 'noche'], ['frío', 'caliente'], ['abrir', 'cerrar'], ['subir', 'bajar'], ['lleno', 'vacío'], ['rápido', 'lento'], ['fuerte', 'débil'], ['limpio', 'sucio'], ['entrar', 'salir'], ['ganar', 'perder'], ['antes', 'después'], ['gordo', 'delgado'], ['nuevo', 'viejo']] as const;
const ACCENTS = [['canción', 'aguda'], ['camión', 'aguda'], ['café', 'aguda'], ['sofá', 'aguda'], ['árbol', 'llana'], ['lápiz', 'llana'], ['fácil', 'llana'], ['azúcar', 'llana'], ['teléfono', 'esdrújula'], ['pájaro', 'esdrújula'], ['murciélago', 'esdrújula'], ['plátano', 'esdrújula'], ['rápido', 'esdrújula'], ['música', 'esdrújula']] as const;
const SENTENCES = ['El gato duerme en la cama', 'Mi mamá cocina arroz', 'Los niños juegan en el patio', 'La ballena nada en el mar', 'Yo leo un libro de cuentos', 'El sol sale por la mañana', 'Mi escuela está en Esmeraldas', 'Los pájaros vuelan muy alto', 'Ana y Luis comparten sus juguetes', 'El río lleva agua al mar', 'Mañana iremos a la playa', 'La maestra explica la lección'];

export const synonym: Gen = (r) => {
  const [a, b] = pick(r, SYNONYMS);
  return choose(r, `¿Qué palabra significa casi lo mismo que "${a}"?`, b, sample(r, SYNONYMS.map((s) => s[1]).filter((x) => x !== b), 3), { speak: `Sinónimo de ${a}` });
};
export const antonym: Gen = (r) => {
  const [a, b] = pick(r, ANTONYMS);
  return choose(r, `¿Cuál es el contrario de "${a}"?`, b, sample(r, ANTONYMS.map((s) => s[1]).filter((x) => x !== b), 3), { speak: `Contrario de ${a}` });
};
export const accentType: Gen = (r) => {
  const [w, t] = pick(r, ACCENTS);
  return choose(r, `La palabra "${w}" es...`, t, ['aguda', 'llana', 'esdrújula'], { speak: w, hint: 'Aguda: acento en la última sílaba. Llana: en la penúltima. Esdrújula: en la antepenúltima.' });
};
export const sentenceOrder: Gen = (r) => {
  const s = pick(r, SENTENCES);
  const words = s.split(' ');
  return { type: 'order', config: { prompt: 'Ordena las palabras para formar la oración', speak: s, items: shuffle(r, words), answer: words } };
};

const VERBS = [['cantar', 'ar'], ['bailar', 'ar'], ['estudiar', 'ar'], ['caminar', 'ar'], ['saltar', 'ar'], ['comer', 'er'], ['beber', 'er'], ['correr', 'er'], ['aprender', 'er'], ['vivir', 'ir'], ['escribir', 'ir'], ['subir', 'ir']] as const;
export const verbConj: Gen = (r, level) => {
  const [inf, kind] = pick(r, VERBS);
  const stem = inf.slice(0, -2);
  const tenses = level >= 8 ? ['presente', 'pretérito', 'futuro'] : ['presente', 'pretérito'];
  const tense = pick(r, tenses);
  const forms: Record<string, Record<string, string>> = {
    presente: { yo: stem + 'o', tú: stem + (kind === 'ar' ? 'as' : 'es'), nosotros: stem + (kind === 'ar' ? 'amos' : kind === 'er' ? 'emos' : 'imos') },
    pretérito: { yo: stem + (kind === 'ar' ? 'é' : 'í'), tú: stem + (kind === 'ar' ? 'aste' : 'iste'), nosotros: stem + (kind === 'ar' ? 'amos' : kind === 'er' ? 'imos' : 'imos') },
    futuro: { yo: inf + 'é', tú: inf + 'ás', nosotros: inf + 'emos' },
  };
  const person = pick(r, ['yo', 'tú', 'nosotros']);
  const correct = forms[tense][person];
  const wrong = Object.values(forms).flatMap((f) => Object.values(f)).filter((x) => x !== correct);
  return choose(r, `Verbo "${inf}", ${person}, ${tense}:`, correct, sample(r, wrong, 3), { speak: `${inf}, ${tense}` });
};

// ───────── Sociales ─────────
const CAPITALS = [['Ecuador', 'Quito'], ['Colombia', 'Bogotá'], ['Perú', 'Lima'], ['Brasil', 'Brasilia'], ['Argentina', 'Buenos Aires'], ['Chile', 'Santiago'], ['México', 'Ciudad de México'], ['España', 'Madrid'], ['Francia', 'París'], ['Italia', 'Roma'], ['Alemania', 'Berlín'], ['Japón', 'Tokio'], ['Estados Unidos', 'Washington D. C.'], ['Canadá', 'Ottawa'], ['Egipto', 'El Cairo'], ['Venezuela', 'Caracas'], ['Uruguay', 'Montevideo'], ['Cuba', 'La Habana'], ['China', 'Pekín']] as const;
const PROVINCES = [['Esmeraldas', 'Esmeraldas'], ['Pichincha', 'Quito'], ['Guayas', 'Guayaquil'], ['Azuay', 'Cuenca'], ['Manabí', 'Portoviejo'], ['Imbabura', 'Ibarra'], ['Loja', 'Loja'], ['Tungurahua', 'Ambato'], ['Chimborazo', 'Riobamba'], ['Cotopaxi', 'Latacunga'], ['Carchi', 'Tulcán'], ['Los Ríos', 'Babahoyo'], ['El Oro', 'Machala'], ['Napo', 'Tena'], ['Pastaza', 'Puyo'], ['Sucumbíos', 'Nueva Loja'], ['Morona Santiago', 'Macas'], ['Zamora Chinchipe', 'Zamora'], ['Bolívar', 'Guaranda'], ['Cañar', 'Azogues']] as const;
export const capitals: Gen = (r) => fromTable(r, CAPITALS, (k) => `¿Cuál es la capital de ${k}?`);
export const provinces: Gen = (r) => fromTable(r, PROVINCES, (k) => `¿Cuál es la capital de la provincia de ${k}?`);

// ───────── Ciencias ─────────
const ANIMAL_CLASS = [['el perro', 'mamífero'], ['el delfín', 'mamífero'], ['el cóndor', 'ave'], ['el pingüino', 'ave'], ['la serpiente', 'reptil'], ['la tortuga', 'reptil'], ['la rana', 'anfibio'], ['la salamandra', 'anfibio'], ['el tiburón', 'pez'], ['el atún', 'pez'], ['la abeja', 'insecto'], ['la mariposa', 'insecto'], ['el cangrejo', 'crustáceo'], ['el caracol', 'molusco']] as const;
const SYSTEMS = [['el corazón', 'circulatorio'], ['los pulmones', 'respiratorio'], ['el estómago', 'digestivo'], ['el cerebro', 'nervioso'], ['los huesos', 'óseo'], ['los músculos', 'muscular'], ['los riñones', 'excretor']] as const;
const STATES = [['el hielo', 'sólido'], ['el agua de la llave', 'líquido'], ['el vapor', 'gaseoso'], ['la piedra', 'sólido'], ['el aire', 'gaseoso'], ['la miel', 'líquido'], ['la madera', 'sólido'], ['el jugo', 'líquido']] as const;
const PLANETS = ['Mercurio', 'Venus', 'la Tierra', 'Marte', 'Júpiter', 'Saturno', 'Urano', 'Neptuno'];

export const animalClass: Gen = (r) => fromTable(r, ANIMAL_CLASS, (k) => `${k[0].toUpperCase()}${k.slice(1)} es un...`);
export const organSystem: Gen = (r) => fromTable(r, SYSTEMS, (k) => `${k[0].toUpperCase()}${k.slice(1)} pertenece al sistema...`);
export const statesOf: Gen = (r) => fromTable(r, STATES, (k) => `${k[0].toUpperCase()}${k.slice(1)} está en estado...`);
export const planetOrder: Gen = (r) => {
  const i = Math.floor(r() * PLANETS.length);
  const ord = ['primer', 'segundo', 'tercer', 'cuarto', 'quinto', 'sexto', 'séptimo', 'octavo'][i];
  return choose(r, `¿Cuál es el ${ord} planeta desde el Sol?`, PLANETS[i], sample(r, PLANETS.filter((p) => p !== PLANETS[i]), 3), { visual: '☀️ 🪐', speak: `¿Cuál es el ${ord} planeta desde el Sol?` });
};

// ───────── Inglés ─────────
const IRREGULAR = [['go', 'went'], ['eat', 'ate'], ['see', 'saw'], ['have', 'had'], ['make', 'made'], ['take', 'took'], ['come', 'came'], ['write', 'wrote'], ['run', 'ran'], ['drink', 'drank'], ['buy', 'bought'], ['give', 'gave'], ['sleep', 'slept'], ['swim', 'swam'], ['speak', 'spoke']] as const;
const OPPOSITES = [['big', 'small'], ['hot', 'cold'], ['up', 'down'], ['happy', 'sad'], ['fast', 'slow'], ['old', 'young'], ['open', 'close'], ['day', 'night'], ['tall', 'short'], ['clean', 'dirty']] as const;
const BE: [string, string][] = [['I', 'am'], ['You', 'are'], ['He', 'is'], ['She', 'is'], ['It', 'is'], ['We', 'are'], ['They', 'are']];
const HAVE: [string, string][] = [['I', 'have'], ['You', 'have'], ['He', 'has'], ['She', 'has'], ['We', 'have'], ['They', 'have']];

export const enIrregular: Gen = (r) => {
  const [a, b] = pick(r, IRREGULAR);
  return choose(r, `Past of "${a}":`, b, [...sample(r, IRREGULAR.map((x) => x[1] as string).filter((x) => x !== b), 2), a + 'ed'], { speak: `Past of ${a}`, lang: 'en-US' });
};
export const enOpposite: Gen = (r) => {
  const [a, b] = pick(r, OPPOSITES);
  return choose(r, `Opposite of "${a}":`, b, sample(r, OPPOSITES.map((x) => x[1]).filter((x) => x !== b), 3), { speak: `Opposite of ${a}`, lang: 'en-US' });
};
export const enBe: Gen = (r) => {
  const useHave = r() < 0.4;
  const [s, v] = pick(r, useHave ? HAVE : BE);
  const opts = useHave ? ['have', 'has'] : ['am', 'is', 'are'];
  return choose(r, `${s} ___ ${useHave ? 'a pencil.' : 'ready.'}`, v, opts, { speak: `${s} ${v} ${useHave ? 'a pencil' : 'ready'}`, lang: 'en-US' });
};

// ───────── Arte y movimiento ─────────
const FAMILIES = [['la guitarra', 'cuerdas'], ['el violín', 'cuerdas'], ['el arpa', 'cuerdas'], ['la flauta', 'viento'], ['la trompeta', 'viento'], ['la quena', 'viento'], ['el tambor', 'percusión'], ['la marimba', 'percusión'], ['el bombo', 'percusión'], ['las maracas', 'percusión']] as const;
const TEMPERATURE = [['el rojo', 'cálido'], ['el naranja', 'cálido'], ['el amarillo', 'cálido'], ['el azul', 'frío'], ['el verde', 'frío'], ['el morado', 'frío']] as const;
const CULTURE = [['el sanjuanito', 'música tradicional'], ['el pasillo', 'música tradicional'], ['la marimba', 'instrumento'], ['el bombo', 'instrumento'], ['Oswaldo Guayasamín', 'pintor'], ['Eduardo Kingman', 'pintor'], ['La Tolita', 'cultura precolombina'], ['Valdivia', 'cultura precolombina']] as const;

export const instrumentFamily: Gen = (r) => fromTable(r, FAMILIES, (k) => `${k[0].toUpperCase()}${k.slice(1)} es un instrumento de...`);
export const warmCold: Gen = (r) => fromTable(r, TEMPERATURE, (k) => `${k[0].toUpperCase()}${k.slice(1)} es un color...`);
export const culturalEcuador: Gen = (r) => fromTable(r, CULTURE, (k) => `¿Qué es ${k}?`);

const HABITS: [string, string, 'saludable' | 'no saludable'][] = [['🥦', 'comer verduras', 'saludable'], ['🍬', 'comer muchos dulces', 'no saludable'], ['💧', 'tomar agua', 'saludable'], ['🛋️', 'estar sentado todo el día', 'no saludable'], ['🏃', 'hacer ejercicio', 'saludable'], ['😴', 'dormir bien', 'saludable'], ['🧼', 'lavarse las manos', 'saludable'], ['🌙', 'trasnochar jugando', 'no saludable']];
export const healthySort: Gen = (r) => {
  const items = sample(r, HABITS, 6);
  return { type: 'sort', config: { prompt: '¿Es un hábito saludable o no?', bins: [{ id: 'saludable', label: 'saludable' }, { id: 'no saludable', label: 'no saludable' }], items: items.map(([emoji, label, bin]) => ({ id: label, emoji, label, bin })) } };
};
