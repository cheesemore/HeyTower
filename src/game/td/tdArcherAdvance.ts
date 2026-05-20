import { LAYOUT_SCALE } from '../constants';
import type { TdBondCombatFlags } from './tdClassLevelBonds';

/** 战吼穿透箭基础伤害（1–5 阶） */
export const TD_ARCHER_PIERCE_DMG_MULT_BASE = 3;

/** 6 阶穿透箭 */
export const TD_ARCHER_PIERCE_DMG_MULT_T6 = 4.5;

/** 10 阶射程加成（设计像素） */
export const TD_ARCHER_RANGE_BONUS_T10_DESIGN = 100;

/** 3 阶专注 */
export const TD_ARCHER_FOCUS_CAP = 30;
/** 每层专注 +3% 普攻伤害 */
export const TD_ARCHER_FOCUS_DMG_PER_STACK = 0.03;

/** 15 阶：穿透箭对远程额外暴击率 */
export const TD_ARCHER_PIERCE_RANGED_CRIT_CHANCE = 0.5;

/** 15 阶：每 N 次普攻再施放穿透箭 */
export const TD_ARCHER_PIERCE_EVERY_N_ATTACKS = 20;

/** 10 阶风筝：距目标小于该比例武器射程时后退 */
export const TD_ARCHER_KITE_MIN_RANGE_RATIO = 0.72;

export function tdArcherPierceDmgMult(advanceLv: number): number {
  return advanceLv >= 6 ? TD_ARCHER_PIERCE_DMG_MULT_T6 : TD_ARCHER_PIERCE_DMG_MULT_BASE;
}

export function archerAdvanceCombatFlags(advanceLv: number, isMega: boolean): Pick<
  TdBondCombatFlags,
  | 'archerFocusCap'
  | 'archerRangeBonusPx'
  | 'archerAutoKite'
  | 'archerPierceRangedCritChance'
  | 'archerPierceEveryNAttacks'
  | 'isMega'
> {
  return {
    archerFocusCap: advanceLv >= 3 ? TD_ARCHER_FOCUS_CAP : 0,
    archerRangeBonusPx:
      advanceLv >= 10 ? Math.round(TD_ARCHER_RANGE_BONUS_T10_DESIGN * LAYOUT_SCALE) : 0,
    archerAutoKite: advanceLv >= 10,
    archerPierceRangedCritChance: advanceLv >= 15 ? TD_ARCHER_PIERCE_RANGED_CRIT_CHANCE : 0,
    archerPierceEveryNAttacks: advanceLv >= 15 ? TD_ARCHER_PIERCE_EVERY_N_ATTACKS : 0,
    isMega,
  };
}

export function archerShouldMegaOnSummon(advanceLv: number): boolean {
  return advanceLv >= 21;
}
