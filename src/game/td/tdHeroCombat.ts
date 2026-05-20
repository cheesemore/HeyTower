import { Graphics } from 'pixi.js';
import type { Application, Container } from 'pixi.js';
import {
  drawMulanWhirlwindBladeRing,
  spawnHolySanctionStrike,
  tickHolySanctionStrikes,
  type HolySanctionStrikeFx,
} from '../battleVisuals';
import { RANGED_ATTACK_RANGE_THRESHOLD } from '../battleBonds';
import { getSkillById, skillParamNumber } from '../skillsCatalog';
import { LAYOUT_SCALE } from '../constants';
import type { HeroId } from '../heroRegistry';
import {
  ARCHER_STRONG_STRIKE_BLUE_ID,
  isArcherSnareTrapHero,
  isKnightHolySanctionHero,
  isMageArcaneMissilesHero,
  isPriestMassShelterHero,
  isWarriorWhirlwindHero,
  MAGE_ARCANE_BLUE_ID,
  PRIEST_SHELTER_BLUE_ID,
  KNIGHT_HOLY_SANCTION_BLUE_ID,
} from '../heroRegistry';
import type { TdClassKind } from './tdBattleConfig';
import type { TdBondCombatFlags } from './tdClassLevelBonds';

export type TdHeroCombatUnit = {
  id: number;
  side: 'ally' | 'enemy';
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  atk: number;
  attackInterval: number;
  attackCd: number;
  rangeDesign: number;
  hitRadiusPx: number;
  dead: boolean;
  allyKind?: TdClassKind;
  heroId?: HeroId;
  isHero?: boolean;
  heroDeploySlot?: number;
  bossId?: string;
  bondFlags?: TdBondCombatFlags;
  stunT: number;
  fearT?: number;
  shield?: number;
  bonusCrit?: number;
  knightState?: 'fight' | 'charge';
  heroArcaneCdRem?: number;
  heroArcaneChannel?: { targetId: number; t: number; boltsFired: number };
  heroShelterCdRem?: number;
  heroHolySanctionCdRem?: number;
  mulanWhirlwindProcLockT?: number;
  snareTrapBuff?: { armedRemainSec: number; activeRemainSec: number; stunUsed?: boolean };
};

export type TdHeroCombatHost = {
  readonly app: Application;
  readonly fxLayer: Container;
  readonly classLevels: Record<TdClassKind, number>;
  readonly units: TdHeroCombatUnit[];
  dealDamage: (
    attacker: TdHeroCombatUnit,
    target: TdHeroCombatUnit,
    raw: number,
    opts?: { attackLunge?: boolean },
  ) => void;
  applyHeal: (target: TdHeroCombatUnit, amount: number) => void;
  grantShield: (target: TdHeroCombatUnit, amount: number) => void;
  findTargetInAggro: (attacker: TdHeroCombatUnit) => TdHeroCombatUnit | null;
  dist: (a: TdHeroCombatUnit, b: TdHeroCombatUnit) => number;
  weaponReachPx: (u: TdHeroCombatUnit) => number;
  syncTokenHp: (u: TdHeroCombatUnit) => void;
  livingEnemies: () => TdHeroCombatUnit[];
  livingAllies: () => TdHeroCombatUnit[];
};

const ARCANE_MISSILE_CD_SEC = 12;
const ARCANE_MISSILE_CHANNEL_SEC = 3;
const ARCANE_MISSILE_INTERVAL_DEFAULT = 0.5;
const ARCANE_MISSILE_INTERVAL_BOND10 = 0.3;
const ARCANE_MISSILE_COEF_BASE = 1.5;
const ARCANE_MISSILE_COEF_BOND6 = 2.25;

const HOLY_SANCTION_CD_SEC = 18;
const HOLY_SANCTION_COEF_BASE = 2;
const HOLY_SANCTION_COEF_BOND6 = 4;
const HOLY_SANCTION_STUN_SEC = 10;
const HOLY_SANCTION_STUN_BOSS_SEC = 1;

const MULAN_WHIRL_STRIKE_RADIUS_DESIGN_PX = 50;
const MULAN_WHIRL_R_BASE = Math.round(MULAN_WHIRL_STRIKE_RADIUS_DESIGN_PX * LAYOUT_SCALE);
const MULAN_WHIRL_PROC_LOCK_SEC = 1;

