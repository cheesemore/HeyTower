import { LAYOUT_SCALE } from '../constants';
import { TD_PLAYFIELD_TOP, TD_WALL_LINE_Y } from './tdBattleLayout';

/** 距城墙向上的观察虚线（设计像素） */
export const TD_DEPLOY_DEPTH_LINE_DESIGN = 400;

/** 虚线以下满加成：受到伤害 ×0.5，造成伤害 ×2 */
export const TD_DEPLOY_DEPTH_TAKEN_RETAIN = 0.5;
export const TD_DEPLOY_DEPTH_OUTGOING_MULT = 2;

export function tdDeployDepthLineY(): number {
  return TD_WALL_LINE_Y - Math.round(TD_DEPLOY_DEPTH_LINE_DESIGN * LAYOUT_SCALE);
}

/** 仅看单位中心 Y：1 = 满加成（虚线以下靠墙），0 = 无上边界加成 */
export function tdDeployDepthBonusStrength(unitCenterY: number): number {
  const lineY = tdDeployDepthLineY();
  const topY = TD_PLAYFIELD_TOP;
  if (unitCenterY >= lineY) return 1;
  if (unitCenterY <= topY) return 0;
  return (unitCenterY - topY) / (lineY - topY);
}

export function tdDeployDepthOutgoingMult(strength: number): number {
  const s = Math.max(0, Math.min(1, strength));
  return 1 + (TD_DEPLOY_DEPTH_OUTGOING_MULT - 1) * s;
}

export function tdDeployDepthIncomingMult(strength: number): number {
  const s = Math.max(0, Math.min(1, strength));
  return 1 - (1 - TD_DEPLOY_DEPTH_TAKEN_RETAIN) * s;
}
