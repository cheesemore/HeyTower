import { GAME_HEIGHT, GAME_WIDTH, LAYOUT_SCALE } from '../constants';

/** 战场纵向加高（逻辑像素） */
export const TD_PLAYFIELD_EXTRA_HEIGHT = Math.round(150 * LAYOUT_SCALE);

export const TD_PLAYFIELD_TOP = Math.round(260 * LAYOUT_SCALE) - TD_PLAYFIELD_EXTRA_HEIGHT;
export const TD_ENEMY_SPAWN_LINE_Y = Math.round(320 * LAYOUT_SCALE) - TD_PLAYFIELD_EXTRA_HEIGHT;

/** 战场占满屏宽 */
export const TD_PLAYFIELD_LEFT = 0;
export const TD_PLAYFIELD_RIGHT = GAME_WIDTH;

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

/** 我方出兵在城墙稍上方 */
export const TD_ALLY_SPAWN_LINE_Y = TD_WALL_LINE_Y - Math.round(60 * LAYOUT_SCALE);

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

export const TD_STAGE_HEIGHT = GAME_HEIGHT;