const SNARE_TRAP_BUFF_SEC = 10;
const SNARE_TRAP_EFFECT_SEC = 2;
const SNARE_TRAP_EFFECT_SEC_BOND6 = 3;
const SNARE_TRAP_STUN_SEC = 3;

type MulanRingFx = {
  g: Graphics;
  t: number;
  unitId: number;
  strikeRadiusPx: number;
  spin: number;
  scarlet: boolean;
};

const holySanctionFx: HolySanctionStrikeFx[] = [];
const mulanRings: MulanRingFx[] = [];

function classLv(host: TdHeroCombatHost, kind: TdClassKind): number {
  return host.classLevels[kind] ?? 0;
}

function nearestEnemy(host: TdHeroCombatHost, u: TdHeroCombatUnit): TdHeroCombatUnit | null {
  return host.findTargetInAggro(u) ?? null;
}

export function armArcherSnareTrap(hero: TdHeroCombatUnit): void {
  if (!isArcherSnareTrapHero(hero.heroId)) return;
  hero.snareTrapBuff = { armedRemainSec: SNARE_TRAP_BUFF_SEC, activeRemainSec: 0 };
}

export function tickTdHeroCombat(host: TdHeroCombatHost, dt: number): void {
  tickHolySanctionStrikes(holySanctionFx, dt);
  tickMulanRings(host, dt);

  for (const u of host.units) {
    if (u.dead || u.side !== 'ally' || !u.isHero) continue;
    tickSnareTrapBuffs(host, u, dt);
    if (isMageArcaneMissilesHero(u.heroId)) {
      tickMageArcane(host, u, dt);
    }
    if (isKnightHolySanctionHero(u.heroId) && u.knightState !== 'charge') {
      tickKnightSanction(host, u, dt);
    }
    if (isPriestMassShelterHero(u.heroId)) {
      tickPriestShelter(host, u, dt);
    }
  }
}

export function onTdHeroAllyHitEnemy(
  host: TdHeroCombatHost,
  attacker: TdHeroCombatUnit,
  target: TdHeroCombatUnit,
): void {
  if (attacker.dead || target.dead) return;
  maybeMulanWhirlwind(host, attacker);
  procSnareTrapOnHit(host, target, attacker);
}

function maybeMulanWhirlwind(host: TdHeroCombatHost, u: TdHeroCombatUnit): void {
  if (!isWarriorWhirlwindHero(u.heroId)) return;
  if ((u.mulanWhirlwindProcLockT ?? 0) > 0) return;
  const w = classLv(host, 'warrior');
  const procP = w >= 10 ? 0.25 : 0.15;
  if (Math.random() >= procP) return;
  u.mulanWhirlwindProcLockT = MULAN_WHIRL_PROC_LOCK_SEC;
  const dmgCoef = w >= 6 ? 0.8 : 0.4;
  const whirlRed = w >= 15;
  const basePer = u.atk * dmgCoef;
  for (const e of host.livingEnemies()) {
    const reach = MULAN_WHIRL_R_BASE + u.hitRadiusPx + e.hitRadiusPx;
    if (host.dist(u, e) > reach) continue;
    let hit = basePer;
    if (whirlRed && e.hp / Math.max(1, e.maxHp) <= 0.5) hit *= 2;
    host.dealDamage(u, e, Math.max(1, Math.round(hit)), { attackLunge: true });
  }
  const g = new Graphics();
  g.position.set(u.x, u.y);
  host.fxLayer.addChild(g);
  mulanRings.push({
    g,
    t: 0,
    unitId: u.id,
    strikeRadiusPx: MULAN_WHIRL_R_BASE,
    spin: 0,
    scarlet: whirlRed,
  });
  if (w >= 10) {
    const heal = Math.max(1, Math.round(u.maxHp * 0.03 * host.livingEnemies().length));
    host.applyHeal(u, heal);
  }
}

function tickMulanRings(host: TdHeroCombatHost, dt: number): void {
  for (let i = mulanRings.length - 1; i >= 0; i--) {
    const r = mulanRings[i]!;
    const u = host.units.find((x) => x.id === r.unitId);
    r.t += dt;
    r.spin += dt * 8;
    if (!u || u.dead || r.t >= 0.45) {
      r.g.destroy();
      mulanRings.splice(i, 1);
      continue;
    }
    const innerR = u.hitRadiusPx * 0.55;
    const outerR = r.strikeRadiusPx + u.hitRadiusPx;
    r.g.clear();
    drawMulanWhirlwindBladeRing(r.g, innerR, outerR, r.spin, r.scarlet);
    r.g.position.set(u.x, u.y);
  }
}

