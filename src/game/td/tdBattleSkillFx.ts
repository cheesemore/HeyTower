import { Container, Graphics, type Text } from 'pixi.js';
import { LAYOUT_SCALE } from '../constants';

/** 普攻出手时圆盘向目标「抖一下」（与 HeyBro BattleScreen 一致） */
export const TD_ATTACK_LUNGE_DUR_SEC = 0.12;

export type AttackLungeState = {
  atkLungeT?: number;
  atkLungeDx?: number;
  atkLungeDy?: number;
};

export function beginAttackLungeToward(
  u: AttackLungeState,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): void {
  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  u.atkLungeT = TD_ATTACK_LUNGE_DUR_SEC;
  u.atkLungeDx = dx / dist;
  u.atkLungeDy = dy / dist;
}

export function tickTokenAttackLunge(
  disk: Container,
  letter: Text,
  letterBaseY: number,
  u: AttackLungeState,
  dt: number,
): void {
  const lun = u.atkLungeT ?? 0;
  if (lun <= 0) {
    disk.position.set(0, 0);
    letter.position.set(0, letterBaseY);
    return;
  }
  u.atkLungeT = Math.max(0, lun - dt);
  const p = 1 - (u.atkLungeT ?? 0) / TD_ATTACK_LUNGE_DUR_SEC;
  const amp = Math.sin(Math.min(1, Math.max(0, p)) * Math.PI) * Math.round(13 * LAYOUT_SCALE);
  const ldx = u.atkLungeDx ?? 1;
  const ldy = u.atkLungeDy ?? 0;
  disk.position.set(ldx * amp, ldy * amp);
  letter.position.set(ldx * amp, letterBaseY + ldy * amp);
}

export type ScreenShakePulse = {
  t: number;
  durationSec: number;
  amplitudePx: number;
};

export function startScreenShake(amplitudePx: number, durationSec = 0.28): ScreenShakePulse {
  return { t: 0, durationSec, amplitudePx };
}

/** 对战场 `world` 容器施加衰减震屏（HUD 不随动） */
export function tickScreenShake(
  pulse: ScreenShakePulse | null,
  dt: number,
  world: Container,
): ScreenShakePulse | null {
  if (!pulse) {
    world.position.set(0, 0);
    return null;
  }
  pulse.t += dt;
  const p = Math.min(1, pulse.t / pulse.durationSec);
  if (p >= 1) {
    world.position.set(0, 0);
    return null;
  }
  const decay = (1 - p) * (1 - p);
  const amp = pulse.amplitudePx * decay;
  world.position.set((Math.random() - 0.5) * 2 * amp, (Math.random() - 0.5) * 2 * amp);
  return pulse;
}

export type ThunderClapFx = {
  root: Container;
  rings: Graphics;
  bolts: Graphics;
  flash: Graphics;
  t: number;
  max: number;
  radiusPx: number;
  /** 扇形半角（弧度）；未设则为全圆 */
  fanHalfRad?: number;
  forwardRad?: number;
};

/** 山丘之王式雷霆一击：扩散电环 + 地面冲击（可选前方扇形） */
export function spawnThunderClapFx(
  layer: Container,
  x: number,
  y: number,
  radiusPx: number,
  opts?: { fanDeg?: number; forwardRad?: number },
): ThunderClapFx {
  const root = new Container();
  root.position.set(x, y);
  const flash = new Graphics();
  const rings = new Graphics();
  const bolts = new Graphics();
  root.addChild(flash, rings, bolts);
  layer.addChild(root);

  const forward = opts?.forwardRad ?? -Math.PI / 2;
  const fanHalfRad =
    opts?.fanDeg != null ? ((opts.fanDeg * Math.PI) / 180) * 0.5 : undefined;

  const boltN = fanHalfRad != null ? 10 : 14;
  for (let i = 0; i < boltN; i++) {
    const t = fanHalfRad != null ? i / Math.max(1, boltN - 1) : i / boltN;
    const a =
      fanHalfRad != null
        ? forward - fanHalfRad + t * fanHalfRad * 2 + (Math.random() - 0.5) * 0.15
        : (i / boltN) * Math.PI * 2 + Math.random() * 0.2;
    const len = radiusPx * (0.55 + Math.random() * 0.45);
    bolts.moveTo(0, 0);
    bolts.lineTo(Math.cos(a) * len, Math.sin(a) * len);
  }
  bolts.stroke({
    width: Math.max(2, Math.round(2.5 * LAYOUT_SCALE)),
    color: 0xe0f2fe,
    alpha: 0.85,
  });

  return {
    root,
    rings,
    bolts,
    flash,
    t: 0,
    max: 0.55,
    radiusPx,
    fanHalfRad,
    forwardRad: forward,
  };
}

