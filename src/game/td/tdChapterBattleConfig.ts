import chaptersDoc from '../config/wowBookChapters.json';
import { getNodeProgressMaxForBookChapter } from '../gearItems';
import { getWowChapterByBookId } from '../wowBookData';
import { scaledEnemyAtk, scaledEnemyHp } from '../unitDefs';
import { TD_TABLE_HP_MULT, TD_WAVE_COUNT } from './tdBattleConfig';

/** 塔防波次参数：可在 wowBookChapters.json 根 `tdBattleDefaults` 或每章 `tdBattle` 覆盖 */
export type TdBattleChapterOverrides = {
  /** 第 1 波刷怪速率（只/秒） */
  spawnRateStart?: number;
  /** 末波小怪刷怪速率（只/秒） */
  spawnRateEnd?: number;
  /** 第 1 波敌方数值倍率（在章节强度 × 篇内系数之后叠乘） */
  statMultStart?: number;
  /** 末波敌方数值倍率 */
  statMultEnd?: number;
};

type WowBookChaptersTdSlice = {
  tdBattleDefaults?: TdBattleChapterOverrides;
  chapters: Array<{ tdBattle?: TdBattleChapterOverrides }>;
};

const chaptersSlice = chaptersDoc as WowBookChaptersTdSlice;

export const TD_BATTLE_SPAWN_RATE_START = 1;
export const TD_BATTLE_SPAWN_RATE_END = 3;
export const TD_BATTLE_STAT_MULT_START = 1;
export const TD_BATTLE_STAT_MULT_END = 3;

function rootDefaults(): TdBattleChapterOverrides {
  return chaptersSlice.tdBattleDefaults ?? {};
}

/** 合并根默认 + 单章 `tdBattle`（chapterId 为全书 1 起） */
export function tdBattleTableForChapter(bookChapterId: number): TdBattleChapterOverrides {
  const merged: TdBattleChapterOverrides = { ...rootDefaults() };
  const ch = getWowChapterByBookId(bookChapterId);
  if (ch?.tdBattle) Object.assign(merged, ch.tdBattle);
  return merged;
}

function waveProgress01(waveIndex: number): number {
  const last = TD_WAVE_COUNT - 1;
  const w = Math.max(0, Math.min(last, Math.floor(waveIndex)));
  return last > 0 ? w / last : 1;
}

function lerpWaveValue(start: number, end: number, waveIndex: number): number {
  const t = waveProgress01(waveIndex);
  return start + (end - start) * t;
}

export function tdWaveSpawnRatePerSecForChapter(bookChapterId: number, waveIndex: number): number {
  const t = tdBattleTableForChapter(bookChapterId);
  const start = t.spawnRateStart ?? TD_BATTLE_SPAWN_RATE_START;
  const end = t.spawnRateEnd ?? TD_BATTLE_SPAWN_RATE_END;
  return lerpWaveValue(start, end, waveIndex);
}

/** 本波敌方 HP/ATK 叠乘倍率（1.0 → 3.0，按波次线性；各章可在表底 `tdBattle` 改起止值） */
export function tdWaveStatMult(bookChapterId: number, waveIndex: number): number {
  const t = tdBattleTableForChapter(bookChapterId);
  const start = t.statMultStart ?? TD_BATTLE_STAT_MULT_START;
  const end = t.statMultEnd ?? TD_BATTLE_STAT_MULT_END;
  return lerpWaveValue(start, end, waveIndex);
}

export function tdWaveMinionCountForChapter(bookChapterId: number, waveIndex: number, spawnSec: number): number {
  const rate = tdWaveSpawnRatePerSecForChapter(bookChapterId, waveIndex);
  return Math.max(1, Math.round(rate * spawnSec));
}

/**
 * 塔防敌方生命：书本关卡强度 × 篇内曲线 × 波次线性倍率 × 表 HP 系数。
 * `legacyRoundIndex` 由波次映射（见 `tdWaveLegacyScaleIndex`），与选关情报一致。
 */
export function tdScaledEnemyHp(
  chapter: 1 | 2 | 3,
  base: number,
  bookChapterId: number,
  bookStrengthMult: number,
  waveStatMult: number,
  legacyRoundIndex: number,
): number {
  const nodeMax = getNodeProgressMaxForBookChapter(bookChapterId);
  const tableHp = Math.max(1, Math.round(base * TD_TABLE_HP_MULT));
  const core = scaledEnemyHp(chapter, legacyRoundIndex, tableHp, bookStrengthMult, nodeMax);
  return Math.max(1, Math.round(core * waveStatMult));
}

export function tdScaledEnemyAtk(
  chapter: 1 | 2 | 3,
  base: number,
  bookChapterId: number,
  bookStrengthMult: number,
  waveStatMult: number,
  legacyRoundIndex: number,
): number {
  const nodeMax = getNodeProgressMaxForBookChapter(bookChapterId);
  const core = scaledEnemyAtk(chapter, legacyRoundIndex, base, bookStrengthMult, nodeMax);
  return Math.max(1, Math.round(core * waveStatMult));
}