function tickMageArcane(host: TdHeroCombatHost, u: TdHeroCombatUnit, dt: number): void {
  const mageLv = classLv(host, 'mage');
  const interval = mageLv >= 10 ? ARCANE_MISSILE_INTERVAL_BOND10 : ARCANE_MISSILE_INTERVAL_DEFAULT;
  const maxBolts = Math.ceil(ARCANE_MISSILE_CHANNEL_SEC / interval - 1e-9);
  const ch = u.heroArcaneChannel;

  if (ch) {
    const target = host.units.find((x) => x.id === ch.targetId);
    if (!target || target.dead) {
      u.heroArcaneChannel = undefined;
      u.heroArcaneCdRem = ARCANE_MISSILE_CD_SEC;
      return;
    }
    if (host.dist(u, target) > host.weaponReachPx(u) + target.hitRadiusPx + 20) {
      u.heroArcaneChannel = undefined;
      u.heroArcaneCdRem = ARCANE_MISSILE_CD_SEC;
      return;
    }
    ch.t += dt;
    const coef = mageLv >= 6 ? ARCANE_MISSILE_COEF_BOND6 : ARCANE_MISSILE_COEF_BASE;
    while (ch.boltsFired < maxBolts && ch.t + 1e-8 >= ch.boltsFired * interval) {
      ch.boltsFired += 1;
      let dmg = Math.max(1, Math.round(u.atk * coef));
      let critP = (u.bonusCrit ?? 0) + (mageLv >= 15 && target.bossId ? 0.5 : 0);
      if (Math.random() < critP) dmg = Math.max(1, Math.round(dmg * 1.5));
      host.dealDamage(u, target, dmg, { attackLunge: true });
    }
    if (ch.t >= ARCANE_MISSILE_CHANNEL_SEC) {
      u.heroArcaneChannel = undefined;
      u.heroArcaneCdRem = ARCANE_MISSILE_CD_SEC;
    }
    return;
  }

  const cd = u.heroArcaneCdRem ?? 0;
  if (cd > 0) {
    u.heroArcaneCdRem = Math.max(0, cd - dt);
    return;
  }
  const target = nearestEnemy(host, u);
  if (!target) return;
  if (host.dist(u, target) > host.weaponReachPx(u) + target.hitRadiusPx) return;
  u.heroArcaneChannel = { targetId: target.id, t: 0, boltsFired: 0 };
}

function tickKnightSanction(host: TdHeroCombatHost, u: TdHeroCombatUnit, dt: number): void {
  const cd = u.heroHolySanctionCdRem ?? 0;
  if (cd > 0) {
    u.heroHolySanctionCdRem = Math.max(0, cd - dt);
    return;
  }
  const tgt = nearestEnemy(host, u);
  if (!tgt) return;
  if (host.dist(u, tgt) > host.weaponReachPx(u) + tgt.hitRadiusPx) return;
  const kb = classLv(host, 'knight');
  const coef = kb >= 6 ? HOLY_SANCTION_COEF_BOND6 : HOLY_SANCTION_COEF_BASE;
  const dmg = Math.max(1, Math.round(u.atk * coef));
  holySanctionFx.push(spawnHolySanctionStrike(host.fxLayer, tgt.x, tgt.y, tgt.hitRadiusPx));
  host.dealDamage(u, tgt, dmg, { attackLunge: true });
  if (!tgt.dead) {
    tgt.stunT = Math.max(tgt.stunT, tgt.bossId ? HOLY_SANCTION_STUN_BOSS_SEC : HOLY_SANCTION_STUN_SEC);
  }
  if (kb >= 10) host.applyHeal(u, Math.max(1, Math.round(u.maxHp * 0.1)));
  u.heroHolySanctionCdRem = HOLY_SANCTION_CD_SEC;
}

