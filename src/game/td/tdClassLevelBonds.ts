import {
  archerBondDoubleShotChance,
  archerBondFocusCap,
  archerBondRangeBonusDesign,
  BOND_MEGA_RADIUS_MULT,
  BOND_MEGA_STAT_MULT,
  hasBondUltimate,
  knightBondChargeDamageMult,
  mageBondArcaneWardHits,
  mageBondSplashRadiusDesign,
  priestBondHealCoeff,
  warriorBondBlockChance,
  warriorBondBlocksRanged,
  warriorBondCounterOnBlock,
  warriorBondBlockDamageRetain,
} from '../battleBonds';
import { LAYOUT_SCALE } from '../constants';
import { RANGED_ATTACK_RANGE_THRESHOLD } from '../battleBonds';
import type { TdClassKind } from './tdBattleConfig';
import { TD_CLASS_LEVEL_TIERS, TD_LEVEL_FLAT_STAT_BONUS_PER_LEVEL } from './tdBattleConfig';

export type TdBondCombatFlags = {
  warriorBlockChance: number;
  warriorBlockRetain: number;
  warriorBlocksRanged: boolean;
  warriorCounterOnBlock: boolean;
  mageSplashRadiusPx: number;
  mageArcaneWardHits: number;
  archerFocusCap: number;
  archerRangeBonusPx: number;
  archerDoubleShotChance: number;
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
  return {
    warriorBlockChance: kind === 'warrior' ? warriorBondBlockChance(lv) : 0,
    warriorBlockRetain: kind === 'warrior' ? warriorBondBlockDamageRetain(lv) : 0.65,
    warriorBlocksRanged: kind === 'warrior' ? warriorBondBlocksRanged(lv) : false,
    warriorCounterOnBlock: kind === 'warrior' ? warriorBondCounterOnBlock(lv) : false,
    mageSplashRadiusPx:
      kind === 'mage' && lv >= 3 ? Math.round(mageBondSplashRadiusDesign(lv) * LAYOUT_SCALE) : 0,
    mageArcaneWardHits: kind === 'mage' ? mageBondArcaneWardHits(lv) : 0,
    archerFocusCap: kind === 'archer' ? archerBondFocusCap(lv) : 0,
    archerRangeBonusPx:
      kind === 'archer' ? Math.round(archerBondRangeBonusDesign(lv) * LAYOUT_SCALE) : 0,
    archerDoubleShotChance: kind === 'archer' ? archerBondDoubleShotChance(lv) : 0,
    knightChargeDamageMult: kind === 'knight' ? knightBondChargeDamageMult(lv) : 2,
    priestHealCoeff: kind === 'priest' ? priestBondHealCoeff(lv) : 0.75,
    isMega,
    hasUltimate: hasBondUltimate(lv),
  };
}

/**
 * 按职业等级计算属性：仅「每级 +10% 表基础」加算；`forceMega` 时该兵再乘极巨化倍率。
 * 羁绊档位只影响 flags（格挡、溅射等），不再叠乘攻血。
 */
export function computeAllyCombatStats(
  kind: TdClassKind,
  classLevels: Record<TdClassKind, number>,
  baseMaxHp: number,
  baseAtk: number,
  baseHitRadiusDesign: number,
  forceMega = false,
): TdAllyCombatStats {
  const lv = classLevels[kind];
  const mult = levelFlatStatMultiplier(lv);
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

export function crossedNewTier(oldLv: number, newLv: number): number | null {
  for (const t of TD_CLASS_LEVEL_TIERS) {
    if (oldLv < t && newLv >= t) return t;
  }
  return null;
}

export function isRangedUnit(rangeDesign: number): boolean {
  return rangeDesign >= RANGED_ATTACK_RANGE_THRESHOLD;
}