export function tickThunderClapFx(list: ThunderClapFx[], dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const fx = list[i]!;
    fx.t += dt;
    const k = Math.min(1, fx.t / fx.max);
    const r = fx.radiusPx;

    fx.flash.clear();
    if (k < 0.12) {
      const flashK = 1 - k / 0.12;
      fx.flash.circle(0, 0, r * 0.35 * (0.4 + flashK * 0.6));
      fx.flash.fill({ color: 0xffffff, alpha: 0.55 * flashK });
      fx.flash.circle(0, 0, r * 0.2);
      fx.flash.fill({ color: 0xfef08a, alpha: 0.4 * flashK });
    }

    fx.rings.clear();
    const ringCount = 3;
    const half = fx.fanHalfRad;
    const fwd = fx.forwardRad ?? -Math.PI / 2;
    for (let ri = 0; ri < ringCount; ri++) {
      const phase = Math.max(0, Math.min(1, (k - ri * 0.08) / 0.65));
      if (phase <= 0) continue;
      const rad = r * phase;
      const alpha = (1 - phase) * 0.9;
      if (half != null) {
        fx.rings.moveTo(0, 0);
        fx.rings.arc(0, 0, rad, fwd - half, fwd + half);
        fx.rings.lineTo(0, 0);
        fx.rings.fill({ color: ri === 0 ? 0xfbbf24 : 0x7dd3fc, alpha: alpha * 0.35 });
        fx.rings.moveTo(0, 0);
        fx.rings.arc(0, 0, rad, fwd - half, fwd + half);
        fx.rings.stroke({
          width: Math.max(3, Math.round((5 - ri) * LAYOUT_SCALE)),
          color: ri === 0 ? 0xfef08a : 0x7dd3fc,
          alpha,
        });
      } else {
        fx.rings.circle(0, 0, rad);
        fx.rings.stroke({
          width: Math.max(3, Math.round((5 - ri) * LAYOUT_SCALE)),
          color: ri === 0 ? 0xfef08a : 0x7dd3fc,
          alpha,
        });
        if (phase > 0.15) {
          fx.rings.circle(0, 0, rad * 0.72);
          fx.rings.fill({ color: 0xfbbf24, alpha: 0.12 * (1 - phase) });
        }
      }
    }
    if (k > 0.05 && k < 0.45) {
      const dustK = 1 - Math.abs(k - 0.22) / 0.22;
      if (half != null) {
        fx.rings.moveTo(0, 0);
        fx.rings.arc(0, 0, r * 0.95, fwd - half, fwd + half);
        fx.rings.lineTo(0, 0);
        fx.rings.fill({ color: 0x78716c, alpha: 0.08 * dustK });
      } else {
        fx.rings.circle(0, 0, r * 0.95);
        fx.rings.fill({ color: 0x78716c, alpha: 0.08 * dustK });
      }
    }

    fx.bolts.alpha = Math.max(0, 1 - k * 1.8);
    fx.root.alpha = Math.max(0, 1 - Math.max(0, k - 0.7) / 0.3);

    if (fx.t >= fx.max) {
      fx.root.destroy({ children: true });
      list.splice(i, 1);
    }
  }
}

type GaleTrailDot = { x: number; y: number; life: number; maxLife: number; w: number };

