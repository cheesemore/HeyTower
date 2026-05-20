import {
  BOND_MEGA_RADIUS_MULT,
  BOND_MEGA_STAT_MULT,
  hasBondUltimate,
  priestBondHealCoeff,
} from '../battleBonds';
import { RANGED_ATTACK_RANGE_THRESHOLD } from '../battleBonds';
import { LAYOUT_SCALE } from '../constants';
import { archerAdvanceCombatFlags } from './tdArcherAdvance';
import { mageAdvanceCombatFlags } from './tdMageAdvance';
import { knightAdvanceCombatFlags } from './tdKnightAdvance';
import { warriorAdvanceCombatFlags } from './tdWarriorAdvance';
import type { TdClassKind } from './tdBattleConfig';
import { TD_CLASS_LEVEL_TIERS, TD_LEVEL_FLAT_STAT_BONUS_PER_LEVEL } from './tdBattleConfig';
import { tdRosterBondHpAtkBonus, type TdRosterBondContext } from './tdRosterBond';

export type TdBondCombatFlags = {
  warriorBlockChance: number;
  warriorBlockRetain: number;
  warriorBlocksRanged: boolean;
  warriorCounterOnBlock: boolean;
  mageSplashRadiusPx: number;
  mageArcaneWardHits: number;
  mageBlinkOnHit: boolean;
  archerFocusCap: number;
  archerRangeBonusPx: number;
  archerAutoKite: boolean;
  archerPierceRangedCritChance: number;
  archerPierceEveryNAttacks: number;
  knightChargeDamageMult: number;
  priestHealCoeff: number;
  isMega: boolean;
  hasUltimate: boolean;
};

export type TdAllyCombatStats = {
  maxHp: number;
  atk: number;
  hitRadiusPx: number;
  flags: TdBondCombatFlags;
};

/** Lv.1 = 1× 表基础；Lv.2 = +10% 基础；Lv.3 = +20% 基础（相对 Lv.1 每级 +10% 基础值） */
export function levelFlatStatMultiplier(level: number): number {
  const lv = Math.max(1, Math.floor(level));
  return 1 + TD_LEVEL_FLAT_STAT_BONUS_PER_LEVEL * (lv - 1);
}

function bondFlagsForLevel(kind: TdClassKind, lv: number, isMega: boolean): TdBondCombatFlags {
  const warrior =
    kind === 'warrior' ? warriorAdvanceCombatFlags(lv, isMega) : null;
  const archer = kind === 'archer' ? archerAdvanceCombatFlags(lv, isMega) : null;
  const mage = kind === 'mage' ? mageAdvanceCombatFlags(lv, isMega) : null;
  const knight = kind === 'knight' ? knightAdvanceCombatFlags(lv, isMega) : null;
  return {
    warriorBlockChance: warrior?.warriorBlockChance ?? 0,
    warriorBlockRetain: warrior?.warriorBlockRetain ?? 0.65,
    warriorBlocksRanged: warrior?.warriorBlocksRanged ?? false,
    warriorCounterOnBlock: warrior?.warriorCounterOnBlock ?? false,
    mageSplashRadiusPx: mage?.mageSplashRadiusPx ?? 0,
    mageArcaneWardHits: mage?.mageArcaneWardHits ?? 0,
    mageBlinkOnHit: mage?.mageBlinkOnHit ?? false,
    archerFocusCap: archer?.archerFocusCap ?? 0,
    archerRangeBonusPx: archer?.archerRangeBonusPx ?? 0,
    archerAutoKite: archer?.archerAutoKite ?? false,
    archerPierceRangedCritChance: archer?.archerPierceRangedCritChance ?? 0,
    archerPierceEveryNAttacks: archer?.archerPierceEveryNAttacks ?? 0,
    knightChargeDamageMult: knight?.knightChargeDamageMult ?? 2,
    priestHealCoeff: kind === 'priest' ? priestBondHealCoeff(lv) : 0.75,
    isMega,
    hasUltimate: hasBondUltimate(lv),
  };
}

/**
 * 按职业等级计算属性：仅「每级 +10% 表基础」加算；`forceMega` 时该兵再乘极巨化倍率。
 * 进阶档位只影响 flags（格挡、溅射等），不再叠乘攻血。
 */
export function computeAllyCombatStats(
  kind: TdClassKind,
  classLevels: Record<TdClassKind, number>,
  baseMaxHp: number,
  baseAtk: number,
  baseHitRadiusDesign: number,
  forceMega = false,
  rosterBond?: TdRosterBondContext,
): TdAllyCombatStats {
  const lv = classLevels[kind];
  const levelMult = levelFlatStatMultiplier(lv);
  const rosterBonus = rosterBond ? tdRosterBondHpAtkBonus(rosterBond) : 0;
  const mult = levelMult + rosterBonus;
  let maxHp = Math.max(1, Math.round(baseMaxHp * mult));
  let atk = Math.max(1, Math.round(baseAtk * mult));
  let radiusDesign = baseHitRadiusDesign;

  if (forceMega) {
    maxHp = Math.max(1, Math.round(maxHp * BOND_MEGA_STAT_MULT));
    atk = Math.max(1, Math.round(atk * BOND_MEGA_STAT_MULT));
    radiusDesign *= BOND_MEGA_RADIUS_MULT;
  }

  return {
    maxHp,
    atk,
    hitRadiusPx: Math.max(8, Math.round(radiusDesign * LAYOUT_SCALE)),
    flags: bondFlagsForLevel(kind, lv, forceMega),
  };
}

/** 属性提升时当前生命与最大生命同步增加差值（非按比例缩放） */
export function applyFlatHpAtkUpgrade(
  currentHp: number,
  currentMax: number,
  newMax: number,
  newAtk: number,
): { hp: number; maxHp: number; atk: number } {
  const add = Math.max(0, newMax - currentMax);
  return {
    maxHp: newMax,
    hp: Math.min(newMax, currentHp + add),
    atk: newAtk,
  };
}

export function crossedNewAdvance(oldLv: number, newLv: number): number | null {
  for (const t of TD_CLASS_LEVEL_TIERS) {
    if (oldLv < t && newLv >= t) return t;
  }
  return null;
}

/** 从当前阶升到下一阶所需召唤次数（<10 阶→1；10–14 阶→2；≥15 阶→3） */
export function tdSummonsRequiredForNextLevel(currentLv: number): number {
  const lv = Math.max(0, Math.floor(currentLv));
  if (lv < 10) return 1;
  if (lv < 15) return 2;
  return 3;
}

/**
 * 左侧条 / 手牌阶数文案：有累计进度时显示「10阶(1/2)」；升阶后无进度则「11阶」。
 */
export function tdAdvanceLevelDisplayText(currentLv: number, pickProgress: number): string {
  const lv = Math.max(0, Math.floor(currentLv));
  const picks = Math.max(0, Math.floor(pickProgress));
  const cost = tdSummonsRequiredForNextLevel(lv);
  if (cost <= 1 || picks <= 0) return `${lv} 阶`;
  return `${lv} 阶(${picks}/${cost})`;
}

/** @deprecated 使用 {@link crossedNewAdvance} */
export const crossedNewTier = crossedNewAdvance;

export function isRangedUnit(rangeDesign: number): boolean {
  return rangeDesign >= RANGED_ATTACK_RANGE_THRESHOLD;
}
