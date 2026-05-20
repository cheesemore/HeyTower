import { LAYOUT_SCALE } from '../constants';
import { warlockBondFearDurationSec } from '../battleBonds';
import type { TdClassKind } from './tdBattleConfig';

export {
  TD_WARRIOR_THUNDER_DMG_MULT_BASE as TD_WARRIOR_THUNDER_DMG_MULT,
  TD_WARRIOR_THUNDER_RADIUS_BASE_DESIGN as TD_WARRIOR_THUNDER_RADIUS_DESIGN,
  tdWarriorThunderDmgMult,
  tdWarriorThunderRadiusDesign,
  tdWarriorThunderRadiusPx,
} from './tdWarriorAdvance';
export {
  TD_ARCHER_PIERCE_DMG_MULT_BASE as TD_ARCHER_PIERCE_DMG_MULT,
  tdArcherPierceDmgMult,
} from './tdArcherAdvance';
export const TD_DRUID_ROAR_ATK_MULT = 1.24;
export const TD_DRUID_ROAR_DURATION_SEC = 10;

/** 法师战吼「召唤流星」：蓄力秒数 */
export const TD_MAGE_WAR_CRY_WINDUP_SEC = 2;

export {
  TD_MAGE_WAR_CRY_DMG_MULT_BASE as TD_MAGE_WAR_CRY_DMG_MULT,
  TD_MAGE_WAR_CRY_RADIUS_DESIGN,
  TD_MAGE_WAR_CRY_RADIUS_T15_DESIGN as TD_MAGE_WAR_CRY_RADIUS_DESIGN_T15,
  TD_MAGE_WAR_CRY_DMG_MULT_T15,
  tdMageWarCryDmgMult,
  tdMageWarCryRadiusDesign,
  tdMageWarCryRadiusPx,
} from './tdMageAdvance';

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

/** 牧师战吼「治疗祷言」施法半径（设计像素） */
export const TD_PRIEST_PRAYER_RADIUS_DESIGN = 200;
/** 引导 3 秒，每秒治疗 1 次 */
export const TD_PRIEST_PRAYER_CHANNEL_SEC = 3;
/** 单次治疗 = 牧师攻击力 × 50% */
export const TD_PRIEST_PRAYER_HEAL_COEF = 0.5;
/** 15 级职业档位：生命 ≤50% 的单位治疗量 ×3 */
export const TD_PRIEST_PRAYER_LOW_HP_RATIO = 0.5;
export const TD_PRIEST_PRAYER_LOW_HP_MULT_T15 = 3;

export function tdPriestPrayerRadiusPx(): number {
  return Math.round(TD_PRIEST_PRAYER_RADIUS_DESIGN * LAYOUT_SCALE);
}

export function tdPriestPrayerHealAmount(priestAtk: number, priestClassLevel: number, targetHp: number, targetMaxHp: number): number {
  let amt = Math.max(1, Math.round(priestAtk * TD_PRIEST_PRAYER_HEAL_COEF));
  if (priestClassLevel >= 15 && targetMaxHp > 0 && targetHp / targetMaxHp <= TD_PRIEST_PRAYER_LOW_HP_RATIO) {
    amt = Math.max(1, Math.round(amt * TD_PRIEST_PRAYER_LOW_HP_MULT_T15));
  }
  return amt;
}

/** 刺客战吼「伺机待发」：说明用 2 秒；三名刺客实际分别为 1.7 / 2 / 2.3 秒 */
export const TD_ASSASSIN_AMBUSH_DESC_SEC = 2;
export const TD_ASSASSIN_AMBUSH_DURATIONS = [1.7, 2, 2.3] as const;
export const TD_ASSASSIN_AMBUSH_BODY_ALPHA = 0.35;
/** 索敌半径（设计像素） */
export const TD_ASSASSIN_AMBUSH_REACH_DESIGN = 400;
export const TD_ASSASSIN_AMBUSH_DMG_MULT = 3.5;

export function tdAssassinAmbushReachPx(): number {
  return Math.round(TD_ASSASSIN_AMBUSH_REACH_DESIGN * LAYOUT_SCALE);
}

export function tdAssassinAmbushDurationSec(spawnIndex: number): number {
  const i = Math.max(0, Math.min(TD_ASSASSIN_AMBUSH_DURATIONS.length - 1, spawnIndex));
  return TD_ASSASSIN_AMBUSH_DURATIONS[i]!;
}

export {
  TD_KNIGHT_HOLY_STORM_DURATION_SEC,
  TD_KNIGHT_HOLY_STORM_RADIUS_DESIGN,
  tdKnightHolyStormRadiusPx,
} from './tdKnightAdvance';

export const TD_WAR_CRY_CLASSES: TdClassKind[] = [
  'mage',
  'archer',
  'warrior',
  'priest',
  'warlock',
  'shaman',
  'druid',
  'assassin',
  'knight',
];

export function classHasWarCry(kind: TdClassKind): boolean {
  return TD_WAR_CRY_CLASSES.includes(kind);
}