export type GaleArrowFx = {
  root: Container;
  head: Graphics;
  column: Graphics;
  trailDots: GaleTrailDot[];
  x: number;
  y0: number;
  y1: number;
  halfW: number;
  t: number;
  max: number;
};

/** 疾风箭矢：向上疾射 + 长尾粒子拖尾 */
export function spawnGaleArrowFx(
  layer: Container,
  x: number,
  yBottom: number,
  yTop: number,
  halfW: number,
): GaleArrowFx {
  const root = new Container();
  const column = new Graphics();
  const head = new Graphics();
  root.addChild(column, head);
  layer.addChild(root);

  const trailDots: GaleTrailDot[] = [];
  return {
    root,
    head,
    column,
    trailDots,
    x,
    y0: yBottom,
    y1: yTop,
    halfW,
    t: 0,
    max: 0.42,
  };
}

export function tickGaleArrowFx(list: GaleArrowFx[], dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const fx = list[i]!;
    fx.t += dt;
    const k = Math.min(1, fx.t / fx.max);
    const yHead = fx.y0 + (fx.y1 - fx.y0) * k;
    const colH = fx.y0 - fx.y1;

    fx.column.clear();
    const colA = Math.max(0, 0.22 * (1 - k * 0.85));
    fx.column.rect(fx.x - fx.halfW, fx.y1, fx.halfW * 2, colH);
    fx.column.fill({ color: 0xa7f3d0, alpha: colA });
    fx.column.rect(fx.x - fx.halfW * 0.35, fx.y1, fx.halfW * 0.7, colH);
    fx.column.fill({ color: 0xecfdf5, alpha: colA * 1.4 });

    fx.trailDots.push({
      x: fx.x + (Math.random() - 0.5) * fx.halfW * 0.5,
      y: yHead + (Math.random() - 0.5) * 8 * LAYOUT_SCALE,
      life: 0,
      maxLife: 0.58 + Math.random() * 0.38,
      w: 2 + Math.random() * 4,
    });
    if (fx.trailDots.length > 95) fx.trailDots.shift();

    for (let ti = fx.trailDots.length - 1; ti >= 0; ti--) {
      const d = fx.trailDots[ti]!;
      d.life += dt;
      if (d.life >= d.maxLife) {
        fx.trailDots.splice(ti, 1);
        continue;
      }
      const tk = d.life / d.maxLife;
      const len = (1 - tk) * colH * 0.92;
      fx.column.moveTo(d.x, d.y);
      fx.column.lineTo(d.x + (Math.random() - 0.5) * 6, d.y - len);
      fx.column.stroke({
        width: d.w * LAYOUT_SCALE * (1 - tk * 0.5),
        color: 0x6ee7b7,
        alpha: (1 - tk) * 0.65,
      });
    }

    fx.head.clear();
    fx.head.position.set(fx.x, yHead);
    const hw = Math.max(6, Math.round(10 * LAYOUT_SCALE));
    fx.head.moveTo(0, 0)
      .lineTo(-hw * 0.4, hw * 0.5)
      .lineTo(0, -hw * 1.4)
      .lineTo(hw * 0.4, hw * 0.5)
      .closePath();
    fx.head.fill({ color: 0xf0fdf4, alpha: 0.95 });
    fx.head.moveTo(0, -hw * 0.3).lineTo(0, hw * 0.8);
    fx.head.stroke({ width: 2, color: 0x34d399, alpha: 0.9 });

    if (fx.t >= fx.max) {
      fx.root.destroy({ children: true });
      list.splice(i, 1);
    }
  }
}

/** 牧师治疗祷言：引导期间从身边向外扩散的淡白色光圈 */
export type PriestPrayerAuraFx = {
  root: Container;
  glow: Graphics;
  rings: Graphics;
  t: number;
  maxRadiusPx: number;
};

export function spawnPriestPrayerAuraFx(
  layer: Container,
  x: number,
  y: number,
  maxRadiusPx: number,
): PriestPrayerAuraFx {
  const root = new Container();
  root.position.set(x, y);
  const glow = new Graphics();
  const rings = new Graphics();
  root.addChild(glow, rings);
  layer.addChild(root);
  return { root, glow, rings, t: 0, maxRadiusPx };
}

