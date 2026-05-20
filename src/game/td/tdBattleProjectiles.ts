import { Container, Graphics } from 'pixi.js';
import { LAYOUT_SCALE } from '../constants';
import { buildProjectileGraphic, type ProjectileVisualStyle } from '../battleVisuals';
import type { AllyClass } from '../types';
import type { EnemyPaintKind } from '../battleVisuals';
import { tdIsRangedRangeDesign } from './tdBattleConfig';

export type TdProjectile = {
  gfx: Graphics;
  x: number;
  y: number;
  speed: number;
  targetId: number;
  attackerId: number;
  life: number;
  onHit: () => void;
  style: ProjectileVisualStyle;
};

const PROJECTILE_HIT_BASE = Math.round(28 * LAYOUT_SCALE);
const PROJECTILE_SPEED = Math.round(800 * LAYOUT_SCALE);

export function tdUnitUsesProjectileAttack(u: {
  side: 'ally' | 'enemy';
  allyKind?: AllyClass;
  rangeDesign: number;
  bearForm?: boolean;
}): boolean {
  if (u.side === 'ally' && u.allyKind === 'shaman') return false;
  if (u.side === 'ally' && u.allyKind === 'druid' && u.bearForm) return false;
  return tdIsRangedRangeDesign(u.rangeDesign);
}

export function tdProjectileStyleFor(u: {
  side: 'ally' | 'enemy';
  allyKind?: AllyClass;
  rangeDesign: number;
  bearForm?: boolean;
  enemyPaint?: EnemyPaintKind;
  bossId?: string;
}): ProjectileVisualStyle {
  if (u.side === 'ally') {
    switch (u.allyKind) {
      case 'mage':
        return 'ally_mage';
      case 'archer':
        return 'ally_archer';
      case 'priest':
        return 'ally_priest';
      case 'warlock':
        return 'ally_warlock';
      case 'druid':
        return u.bearForm ? 'ally_generic' : 'ally_druid';
      case 'shaman':
        return 'ally_shaman_lightning';
      default:
        return 'ally_generic';
    }
  }
  if (u.bossId === 'farseer' || u.bossId === 'white') return 'enemy_boss_magic';
  if (tdIsRangedRangeDesign(u.rangeDesign)) {
    if (
      u.enemyPaint === 'headhunter' ||
      u.enemyPaint === 'darkspear' ||
      u.enemyPaint === 'shaman'
    ) {
      return 'enemy_headhunter';
    }
    return 'enemy_boss_magic';
  }
  return 'enemy_generic';
}

/** 拖拽预览用：小一号虚影，减轻 pointermove 负担 */
export function tdDragPreviewTokenDiameter(innerR: number): number {
  return Math.max(Math.round(52 * LAYOUT_SCALE), Math.round(innerR * 1.42));
}

function homesToTargetCenter(style: ProjectileVisualStyle): boolean {
  switch (style) {
    case 'ally_mage':
    case 'ally_archer':
    case 'ally_priest':
    case 'ally_arcane_missile':
    case 'ally_warlock':
    case 'ally_warlock_soul_fire':
    case 'ally_druid':
    case 'ally_shaman_lightning':
    case 'ally_generic':
    case 'enemy_shadow_bolt':
    case 'enemy_headhunter':
    case 'enemy_boss_magic':
      return true;
    default:
      return false;
  }
}

export function tdProjectileMuzzleXY(
  casterX: number,
  casterY: number,
  casterHitR: number,
  targetX: number,
  targetY: number,
): { x: number; y: number } {
  const dx = targetX - casterX;
  const dy = targetY - casterY;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;
  const edge = Math.max(Math.round(14 * LAYOUT_SCALE), casterHitR * 0.68);
  return { x: casterX + nx * edge, y: casterY + ny * edge };
}

export function spawnTdProjectile(
  fxLayer: Container,
  sx: number,
  sy: number,
  targetId: number,
  attackerId: number,
  onHit: () => void,
  style: ProjectileVisualStyle,
  list: TdProjectile[],
): void {
  const gfx = buildProjectileGraphic(style);
  gfx.position.set(sx, sy);
  fxLayer.addChild(gfx);
  list.push({
    gfx,
    x: sx,
    y: sy,
    speed: PROJECTILE_SPEED,
    targetId,
    attackerId,
    life: 0,
    onHit,
    style,
  });
}

export type TdProjectileTarget = {
  x: number;
  y: number;
  dead: boolean;
  hitRadiusPx: number;
};

export function tickTdProjectiles(
  list: TdProjectile[],
  dt: number,
  getTarget: (id: number) => TdProjectileTarget | undefined,
  getAttackerHitR: (id: number) => number,
): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i]!;
    p.life += dt;
    if (p.life > 4) {
      p.gfx.destroy();
      list.splice(i, 1);
      continue;
    }
    const tgt = getTarget(p.targetId);
    if (!tgt || tgt.dead) {
      p.gfx.destroy();
      list.splice(i, 1);
      continue;
    }
    const dx = tgt.x - p.x;
    const dy = tgt.y - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const rSrc = getAttackerHitR(p.attackerId) || PROJECTILE_HIT_BASE;
    const centerHoming = homesToTargetCenter(p.style);
    const hitDist = centerHoming
      ? Math.max(Math.round(12 * LAYOUT_SCALE), rSrc * 0.42)
      : tgt.hitRadiusPx + rSrc;
    if (dist <= hitDist) {
      p.onHit();
      p.gfx.destroy();
      list.splice(i, 1);
      continue;
    }
    const step = Math.min(p.speed * dt, dist);
    p.x += (dx / dist) * step;
    p.y += (dy / dist) * step;
    p.gfx.position.set(p.x, p.y);
    p.gfx.rotation = Math.atan2(dy, dx);
  }
}
