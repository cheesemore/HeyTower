/** 本地存档主键（HeyTower）；读档时回退 heybro.* 以兼容旧数据 */
export const LS_CHAPTER_PROGRESS = 'heytower.chapterProgress.v1';
export const LS_CHAPTER_PROGRESS_LEGACY = 'heybro.chapterProgress.v1';

export const LS_HERO_META = 'heytower.heroMeta.v1';
export const LS_HERO_META_LEGACY = 'heybro.heroMeta.v1';

export const LS_CLASS_PROGRESS = 'heytower.classProgress.v1';
export const LS_CLASS_PROGRESS_LEGACY = 'heybro.classProgress.v1';

export const LS_PLAYER_GEAR = 'heytower.playerGear.v1';
export const LS_PLAYER_GEAR_LEGACY = 'heybro.playerGear.v1';

export const LS_GEAR_FARM_STAMINA = 'heytower.gearFarmStamina.v1';
export const LS_GEAR_FARM_STAMINA_LEGACY = 'heybro.gearFarmStamina.v1';

export function readLocalStorageItem(primary: string, legacy: string): string | null {
  const ls = typeof localStorage === 'undefined' ? null : localStorage;
  if (!ls) return null;
  return ls.getItem(primary) ?? ls.getItem(legacy);
}

export function writeLocalStorageItem(primary: string, value: string): void {
  const ls = typeof localStorage === 'undefined' ? null : localStorage;
  if (!ls) return;
  ls.setItem(primary, value);
}
