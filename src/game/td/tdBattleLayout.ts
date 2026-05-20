import { GAME_HEIGHT, GAME_WIDTH, LAYOUT_SCALE } from '../constants';
import {
  TD_HERO_PATROL_DIST_FROM_WALL_DESIGN,
  TD_HERO_RECALL_DIST_FROM_WALL_DESIGN,
} from './tdBattleConfig';
import { allyDeployRangeDesign } from '../unitDefs';
import type { AllyClass } from '../types';

/** 战场纵向加高（逻辑像素） */
export const TD_PLAYFIELD_EXTRA_HEIGHT = Math.round(150 * LAYOUT_SCALE);

export const TD_PLAYFIELD_TOP = Math.round(260 * LAYOUT_SCALE) - TD_PLAYFIELD_EXTRA_HEIGHT;
export const TD_ENEMY_SPAWN_LINE_Y = Math.round(320 * LAYOUT_SCALE) - TD_PLAYFIELD_EXTRA_HEIGHT;

/** 右侧英雄状态栏宽度（头像 + 血条 + 复活读条） */
export const TD_HERO_RAIL_W = Math.round(96 * LAYOUT_SCALE);
export const TD_HERO_RAIL_PAD = Math.round(8 * LAYOUT_SCALE);

/** 可行走战场：左侧贴边，右侧为英雄栏预留 */
export const TD_PLAYFIELD_LEFT = 0;
export const TD_PLAYFIELD_RIGHT = GAME_WIDTH - TD_HERO_RAIL_W;

export const TD_HERO_RAIL_LEFT = TD_PLAYFIELD_RIGHT;
export const TD_HERO_RAIL_CENTER_X = TD_HERO_RAIL_LEFT + TD_HERO_RAIL_W / 2;

/** 战场内左侧等级条（叠在战场内，不占用行走宽度） */
export const TD_BOND_STRIP_W = Math.round(112 * LAYOUT_SCALE);
export const TD_BOND_STRIP_PAD = Math.round(8 * LAYOUT_SCALE);

/** 自屏幕底向上：蓝条 → 卡牌板 → 城墙线 */
export const TD_MANA_BAR_BOTTOM_PAD = Math.round(24 * LAYOUT_SCALE);
export const TD_MANA_BAR_H = Math.round(32 * LAYOUT_SCALE);
export const TD_MANA_BAR_TOP = GAME_HEIGHT - TD_MANA_BAR_BOTTOM_PAD - TD_MANA_BAR_H;

export const TD_CARD_GAP_ABOVE_MANA = Math.round(16 * LAYOUT_SCALE);
export const TD_CARD_PANEL_H = Math.round(200 * LAYOUT_SCALE);
export const TD_CARD_PANEL_TOP = TD_MANA_BAR_TOP - TD_CARD_GAP_ABOVE_MANA - TD_CARD_PANEL_H;

export const TD_WALL_GAP_ABOVE_CARDS = Math.round(20 * LAYOUT_SCALE);
export const TD_WALL_LINE_Y = TD_CARD_PANEL_TOP - TD_WALL_GAP_ABOVE_CARDS;

/** 我方出兵在城墙稍上方（非拖拽部署时的后备线） */
export const TD_ALLY_SPAWN_LINE_Y = TD_WALL_LINE_Y - Math.round(60 * LAYOUT_SCALE);

/** 塔防默认部署深度（设计像素，自城墙向上） */
export const TD_DEFAULT_DEPLOY_RANGE_DESIGN = 300;

/** 英雄代币中心 Y：距城墙向上 `distDesign` 设计像素（含碰半径，与部署深度一致） */
export function tdHeroLineY(innerR: number, distDesign: number): number {
  return TD_WALL_LINE_Y - Math.round(distDesign * LAYOUT_SCALE) - innerR;
}

export function tdHeroPatrolY(innerR: number): number {
  return tdHeroLineY(innerR, TD_HERO_PATROL_DIST_FROM_WALL_DESIGN);
}

/** 越界回收线（更靠敌一侧）；`unitY` 小于此值表示已超过 600 设计像素 */
export function tdHeroRecallY(innerR: number): number {
  return tdHeroLineY(innerR, TD_HERO_RECALL_DIST_FROM_WALL_DESIGN);
}