function tickPriestShelter(host: TdHeroCombatHost, hero: TdHeroCombatUnit, dt: number): void {
  const cd = hero.heroShelterCdRem ?? 0;
  if (cd > 0) {
    hero.heroShelterCdRem = Math.max(0, cd - dt);
    return;
  }
  const allies = host.livingAllies();
  if (!allies.length) return;
  const pb = classLv(host, 'priest');
  const priestN = allies.filter((a) => a.allyKind === 'priest').length;
  const maxT = pb >= 15 ? allies.length : Math.min(Math.max(0, priestN), allies.length);
  if (maxT <= 0) return;
  const sorted = [...allies].sort((a, b) => (a.shield ?? 0) - (b.shield ?? 0) || a.hp - b.hp);
  const sk = getSkillById('skill_hero_priest_mass_shelter');
  const shieldCoef = skillParamNumber(sk, 2, 2);
  const lowHpRatio = skillParamNumber(sk, 3, 0.5);
  const addShield = Math.max(0, Math.round(hero.atk * shieldCoef));
  for (let i = 0; i < maxT && i < sorted.length; i++) {
    const t = sorted[i]!;
    host.grantShield(t, addShield);
    if (pb >= 10 && t.hp / Math.max(1, t.maxHp) < lowHpRatio) {
      host.applyHeal(t, hero.atk * (pb >= 15 ? 4 : 2));
    }
  }
  hero.heroShelterCdRem = pb >= 6 ? skillParamNumber(sk, 1, 36) : skillParamNumber(sk, 0, 48);
}

function tickSnareTrapBuffs(_host: TdHeroCombatHost, owner: TdHeroCombatUnit, dt: number): void {
  const b = owner.snareTrapBuff;
  if (!b) return;
  if (b.armedRemainSec > 0) {
    b.armedRemainSec = Math.max(0, b.armedRemainSec - dt);
    return;
  }
  if (b.activeRemainSec > 0) {
    b.activeRemainSec = Math.max(0, b.activeRemainSec - dt);
    if (b.activeRemainSec <= 0) owner.snareTrapBuff = undefined;
  }
}

function procSnareTrapOnHit(
  host: TdHeroCombatHost,
  victim: TdHeroCombatUnit,
  attacker: TdHeroCombatUnit,
): void {
  const b = victim.snareTrapBuff;
  if (!b || b.armedRemainSec > 0 || b.activeRemainSec > 0) return;
  if (attacker.rangeDesign < RANGED_ATTACK_RANGE_THRESHOLD) {
    const pb = classLv(host, 'archer');
    b.activeRemainSec = pb >= 6 ? SNARE_TRAP_EFFECT_SEC_BOND6 : SNARE_TRAP_EFFECT_SEC;
    if (pb >= 10 && !attacker.bossId && !b.stunUsed) {
      attacker.stunT = Math.max(attacker.stunT, SNARE_TRAP_STUN_SEC);
      b.stunUsed = true;
    }
    host.dealDamage(victim, attacker, 1);
  }
}

/** 牧师羁绊：治疗最重伤友 */
export function tickPriestBondHeal(host: TdHeroCombatHost, priest: TdHeroCombatUnit, _dt: number): void {
  const coeff = priest.bondFlags?.priestHealCoeff ?? 0;
  if (coeff <= 0 || priest.attackCd > 0) return;
  const allies = host.livingAllies().filter((a) => a.hp < a.maxHp);
  if (!allies.length) return;
  const worst = allies.reduce((a, b) => (a.hp / a.maxHp < b.hp / b.maxHp ? a : b));
  if (host.dist(priest, worst) > host.weaponReachPx(priest) + worst.hitRadiusPx) return;
  if (priest.attackCd > 0) return;
  host.applyHeal(worst, Math.max(1, Math.round(priest.atk * coeff)));
  priest.attackCd = priest.attackInterval;
}

export function heroBonusCritForId(heroId: HeroId): number {
  return heroId === MAGE_ARCANE_BLUE_ID ? 0.1 : 0;
}

export function heroRangeBonus(heroId: HeroId, baseRange: number): number {
  if (heroId === ARCHER_STRONG_STRIKE_BLUE_ID) return baseRange + 50;
  return baseRange;
}

export function heroStatMultForId(heroId: HeroId): { hpMult: number; atkMult: number } {
  if (heroId === PRIEST_SHELTER_BLUE_ID) return { hpMult: 1.1, atkMult: 1 };
  if (heroId === KNIGHT_HOLY_SANCTION_BLUE_ID) return { hpMult: 1, atkMult: 1.1 };
  return { hpMult: 1, atkMult: 1 };
}
