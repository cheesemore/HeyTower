import { RANGED_ATTACK_RANGE_THRESHOLD } from '../battleBonds';
import { ALLY_CLASSES, LAYOUT_SCALE } from '../constants';
import type { AllyClass } from '../types';

/** 我方近战索敌半径（设计像素，以自身为圆心） */
export const TD_ALLY_MELEE_AGGRO_RADIUS_DESIGN = 300;
/** 我方远程索敌 = 射程 + 此值（设计像素） */
export const TD_ALLY_RANGED_AGGRO_EXTRA_DESIGN = 100;
/** 敌方近战索敌半径（设计像素） */
export const TD_ENEMY_MELEE_AGGRO_RADIUS_DESIGN = 150;
/** 敌方远程索敌 = 射程 + 此值（设计像素） */
export const TD_ENEMY_RANGED_AGGRO_EXTRA_DESIGN = 50;

export function tdIsRangedRangeDesign(rangeDesign: number): boolean {
  return rangeDesign >= RANGED_ATTACK_RANGE_THRESHOLD;
}

export function tdAllyAggroRadiusDesign(rangeDesign: number): number {
  return tdIsRangedRangeDesign(rangeDesign)
    ? rangeDesign + TD_ALLY_RANGED_AGGRO_EXTRA_DESIGN
    : TD_ALLY_MELEE_AGGRO_RADIUS_DESIGN;
}

export function tdEnemyAggroRadiusDesign(rangeDesign: number): number {
  return tdIsRangedRangeDesign(rangeDesign)
    ? rangeDesign + TD_ENEMY_RANGED_AGGRO_EXTRA_DESIGN
    : TD_ENEMY_MELEE_AGGRO_RADIUS_DESIGN;
}

export function tdAggroRadiusPx(rangeDesign: number, side: 'ally' | 'enemy'): number {
  const design =
    side === 'ally' ? tdAllyAggroRadiusDesign(rangeDesign) : tdEnemyAggroRadiusDesign(rangeDesign);
  return design * LAYOUT_SCALE;
}

/** 塔防：我方相对 JSON 配表的移动速度（表值 × 0.1） */
export const TD_TABLE_MOVE_SPEED_MULT = 0.1;
/** 敌方相对 JSON 配表的移动速度（表值 × 0.05，为我方基础再减半） */
export const TD_ENEMY_TABLE_MOVE_SPEED_MULT = 0.05;
/** 我方单位在表移速基础上额外 +50% */
export const TD_ALLY_TABLE_MOVE_SPEED_MULT = 1.5;
/** 无锁定目标时索敌扫描间隔（秒） */
export const TD_AGGRO_RESCAN_SEC = 0.5;
/** 塔防：碰撞/代币设计半径倍率（与 HeyBro 一致：表值 × 1，再 × LAYOUT_SCALE 得像素） */
export const TD_TABLE_HIT_RADIUS_MULT = 1;
/** 塔防：远程射程（表值 × 0.7，近战射程不变） */
export const TD_TABLE_RANGED_RANGE_MULT = 0.7;

export function tdTableMoveSpeed(tableMoveSpeed: number): number {
  return tableMoveSpeed * TD_TABLE_MOVE_SPEED_MULT;
}

export function tdTableEnemyMoveSpeed(tableMoveSpeed: number): number {
  return tableMoveSpeed * TD_ENEMY_TABLE_MOVE_SPEED_MULT;
}

export function tdTableAllyMoveSpeed(tableMoveSpeed: number): number {
  return tableMoveSpeed * TD_TABLE_MOVE_SPEED_MULT * TD_ALLY_TABLE_MOVE_SPEED_MULT;
}

export function tdTableHitRadiusDesign(tableHitRadius: number): number {
  return tableHitRadius * TD_TABLE_HIT_RADIUS_MULT;
}

export function tdTableRangeDesign(tableRange: number): number {
  if (tableRange >= RANGED_ATTACK_RANGE_THRESHOLD) {
    return tableRange * TD_TABLE_RANGED_RANGE_MULT;
  }
  return tableRange;
}

/** 塔防战场固定使用怒焰裂谷底图 */
export const TD_BATTLE_DUNGEON_ID = 'ragefire_chasm';

export const TD_WAVE_COUNT = 20;
/** 上一波清场后、下一波开始前的间隔（秒） */
export const TD_WAVE_CLEAR_INTERVAL_SEC = 5;
/** 每波刷怪持续时长（秒），结束后进入波间停刷 */
export const TD_WAVE_SPAWN_SEC = 12;
/** 波间停刷时长（秒），再开下一波 */
export const TD_WAVE_PAUSE_SEC = 3;
/** @deprecated 使用 {@link tdWaveSpawnRatePerSecForChapter}；全局默认起止见 tdChapterBattleConfig */
export const TD_WAVE_SPAWN_RATE_START = 1;
/** @deprecated 使用 {@link tdWaveSpawnRatePerSecForChapter} */
export const TD_WAVE_SPAWN_RATE_END = 3;

export {
  tdWaveMinionCountForChapter as tdWaveMinionCount,
  tdWaveSpawnRatePerSecForChapter as tdWaveSpawnRatePerSec,
} from './tdChapterBattleConfig';
export const TD_WALL_MAX_HP = 3000;

/** 英雄阵亡后右侧栏复活读条（秒） */
export const TD_HERO_RESPAWN_SEC = 30;

/** 塔防：敌我及英雄表底 maxHp 战斗倍率（相对 allies.json / 怪物表 / heroBaseStats） */
export const TD_TABLE_HP_MULT = 5;

/** @deprecated 使用 {@link TD_TABLE_HP_MULT} */
export const TD_HERO_TABLE_HP_MULT = TD_TABLE_HP_MULT;

export function tdTableBaseHp(tableMaxHp: number): number {
  return Math.max(1, Math.round(tableMaxHp * TD_TABLE_HP_MULT));
}

/** 英雄巡逻线：距城墙向上的设计像素 */
export const TD_HERO_PATROL_DIST_FROM_WALL_DESIGN = 150;
/** 超过此线（更靠敌）则强制回到巡逻线 */
export const TD_HERO_RECALL_DIST_FROM_WALL_DESIGN = 600;

/** 塔防可用全部盟友职业 */
export const TD_CLASS_POOL = ALLY_CLASSES;
export type TdClassKind = AllyClass;

/** 场上已解锁的不同职业达到此数量后，手牌只从已解锁职业中抽取 */
export const TD_ROSTER_LOCK_SIZE = 5;

export function isTdClassKind(k: AllyClass): k is TdClassKind {
  return (TD_CLASS_POOL as readonly string[]).includes(k);
}

export const TD_MANA_MAX = 20;
export const TD_MANA_START = 10;
export const TD_MANA_REGEN_PER_SEC = 1;

export const TD_SUMMON_MANA_COST = 5;
export const TD_SUMMON_UNIT_COUNT = 3;

/** 部署落点后、战吼开始前的引导读条（秒） */
export const TD_DEPLOY_CHANNEL_SEC = 0.4;

/** 每升 1 级（相对 Lv.1）在表基础属性上额外 +10%（加算：500→550→600） */
export const TD_LEVEL_FLAT_STAT_BONUS_PER_LEVEL = 0.1;

/** 职业进阶档位阈值（仅触发特殊效果，不再叠乘属性） */
export const TD_CLASS_LEVEL_TIERS = [3, 6, 10, 15, 21] as const;