/** 英雄入场 / 复活：在距城墙 150 设计像素的巡逻线上，横向按槽位均分 */
export function tdHeroSpawnXY(deploySlotIndex: number, innerR: number): { x: number; y: number } {
  const slotCount = 3;
  const y = tdHeroPatrolY(innerR);
  const minX = TD_PLAYFIELD_LEFT + innerR;
  const maxX = TD_PLAYFIELD_RIGHT - innerR;
  const step = (maxX - minX) / (slotCount + 1);
  const x = minX + step * (deploySlotIndex + 1);
  return { x: clampTdX(x), y };
}

export const TD_HUD_TOP = Math.round(48 * LAYOUT_SCALE);
export const TD_HUD_SIDE_PAD = Math.round(24 * LAYOUT_SCALE);

export function clampTdX(x: number): number {
  return Math.max(TD_PLAYFIELD_LEFT, Math.min(TD_PLAYFIELD_RIGHT, x));
}

export function clampTdUnitY(y: number, innerR: number): number {
  const minY = TD_PLAYFIELD_TOP + innerR;
  const maxY = TD_WALL_LINE_Y - innerR;
  return Math.max(minY, Math.min(maxY, y));
}

/** 战场代币圆心（`root` 锚点为底，`cy = -innerR` 与 `unitCircleTokens` 一致） */
export function tdUnitTokenCenterXY(
  anchorX: number,
  anchorY: number,
  hitRadiusPx: number,
): { x: number; y: number } {
  return { x: anchorX, y: anchorY - hitRadiusPx };
}

/** 敌方出生：战场宽度内均匀随机 X */
export function tdRandomEnemySpawnX(rnd: () => number = Math.random): number {
  const span = TD_PLAYFIELD_RIGHT - TD_PLAYFIELD_LEFT;
  return clampTdX(TD_PLAYFIELD_LEFT + rnd() * span);
}

/** 我方拖拽落点是否在可部署区（城墙线以上、卡牌板以下） */
export function tdIsAllyDeployPoint(x: number, y: number, unitInnerR: number): boolean {
  if (x < TD_PLAYFIELD_LEFT + unitInnerR || x > TD_PLAYFIELD_RIGHT - unitInnerR) return false;
  if (y < TD_PLAYFIELD_TOP + unitInnerR) return false;
  if (y > TD_WALL_LINE_Y - unitInnerR) return false;
  return true;
}

/** 自城墙向上的部署带顶边 Y（`deployDepthDesign` 为配表设计像素） */
export function tdDeployZoneTopY(deployDepthDesign: number): number {
  return Math.max(
    TD_PLAYFIELD_TOP,
    TD_WALL_LINE_Y - Math.round(deployDepthDesign * LAYOUT_SCALE),
  );
}

/** 塔防内牧师部署深度（设计像素，自城墙向上） */
export const TD_PRIEST_DEPLOY_RANGE_DESIGN = 500;

export function tdAllyDeployRangeDesign(kind: AllyClass): number {
  if (kind === 'priest') return TD_PRIEST_DEPLOY_RANGE_DESIGN;
  return allyDeployRangeDesign(kind);
}

/** 三名召唤物品字形偏移（相对部署锚点）：0=前锋(朝敌/上)，1/2=后卫左右 */
export function tdSummonTriangleOffsets(innerR: number): readonly { dx: number; dy: number }[] {
  const side = Math.max(Math.round(32 * LAYOUT_SCALE), innerR * 1.05);
  const back = Math.max(Math.round(24 * LAYOUT_SCALE), innerR * 0.72);
  const front = Math.max(Math.round(18 * LAYOUT_SCALE), innerR * 0.55);
  return [
    { dx: 0, dy: -front },
    { dx: -side, dy: back },
    { dx: side, dy: back },
  ];
}

/** 固定品字形：预览与实召共用 */
export function tdSummonTrianglePositions(
  deployX: number,
  deployY: number,
  kind: AllyClass,
  innerR: number,
): { x: number; y: number }[] {
  const deployDepth = tdAllyDeployRangeDesign(kind);
  return tdSummonTriangleOffsets(innerR).map(({ dx, dy }) => ({
    x: clampTdX(deployX + dx),
    y: clampTdDeployY(deployY + dy, deployDepth, innerR),
  }));
}

