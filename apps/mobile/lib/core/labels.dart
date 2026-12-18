const levelLabels = {
  'INICIAL_1': 'Inicial 1', 'INICIAL_2': 'Inicial 2', 'INICIAL_3': 'Inicial 3',
  'EGB_1': '1.º de EGB', 'EGB_2': '2.º de EGB', 'EGB_3': '3.º de EGB', 'EGB_4': '4.º de EGB',
  'EGB_5': '5.º de EGB', 'EGB_6': '6.º de EGB', 'EGB_7': '7.º de EGB',
};

const areaEmoji = {'book': '📖', 'calculator': '🔢', 'leaf': '🌿', 'globe': '🌎', 'chat': '💬', 'palette': '🎨'};

const avatarEmoji = {'sol': '☀️', 'luna': '🌙', 'rio': '🌊', 'estrella': '⭐', 'ballena': '🐳', 'tortuga': '🐢', 'cóndor': '🦅', 'cohete': '🚀', 'tucan': '🦜', 'jaguar': '🐆'};

const badgeInfo = <String, (String, String)>{
  'first_lesson': ('🌱', 'Primera lección'),
  'lessons_10': ('📘', '10 lecciones'),
  'lessons_50': ('🏅', '50 lecciones'),
  'three_stars': ('🌟', 'Tres estrellas'),
  'star_collector': ('✨', 'Coleccionista'),
  'streak_3': ('🔥', 'Racha de 3 días'),
  'streak_7': ('🔥', 'Semana completa'),
  'streak_30': ('🏆', 'Mes imparable'),
};

String levelLabel(String? code) => levelLabels[code] ?? '';

const areaNames = {'LENG': 'Lenguaje', 'MATE': 'Matemática', 'CIEN': 'Ciencias', 'SOCI': 'Est. Sociales', 'ENGL': 'Inglés', 'ARTE': 'Arte'};
const roleLabels = {'ADMIN': 'Administrador', 'TEACHER': 'Docente', 'GUARDIAN': 'Representante', 'STUDENT': 'Estudiante'};
const statusLabels = {'ACTIVE': 'Cursando', 'PROMOTED': 'Aprobó', 'REPEATED': 'Repitió', 'GRADUATED': 'Egresó', 'WITHDRAWN': 'Retirado', 'TRANSFERRED': 'Trasladado'};
const shiftLabels = {'MATUTINA': 'Matutina', 'VESPERTINA': 'Vespertina'};
String levelShort(String? code) => code == null ? '' : code.startsWith('EGB_') ? '${code.substring(4)}.º' : levelLabel(code);
