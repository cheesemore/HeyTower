import { RANGED_ATTACK_RANGE_THRESHOLD } from '../battleBonds';
import { ALLY_CLASSES, LAYOUT_SCALE } from '../constants';
import type { AllyClass } from '../types';

/** 我方近战索敌半径（设计像素，以自身为圆心） */
export const TD_ALLY_MELEE_AGGRO_RADIUS_DESIGN = 300;
/** 我方远程索敌 = 射程 + 此值（设计像素） */
export const TD_ALLY_RANGED_AGGRO_EXTRA_DESIGN = 100;
/** 敌方近战索敌半径（设计像素） */
export const TD_ENEMY_MELEE_AGGRO_RADIUS_DESIGN = 50;

export function tdIsRangedRangeDesign(rangeDesign: number): boolean {
  return rangeDesign >= RANGED_ATTACK_RANGE_THRESHOLD;
}

export function tdAllyAggroRadiusDesign(rangeDesign: number): number {
  return tdIsRangedRangeDesign(rangeDesign)
    ? rangeDesign + TD_ALLY_RANGED_AGGRO_EXTRA_DESIGN
    : TD_ALLY_MELEE_AGGRO_RADIUS_DESIGN;
}

export function tdEnemyAggroRadiusDesign(rangeDesign: number): number {
  return tdIsRangedRangeDesign(rangeDesign) ? rangeDesign : TD_ENEMY_MELEE_AGGRO_RADIUS_DESIGN;
}

export function tdAggroRadiusPx(rangeDesign: number, side: 'ally' | 'enemy'): number {
  const design =
    side === 'ally' ? tdAllyAggroRadiusDesign(rangeDesign) : tdEnemyAggroRadiusDesign(rangeDesign);
  return design * LAYOUT_SCALE;
}

/** 塔防：相对 JSON 配表的移动速度（表值 × 0.1） */
export const TD_TABLE_MOVE_SPEED_MULT = 0.1;
/** 塔防：碰撞/代币半径（表值 × 0.7） */
export const TD_TABLE_HIT_RADIUS_MULT = 0.7;
/** 塔防：远程射程（表值 × 0.7，近战射程不变） */
export const TD_TABLE_RANGED_RANGE_MULT = 0.7;

export function tdTableMoveSpeed(tableMoveSpeed: number): number {
  return tableMoveSpeed * TD_TABLE_MOVE_SPEED_MULT;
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
/** 每波小怪刷怪窗口时长（秒） */
export const TD_WAVE_SPAWN_SEC = 15;
/** 第 1 波小怪刷怪速率（只/秒） */
export const TD_WAVE_SPAWN_RATE_START = 1;
/** 第 19 波（末波小怪）刷怪速率（只/秒） */
export const TD_WAVE_SPAWN_RATE_END = 3;

/** 小怪波 waveIndex 0…TD_WAVE_COUNT-2：从 1 只/秒线性增至 3 只/秒 */
export function tdWaveSpawnRatePerSec(waveIndex: number): number {
  const lastMinionWave = TD_WAVE_COUNT - 2;
  if (lastMinionWave <= 0) return TD_WAVE_SPAWN_RATE_END;
  const w = Math.max(0, Math.min(lastMinionWave, Math.floor(waveIndex)));
  const t = w / lastMinionWave;
  return TD_WAVE_SPAWN_RATE_START + (TD_WAVE_SPAWN_RATE_END - TD_WAVE_SPAWN_RATE_START) * t;
}

/** 本波小怪总数 ≈ 速率 × 刷怪窗口 */
export function tdWaveMinionCount(waveIndex: number): number {
  return Math.max(1, Math.round(tdWaveSpawnRatePerSec(waveIndex) * TD_WAVE_SPAWN_SEC));
}
export const TD_WALL_MAX_HP = 3000;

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

/** 每升 1 级（相对 Lv.1）在表基础属性上额外 +10%（加算：500→550→600） */
export const TD_LEVEL_FLAT_STAT_BONUS_PER_LEVEL = 0.1;

/** 职业等级羁绊档位（仅触发特殊效果，不再叠乘属性） */
export const TD_CLASS_LEVEL_TIERS = [3, 6, 10, 15, 21] as const;
