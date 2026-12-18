/** Ajustes institucionales editables por el administrador (clave → valor JSON validado). */
export const SETTING_DEFAULTS = {
  institution: { name: 'Unidad Educativa Fiscomisional “Monseñor Ángel Barbisotti”', city: 'Esmeraldas', motto: '' },
  levels: { enabled: ['EGB_1', 'EGB_2', 'EGB_3', 'EGB_4', 'EGB_5', 'EGB_6', 'EGB_7'] },
  rules: { defaultDailyLimitMinutes: null as number | null, atRiskInactiveDays: 7, atRiskAccuracy: 60, parallelsSuggested: ['A', 'B', 'C'] },
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
export const SETTING_KEYS = Object.keys(SETTING_DEFAULTS) as SettingKey[];
