import { LAYOUT_SCALE } from '../constants';
import {
  KNIGHT_BOND_CHARGE_STUN_SEC,
  KNIGHT_BOND_DEATH_DENY_HEAL_RATIO,
  KNIGHT_BOND_DEATH_DENY_INVINC_SEC,
  KNIGHT_CHARGE_COOLDOWN_SEC,
  KNIGHT_CHARGE_MIN_DIST_DESIGN,
  knightBondChargeDamageMult,
} from '../battleBonds';
import type { TdBondCombatFlags } from './tdClassLevelBonds';

/** 战吼·神圣风暴 */
export const TD_KNIGHT_HOLY_STORM_RADIUS_DESIGN = 50;
export const TD_KNIGHT_HOLY_STORM_DURATION_SEC = 5;
export const TD_KNIGHT_HOLY_STORM_DMG_ATK_RATIO = 0.5;
/** 10 阶：神圣风暴单次伤害 */
export const TD_KNIGHT_HOLY_STORM_DMG_ATK_RATIO_T10 = 0.8;
export const TD_KNIGHT_HOLY_STORM_TICK_SEC = 1;

export const KNIGHT_CHARGE_SPEED_MULT = 2.65;
export const KNIGHT_CHARGE_HIT_DIST_PX = Math.round(48 * LAYOUT_SCALE);
export const KNIGHT_CHARGE_MIN_DIST_PX = Math.round(KNIGHT_CHARGE_MIN_DIST_DESIGN * LAYOUT_SCALE);
export const KNIGHT_CHARGE_COOLDOWN = KNIGHT_CHARGE_COOLDOWN_SEC;
export const KNIGHT_CHARGE_STUN_SEC = KNIGHT_BOND_CHARGE_STUN_SEC;

export function tdKnightHolyStormRadiusPx(): number {
  return Math.round(TD_KNIGHT_HOLY_STORM_RADIUS_DESIGN * LAYOUT_SCALE);
}

export function tdKnightHolyStormDmgRatio(advanceLv: number): number {
  return advanceLv >= 10
    ? TD_KNIGHT_HOLY_STORM_DMG_ATK_RATIO_T10
    : TD_KNIGHT_HOLY_STORM_DMG_ATK_RATIO;
}

export function knightAdvanceCombatFlags(advanceLv: number, isMega: boolean): Pick<
  TdBondCombatFlags,
  'knightChargeDamageMult' | 'isMega'
> {
  return {
    knightChargeDamageMult: knightBondChargeDamageMult(advanceLv),
    isMega,
  };
}

export function knightHasCharge(advanceLv: number): boolean {
  return advanceLv >= 3;
}

export function knightHasChargeStun(advanceLv: number): boolean {
  return advanceLv >= 6;
}

export function knightHasDeathDeny(advanceLv: number): boolean {
  return advanceLv >= 15;
}

export function knightDeathDenyCharges(advanceLv: number): number {
  return knightHasDeathDeny(advanceLv) ? 1 : 0;
}

export function knightDeathDenyInvulnSec(): number {
  return KNIGHT_BOND_DEATH_DENY_INVINC_SEC;
}

export function knightDeathDenyHealRatio(): number {
  return KNIGHT_BOND_DEATH_DENY_HEAL_RATIO;
}

/** 21 阶：本次召唤仅最前 1 名骑士极巨化 */
export function knightShouldMegaLeadOnSummon(advanceLv: number): boolean {
  return advanceLv >= 21;
}
