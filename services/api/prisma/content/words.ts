export type WordCat = 'animal' | 'fruta' | 'alimento' | 'cuerpo' | 'objeto' | 'naturaleza' | 'oficio' | 'familia' | 'transporte';

export interface Word { es: string; en: string; e: string; cat: WordCat; syl: string[] }

const w = (es: string, en: string, e: string, cat: WordCat, syl: string): Word => ({ es, en, e, cat, syl: syl.split('-') });

export const WORDS: Word[] = [
  w('gato', 'cat', '🐱', 'animal', 'ga-to'), w('perro', 'dog', '🐶', 'animal', 'pe-rro'), w('pato', 'duck', '🦆', 'animal', 'pa-to'),
  w('vaca', 'cow', '🐮', 'animal', 'va-ca'), w('oveja', 'sheep', '🐑', 'animal', 'o-ve-ja'), w('caballo', 'horse', '🐴', 'animal', 'ca-ba-llo'),
  w('pez', 'fish', '🐟', 'animal', 'pez'), w('mono', 'monkey', '🐵', 'animal', 'mo-no'), w('oso', 'bear', '🐻', 'animal', 'o-so'),
  w('león', 'lion', '🦁', 'animal', 'le-ón'), w('tortuga', 'turtle', '🐢', 'animal', 'tor-tu-ga'), w('rana', 'frog', '🐸', 'animal', 'ra-na'),
  w('abeja', 'bee', '🐝', 'animal', 'a-be-ja'), w('mariposa', 'butterfly', '🦋', 'animal', 'ma-ri-po-sa'), w('ballena', 'whale', '🐳', 'animal', 'ba-lle-na'),
  w('conejo', 'rabbit', '🐰', 'animal', 'co-ne-jo'), w('cerdo', 'pig', '🐷', 'animal', 'cer-do'), w('gallina', 'hen', '🐔', 'animal', 'ga-lli-na'),
  w('elefante', 'elephant', '🐘', 'animal', 'e-le-fan-te'), w('jirafa', 'giraffe', '🦒', 'animal', 'ji-ra-fa'), w('serpiente', 'snake', '🐍', 'animal', 'ser-pien-te'),
  w('manzana', 'apple', '🍎', 'fruta', 'man-za-na'), w('banano', 'banana', '🍌', 'fruta', 'ba-na-no'), w('uva', 'grape', '🍇', 'fruta', 'u-va'),
  w('naranja', 'orange', '🍊', 'fruta', 'na-ran-ja'), w('sandía', 'watermelon', '🍉', 'fruta', 'san-dí-a'), w('piña', 'pineapple', '🍍', 'fruta', 'pi-ña'),
  w('limón', 'lemon', '🍋', 'fruta', 'li-món'), w('fresa', 'strawberry', '🍓', 'fruta', 'fre-sa'), w('pera', 'pear', '🍐', 'fruta', 'pe-ra'),
  w('coco', 'coconut', '🥥', 'fruta', 'co-co'), w('mango', 'mango', '🥭', 'fruta', 'man-go'),
  w('pan', 'bread', '🍞', 'alimento', 'pan'), w('leche', 'milk', '🥛', 'alimento', 'le-che'), w('huevo', 'egg', '🥚', 'alimento', 'hue-vo'),
  w('queso', 'cheese', '🧀', 'alimento', 'que-so'), w('arroz', 'rice', '🍚', 'alimento', 'a-rroz'), w('helado', 'ice cream', '🍦', 'alimento', 'he-la-do'),
  w('mano', 'hand', '✋', 'cuerpo', 'ma-no'), w('ojo', 'eye', '👁️', 'cuerpo', 'o-jo'), w('oreja', 'ear', '👂', 'cuerpo', 'o-re-ja'),
  w('nariz', 'nose', '👃', 'cuerpo', 'na-riz'), w('boca', 'mouth', '👄', 'cuerpo', 'bo-ca'), w('pie', 'foot', '🦶', 'cuerpo', 'pie'), w('diente', 'tooth', '🦷', 'cuerpo', 'dien-te'),
  w('casa', 'house', '🏠', 'objeto', 'ca-sa'), w('libro', 'book', '📚', 'objeto', 'li-bro'), w('pelota', 'ball', '⚽', 'objeto', 'pe-lo-ta'),
  w('llave', 'key', '🔑', 'objeto', 'lla-ve'), w('silla', 'chair', '🪑', 'objeto', 'si-lla'), w('cama', 'bed', '🛏️', 'objeto', 'ca-ma'),
  w('zapato', 'shoe', '👟', 'objeto', 'za-pa-to'), w('sombrero', 'hat', '👒', 'objeto', 'som-bre-ro'), w('paraguas', 'umbrella', '☂️', 'objeto', 'pa-ra-guas'),
  w('lápiz', 'pencil', '✏️', 'objeto', 'lá-piz'), w('tambor', 'drum', '🥁', 'objeto', 'tam-bor'), w('guitarra', 'guitar', '🎸', 'objeto', 'gui-ta-rra'), w('reloj', 'clock', '⏰', 'objeto', 're-loj'),
  w('sol', 'sun', '☀️', 'naturaleza', 'sol'), w('luna', 'moon', '🌙', 'naturaleza', 'lu-na'), w('estrella', 'star', '⭐', 'naturaleza', 'es-tre-lla'),
  w('flor', 'flower', '🌸', 'naturaleza', 'flor'), w('árbol', 'tree', '🌳', 'naturaleza', 'ár-bol'), w('nube', 'cloud', '☁️', 'naturaleza', 'nu-be'),
  w('lluvia', 'rain', '🌧️', 'naturaleza', 'llu-via'), w('fuego', 'fire', '🔥', 'naturaleza', 'fue-go'), w('agua', 'water', '💧', 'naturaleza', 'a-gua'),
  w('montaña', 'mountain', '⛰️', 'naturaleza', 'mon-ta-ña'), w('volcán', 'volcano', '🌋', 'naturaleza', 'vol-cán'), w('playa', 'beach', '🏖️', 'naturaleza', 'pla-ya'),
  w('médico', 'doctor', '🧑‍⚕️', 'oficio', 'mé-di-co'), w('maestra', 'teacher', '🧑‍🏫', 'oficio', 'ma-es-tra'), w('bombero', 'firefighter', '🧑‍🚒', 'oficio', 'bom-be-ro'),
  w('cocinero', 'cook', '🧑‍🍳', 'oficio', 'co-ci-ne-ro'), w('agricultor', 'farmer', '🧑‍🌾', 'oficio', 'a-gri-cul-tor'), w('astronauta', 'astronaut', '🧑‍🚀', 'oficio', 'as-tro-nau-ta'),
  w('mamá', 'mom', '👩', 'familia', 'ma-má'), w('papá', 'dad', '👨', 'familia', 'pa-pá'), w('abuela', 'grandma', '👵', 'familia', 'a-bue-la'),
  w('abuelo', 'grandpa', '👴', 'familia', 'a-bue-lo'), w('bebé', 'baby', '👶', 'familia', 'be-bé'),
  w('carro', 'car', '🚗', 'transporte', 'ca-rro'), w('barco', 'ship', '🚢', 'transporte', 'bar-co'), w('avión', 'plane', '✈️', 'transporte', 'a-vión'),
  w('bicicleta', 'bike', '🚲', 'transporte', 'bi-ci-cle-ta'), w('tren', 'train', '🚆', 'transporte', 'tren'), w('bus', 'bus', '🚌', 'transporte', 'bus'),
];

export const wordsOf = (...cats: WordCat[]) => WORDS.filter((x) => cats.includes(x.cat));