/** 战吼拖拽时是否显示黄色地面预警圆 */
export function classHasWarCryDragRadiusPreview(kind: AllyClass): boolean {
  return kind === 'warrior' || kind === 'priest' || kind === 'archer' || kind === 'knight';
}

export type TdDeployBounds = {
  minX: number;
  maxX: number;
  /** 距城墙最远可部署线（屏幕上侧，Y 较小） */
  minY: number;
  /** 靠城墙最近可部署线（Y 较大） */
  maxY: number;
  zoneTop: number;
  deployDepthDesign: number;
};

export function tdDeployBounds(deployDepthDesign: number, unitInnerR: number): TdDeployBounds {
  const zoneTop = tdDeployZoneTopY(deployDepthDesign);
  return {
    deployDepthDesign,
    zoneTop,
    minX: TD_PLAYFIELD_LEFT + unitInnerR,
    maxX: TD_PLAYFIELD_RIGHT - unitInnerR,
    minY: zoneTop + unitInnerR,
    maxY: TD_WALL_LINE_Y - unitInnerR,
  };
}

/** 指针是否在白色部署域内 */
export function tdIsInDeployWhiteZone(
  mouseX: number,
  mouseY: number,
  deployDepthDesign: number,
  unitInnerR: number,
): boolean {
  const b = tdDeployBounds(deployDepthDesign, unitInnerR);
  return mouseX >= b.minX && mouseX <= b.maxX && mouseY >= b.minY && mouseY <= b.maxY;
}

/**
 * 解析部署锚点：X 取鼠标（左右钳制）；Y 钳制在部署带内。
 * 超出白域上方时 Y 取最远可部署线 minY。
 */
export function tdResolveDeployPoint(
  mouseX: number,
  mouseY: number,
  deployDepthDesign: number,
  unitInnerR: number,
): { x: number; y: number; inWhiteZone: boolean } {
  const b = tdDeployBounds(deployDepthDesign, unitInnerR);
  const x = Math.max(b.minX, Math.min(b.maxX, mouseX));
  let y: number;
  if (mouseY < b.minY) {
    y = b.minY;
  } else if (mouseY > b.maxY) {
    y = b.maxY;
  } else {
    y = mouseY;
  }
  return {
    x,
    y,
    inWhiteZone: tdIsInDeployWhiteZone(mouseX, mouseY, deployDepthDesign, unitInnerR),
  };
}

export function clampTdDeployY(y: number, deployDepthDesign: number, unitInnerR: number): number {
  const b = tdDeployBounds(deployDepthDesign, unitInnerR);
  return Math.max(b.minY, Math.min(b.maxY, y));
}

/** @deprecated 使用 {@link tdDeployZoneTopY} + {@link tdAllyDeployRangeDesign} */
export function tdRemoteDeployZoneTopY(): number {
  return tdDeployZoneTopY(TD_DEFAULT_DEPLOY_RANGE_DESIGN);
}

/** @deprecated 使用 {@link tdResolveDeployPoint} */
export function tdResolveRemoteDeployPoint(
  mouseX: number,
  mouseY: number,
  unitInnerR: number,
): { x: number; y: number; inWhiteZone: boolean } {
  return tdResolveDeployPoint(mouseX, mouseY, TD_DEFAULT_DEPLOY_RANGE_DESIGN, unitInnerR);
}

/** @deprecated 使用 {@link clampTdDeployY} */
export function clampTdRemoteDeployY(y: number, unitInnerR: number): number {
  return clampTdDeployY(y, TD_DEFAULT_DEPLOY_RANGE_DESIGN, unitInnerR);
}

/** @deprecated 所有职业均有部署带；保留以兼容旧调用 */
export function classHasRemoteDeployDrag(_kind: AllyClass): boolean {
  return true;
}

/** @deprecated 使用 {@link tdDeployZoneTopY} */
export function tdPriestDeployZoneTopY(): number {
  return tdDeployZoneTopY(TD_DEFAULT_DEPLOY_RANGE_DESIGN);
}

export const TD_STAGE_HEIGHT = GAME_HEIGHT;
