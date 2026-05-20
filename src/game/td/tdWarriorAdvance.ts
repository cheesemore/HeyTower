import { LAYOUT_SCALE } from '../constants';
import type { TdBondCombatFlags } from './tdClassLevelBonds';

/** 战吼雷霆一击：向前方 135° 扇形 */
export const TD_WARRIOR_THUNDER_FAN_DEG = 135;

/** 战士基础雷霆一击（1–2 阶） */
export const TD_WARRIOR_THUNDER_RADIUS_BASE_DESIGN = 100;
export const TD_WARRIOR_THUNDER_DMG_MULT_BASE = 3;

/** 15 阶雷霆一击 */
export const TD_WARRIOR_THUNDER_RADIUS_T15_DESIGN = 150;
export const TD_WARRIOR_THUNDER_DMG_MULT_T15 = 4.8;

/** 3 阶格挡 */
export const TD_WARRIOR_BLOCK_CHANCE = 0.4;
export const TD_WARRIOR_BLOCK_RETAIN = 0.5;

/** 6 阶雷霆减速 */
export const TD_WARRIOR_THUNDER_SLOW_SEC = 5;
export const TD_WARRIOR_THUNDER_SLOW_MULT = 0.5;

export function tdWarriorThunderRadiusDesign(advanceLv: number): number {
  return advanceLv >= 15 ? TD_WARRIOR_THUNDER_RADIUS_T15_DESIGN : TD_WARRIOR_THUNDER_RADIUS_BASE_DESIGN;
}

export function tdWarriorThunderRadiusPx(advanceLv: number): number {
  return Math.round(tdWarriorThunderRadiusDesign(advanceLv) * LAYOUT_SCALE);
}

export function tdWarriorThunderDmgMult(advanceLv: number): number {
  return advanceLv >= 15 ? TD_WARRIOR_THUNDER_DMG_MULT_T15 : TD_WARRIOR_THUNDER_DMG_MULT_BASE;
}

/** 扇形朝向：向敌一侧（屏幕向上，-Y） */
export function enemyInWarriorThunderFan(
  warriorX: number,
  warriorY: number,
  enemyX: number,
  enemyY: number,
  radiusPx: number,
  enemyHitR: number,
): boolean {
  const dx = enemyX - warriorX;
  const dy = enemyY - warriorY;
  const dist = Math.hypot(dx, dy);
  if (dist > radiusPx + enemyHitR) return false;
  const angle = Math.atan2(dy, dx);
  const forward = -Math.PI / 2;
  let diff = angle - forward;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const halfRad = (TD_WARRIOR_THUNDER_FAN_DEG * Math.PI) / 180 / 2;
  return Math.abs(diff) <= halfRad;
}

/** 战士进阶战斗 flags（替代旧羁绊层数公式） */
export function warriorAdvanceCombatFlags(advanceLv: number, isMega: boolean): Pick<
  TdBondCombatFlags,
  | 'warriorBlockChance'
  | 'warriorBlockRetain'
  | 'warriorBlocksRanged'
  | 'warriorCounterOnBlock'
  | 'isMega'
> {
  return {
    warriorBlockChance: advanceLv >= 3 ? TD_WARRIOR_BLOCK_CHANCE : 0,
    warriorBlockRetain: advanceLv >= 3 ? TD_WARRIOR_BLOCK_RETAIN : 0.65,
    warriorBlocksRanged: advanceLv >= 10,
    warriorCounterOnBlock: false,
    isMega,
  };
}

export function warriorShouldMegaOnSummon(advanceLv: number): boolean {
  return advanceLv >= 21;
}
