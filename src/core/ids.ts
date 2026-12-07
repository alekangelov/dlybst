export const MODULE_IDS = ['money', 'train', 'sleep', 'people', 'home', 'journal'] as const;
export type ModuleId = (typeof MODULE_IDS)[number];
