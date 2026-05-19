import { LAYOUT_SCALE } from '../constants';
import { warlockBondFearDurationSec } from '../battleBonds';
import type { TdClassKind } from './tdBattleConfig';

/** 战士战吼：雷霆一击半径（设计像素） */
export const TD_WARRIOR_THUNDER_RADIUS_DESIGN = 200;

export const TD_WARRIOR_THUNDER_DMG_MULT = 1.5;
export const TD_ARCHER_PIERCE_DMG_MULT = 1.5;
export const TD_DRUID_ROAR_ATK_MULT = 1.24;
export const TD_DRUID_ROAR_DURATION_SEC = 10;

/** 法师战吼流星雨：每名敌人伤害 = 存活法师攻击力之和 × 系数 */
export function tdMageMeteorAtkCoeff(mageClassLevel: number): number {
  return mageClassLevel >= 15 ? 0.2 : 0.1;
}

/** 术士战吼恐惧术目标数（相对旧十羁绊入场 1 目标 +1） */
export const TD_WARLOCK_FEAR_WAR_CRY_TARGETS = 2;

export function tdWarlockFearDurationSec(warlockClassLevel: number): number {
  return warlockBondFearDurationSec(warlockClassLevel);
}

/** 萨满战吼嗜血：基础 +25% 攻速 6 秒；职业 6 级起加强（旧六羁绊 50% / 8 秒） */
export function tdShamanWarCryBloodlust(shamanClassLevel: number): {
  atkSpeedMult: number;
  durationSec: number;
} {
  if (shamanClassLevel >= 6) {
    return { atkSpeedMult: 1.5, durationSec: 8 };
  }
  return { atkSpeedMult: 1.25, durationSec: 6 };
}

export function tdWarriorThunderRadiusPx(): number {
  return Math.round(TD_WARRIOR_THUNDER_RADIUS_DESIGN * LAYOUT_SCALE);
}

export const TD_WAR_CRY_CLASSES: TdClassKind[] = [
  'mage',
  'archer',
  'warrior',
  'warlock',
  'shaman',
  'druid',
];

export function classHasWarCry(kind: TdClassKind): boolean {
  return TD_WAR_CRY_CLASSES.includes(kind);
}