export function tickPriestPrayerAuraFx(fx: PriestPrayerAuraFx, dt: number, x: number, y: number): void {
  fx.t += dt;
  fx.root.position.set(x, y);
  const r = fx.maxRadiusPx;
  const pulse = 0.5 + 0.5 * Math.sin(fx.t * 4.2);

  fx.glow.clear();
  const coreR = Math.max(8, r * 0.2);
  fx.glow.circle(0, 0, coreR);
  fx.glow.fill({ color: 0xffffff, alpha: 0.05 + 0.04 * pulse });
  fx.glow.circle(0, 0, coreR * 1.45);
  fx.glow.stroke({
    width: Math.max(1.5, Math.round(2 * LAYOUT_SCALE)),
    color: 0xffffff,
    alpha: 0.1 + 0.07 * pulse,
  });

  fx.rings.clear();
  const period = 0.9;
  const rippleN = 3;
  const sw = Math.max(1.5, Math.round(2 * LAYOUT_SCALE));
  for (let i = 0; i < rippleN; i++) {
    const phase = (fx.t / period + i / rippleN) % 1;
    const rad = r * (0.12 + phase * 0.88);
    const alpha = (1 - phase) * (0.14 + 0.1 * pulse);
    if (alpha < 0.02) continue;
    fx.rings.circle(0, 0, rad);
    fx.rings.stroke({ width: sw, color: 0xffffff, alpha });
    if (phase < 0.4) {
      fx.rings.circle(0, 0, rad);
      fx.rings.fill({ color: 0xffffff, alpha: alpha * 0.07 });
    }
  }
}

export function destroyPriestPrayerAuraFx(fx: PriestPrayerAuraFx): void {
  fx.root.destroy({ children: true });
}

export type HolyStormFx = {
  root: Container;
  core: Graphics;
  blades: Graphics;
  t: number;
  radiusPx: number;
};

/** 骑士战吼·神圣风暴：挂于单位 `root` 的圆心局部坐标，随单位移动 */
export function spawnHolyStormFx(
  localX: number,
  localY: number,
  radiusPx: number,
): HolyStormFx {
  const root = new Container();
  root.position.set(localX, localY);
  const core = new Graphics();
  const blades = new Graphics();
  root.addChild(core, blades);
  return { root, core, blades, t: 0, radiusPx };
}

export function tickHolyStormFx(fx: HolyStormFx, dt: number): void {
  fx.t += dt;
  const r = fx.radiusPx;
  const spin = fx.t * 4.2;

  fx.core.clear();
  fx.core.circle(0, 0, r * 0.55);
  fx.core.fill({ color: 0xfef9c3, alpha: 0.14 + Math.sin(fx.t * 6) * 0.04 });
  fx.core.circle(0, 0, r * 0.28);
  fx.core.fill({ color: 0xffffff, alpha: 0.22 });

  fx.blades.clear();
  const bladeN = 8;
  for (let i = 0; i < bladeN; i++) {
    const a = spin + (i / bladeN) * Math.PI * 2;
    const bx = Math.cos(a) * r * 0.82;
    const by = Math.sin(a) * r * 0.82;
    const tx = Math.cos(a + 0.35) * r * 0.35;
    const ty = Math.sin(a + 0.35) * r * 0.35;
    fx.blades.moveTo(bx, by);
    fx.blades.lineTo(tx, ty);
  }
  fx.blades.stroke({
    width: Math.max(2, Math.round(3 * LAYOUT_SCALE)),
    color: 0xfde047,
    alpha: 0.75,
  });
  for (let i = 0; i < 4; i++) {
    const a = spin * 1.3 + (i / 4) * Math.PI * 2;
    fx.blades.circle(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.08);
    fx.blades.fill({ color: 0xfffbeb, alpha: 0.5 });
  }
}

export function destroyHolyStormFx(fx: HolyStormFx): void {
  fx.root.destroy({ children: true });
}
