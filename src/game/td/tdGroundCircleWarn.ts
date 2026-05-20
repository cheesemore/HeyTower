import { Container, Graphics } from 'pixi.js';
import { LAYOUT_SCALE } from '../constants';

/** 我方对地技能预警（黄） */
export const TD_ALLY_GROUND_WARN = {
  fill: 0x854d0e,
  ring: 0xfbbf24,
  impact: 0xfef08a,
} as const;

/** 敌方对地技能预警（红） */
export const TD_ENEMY_GROUND_WARN = {
  fill: 0xdc2626,
  ring: 0xff6b6b,
  impact: 0xff3333,
} as const;

export type TdGroundWarnPalette = typeof TD_ALLY_GROUND_WARN;

export type TdGroundCircleWarnOpts = {
  cx: number;
  cy: number;
  /** 结算半径（已乘 LAYOUT_SCALE） */
  rMax: number;
  windupSec: number;
  palette: TdGroundWarnPalette;
};

export type TdGroundCircleWarnTick = {
  impactNow: boolean;
  done: boolean;
};

/**
 * 对地圆形预警：蓄力阶段圆由小到大；结算瞬间填充后淡出。
 * 我方技能用黄色系，敌方技能用红色系。
 */
export class TdGroundCircleWarnFx extends Container {
  private readonly ringG = new Graphics();
  private readonly fillG = new Graphics();
  private readonly palette: TdGroundWarnPalette;
  private readonly rMax: number;
  private readonly windupSec: number;
  private readonly fadeOutSec: number;
  private elapsed = 0;
  private fadeOutT = 0;
  private phase: 'windup' | 'impact' = 'windup';
  private impactEmitted = false;

  constructor(opts: TdGroundCircleWarnOpts) {
    super();
    this.position.set(opts.cx, opts.cy);
    this.palette = opts.palette;
    this.rMax = Math.max(Math.round(8 * LAYOUT_SCALE), opts.rMax);
    this.windupSec = Math.max(0.25, opts.windupSec);
    this.fadeOutSec = Math.max(0.12, 0.14 * (LAYOUT_SCALE / 1));
    this.addChild(this.fillG, this.ringG);
    this.redrawWindup(0);
  }

  tick(dt: number): TdGroundCircleWarnTick {
    let impactNow = false;
    if (this.phase === 'windup') {
      this.elapsed += dt;
      if (!this.impactEmitted && this.elapsed >= this.windupSec) {
        this.impactEmitted = true;
        impactNow = true;
        this.phase = 'impact';
        this.fadeOutT = 0;
        this.ringG.clear();
      } else {
        this.redrawWindup(this.elapsed);
      }
    } else {
      this.fadeOutT += dt;
      this.redrawImpact();
    }
    const done = this.phase === 'impact' && this.fadeOutT >= this.fadeOutSec;
    return { impactNow, done };
  }

  private redrawWindup(elapsed: number): void {
    const prog = Math.min(1, elapsed / this.windupSec);
    const r = this.rMax * prog;
    this.fillG.clear();
    this.ringG.clear();
    if (r < 2) return;
    this.fillG.circle(0, 0, r);
    this.fillG.fill({ color: this.palette.fill, alpha: 0.38 + prog * 0.32 });
    this.ringG.circle(0, 0, r);
    this.ringG.stroke({
      width: Math.max(2, Math.round(2.5 * LAYOUT_SCALE)),
      color: this.palette.ring,
      alpha: 0.55 + prog * 0.2,
    });
  }

  private redrawImpact(): void {
    const k = 1 - smooth01(this.fadeOutT / this.fadeOutSec);
    this.fillG.clear();
    if (k > 0.01) {
      this.fillG.circle(0, 0, this.rMax);
      this.fillG.fill({ color: this.palette.impact, alpha: 0.8 * k });
    }
  }
}

function smooth01(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}
