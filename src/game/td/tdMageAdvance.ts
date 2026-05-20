import { LAYOUT_SCALE } from '../constants';
import type { TdBondCombatFlags } from './tdClassLevelBonds';

/** 战吼流星基础（1–14 阶） */
export const TD_MAGE_WAR_CRY_DMG_MULT_BASE = 5;
export const TD_MAGE_WAR_CRY_RADIUS_DESIGN = 75;

/** 15 阶流星 */
export const TD_MAGE_WAR_CRY_DMG_MULT_T15 = 8;
export const TD_MAGE_WAR_CRY_RADIUS_T15_DESIGN = 150;

/** 3 阶普攻溅射（与基础合并：仅 ≥3 阶生效） */
export const TD_MAGE_SPLASH_RADIUS_DESIGN = 75;
export const TD_MAGE_SPLASH_DMG_RATIO = 0.5;

/** 6 阶受击闪现 */
export const TD_MAGE_BLINK_CD_SEC = 3;
export const TD_MAGE_BLINK_MAX_DESIGN = 100;

export function tdMageWarCryRadiusDesign(advanceLv: number): number {
  return advanceLv >= 15 ? TD_MAGE_WAR_CRY_RADIUS_T15_DESIGN : TD_MAGE_WAR_CRY_RADIUS_DESIGN;
}

export function tdMageWarCryRadiusPx(advanceLv: number): number {
  return Math.round(tdMageWarCryRadiusDesign(advanceLv) * LAYOUT_SCALE);
}

export function tdMageWarCryDmgMult(advanceLv: number): number {
  return advanceLv >= 15 ? TD_MAGE_WAR_CRY_DMG_MULT_T15 : TD_MAGE_WAR_CRY_DMG_MULT_BASE;
}

export function mageAdvanceCombatFlags(advanceLv: number, isMega: boolean): Pick<
  TdBondCombatFlags,
  | 'mageSplashRadiusPx'
  | 'mageArcaneWardHits'
  | 'mageBlinkOnHit'
  | 'isMega'
> {
  return {
    mageSplashRadiusPx:
      advanceLv >= 3 ? Math.round(TD_MAGE_SPLASH_RADIUS_DESIGN * LAYOUT_SCALE) : 0,
    mageArcaneWardHits: 0,
    mageBlinkOnHit: advanceLv >= 6,
    isMega,
  };
}

export function mageShouldMegaOnSummon(advanceLv: number): boolean {
  return advanceLv >= 21;
}
