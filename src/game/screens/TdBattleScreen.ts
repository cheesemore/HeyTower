import { Application, Container, Graphics, Text } from 'pixi.js';
import type { FederatedPointerEvent, Ticker } from 'pixi.js';
import {
  BATTLE_MOVE_SPEED_MULT,
  GAME_HEIGHT,
  GAME_WIDTH,
  LAYOUT_SCALE,
} from '../constants';
import {
  mountStretchedBattleFloorBackground,
  mountStretchedDungeonBackground,
} from '../dungeonBackground';
import { getNodeProgressMaxForBookChapter } from '../gearItems';
import { clientToGameLogical } from '../layoutStage';
import { playButtonClickSfx, startScreenMusic, stopScreenMusic } from '../gameAudio';
import type { EnemyPaintKind } from '../battleVisuals';
import { bossDisplayName } from '../roundConfig';
import type { RunState } from '../runState';
import { DRUID_BEAR_DAMAGE_RETAIN, DRUID_CASTER_RANGE_DESIGN } from '../battleBonds';
import type { MeteorAnim } from '../battleVisuals';
import { spawnMeteorAnim, tickMeteorAnims } from '../battleVisuals';
import {
  TD_BATTLE_DUNGEON_ID,
  TD_CLASS_POOL,
  TD_MANA_MAX,
  TD_MANA_REGEN_PER_SEC,
  TD_MANA_START,
  TD_ROSTER_LOCK_SIZE,
  TD_SUMMON_MANA_COST,
  TD_SUMMON_UNIT_COUNT,
  TD_WALL_MAX_HP,
  TD_WAVE_COUNT,
  TD_WAVE_SPAWN_SEC,
  tdWaveSpawnRatePerSec,
  tdAggroRadiusPx,
  tdTableHitRadiusDesign,
  tdTableMoveSpeed,
  tdTableRangeDesign,
  type TdClassKind,
} from '../td/tdBattleConfig';
import {
  applyFlatHpAtkUpgrade,
  computeAllyCombatStats,
  crossedNewTier,
  isRangedUnit,
  type TdBondCombatFlags,
} from '../td/tdClassLevelBonds';
import {
  clampTdUnitY,
  clampTdX,
  TD_CARD_PANEL_H,
  TD_CARD_PANEL_TOP,
  TD_ENEMY_SPAWN_LINE_Y,
  TD_HUD_TOP,
  TD_ALLY_SPAWN_LINE_Y,
  TD_BOND_STRIP_PAD,
  TD_HUD_SIDE_PAD,
  TD_PLAYFIELD_TOP,
  TD_MANA_BAR_H,
  TD_MANA_BAR_TOP,
  TD_PLAYFIELD_LEFT,
  TD_PLAYFIELD_RIGHT,
  TD_WALL_LINE_Y,
  tdIsAllyDeployPoint,
  tdRandomEnemySpawnX,
} from '../td/tdBattleLayout';
import { bondTierFullDesc } from '../bondCopy';
import {
  TD_ARCHER_PIERCE_DMG_MULT,
  TD_DRUID_ROAR_ATK_MULT,
  TD_DRUID_ROAR_DURATION_SEC,
  TD_WARLOCK_FEAR_WAR_CRY_TARGETS,
  TD_WARRIOR_THUNDER_DMG_MULT,
  classHasWarCry,
  tdMageMeteorAtkCoeff,
  tdShamanWarCryBloodlust,
  tdWarlockFearDurationSec,
  tdWarriorThunderRadiusPx,
} from '../td/tdWarCries';
import { planTdWave, tdWaveLegacyScaleIndex, type TdWavePlan } from '../td/tdWavePlanner';
import type { AllyClass, BattleOutcome, BossId, EnemyClass } from '../types';
import {
  ALLY_DEFS,
  ENEMY_DEFS,
  enemyCombatBaseAtkFromTable,
  scaledEnemyAtk,
  scaledEnemyHp,
} from '../unitDefs';
import {
  createBattleAllyToken,
  createBattleEnemyToken,
  createDraftAllyToken,
  redrawHpRingWithShield,
  type BattleTokenParts,
} from '../unitCircleTokens';
import { attachScreenDebugLabel } from '../ui/screenDebugLabel';
import {
  bossUidForBookChapter,
  getWowMob,
  resolveWowBookBossCombat,
} from '../wowBookData';
import type { CombatEnemyWave } from '../types';

type TdUnit = {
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
  moveSpeed: number;
  hitRadiusPx: number;
  dead: boolean;
  allyKind?: AllyClass;
  enemyPaint?: EnemyPaintKind;
  bossId?: BossId;
  wowMobId?: string;
  wowCirclePortraitUid?: string;
  skillIds: string[];
  root: Container;
  token: BattleTokenParts;
  label: string;
  stunT: number;
  fearT?: number;
  atkBuffT?: number;
  atkBuffMult?: number;
  baseMaxHp?: number;
  baseAtk?: number;
  baseHitRadiusDesign?: number;
  bondFlags?: TdBondCombatFlags;
  bearForm?: boolean;
  bloodlustT?: number;
  bloodlustAtkSpeedMult?: number;
  combatReviveLeft?: number;
  /** 拖拽落点 Y（战吼等技能用）；出兵仍在城墙线 */
  deployIntentY?: number;
  /** 我方剩余存活时间（秒）；归零则死亡 */
  lifespanT?: number;
};

type CardSlotUi = {
  root: Container;
  draw: (ready: boolean) => void;
  kind: TdClassKind;
};

type ClassRailUi = {
  kind: TdClassKind;
  levelText: Text;
};

type PendingSpawn = {
  delaySec: number;
  spawn: () => void;
};

let nextUnitId = 1;

export class TdBattleScreen extends Container {
  private readonly app: Application;
  private readonly run: RunState;
  private readonly onFinish: (outcome: BattleOutcome) => void;

  private readonly world = new Container();
  private readonly unitsLayer = new Container();
  private readonly fxLayer = new Container();
  private readonly uiRoot = new Container();
  private readonly hud = new Container();
  private readonly bottomUi = new Container();
  private readonly bondStrip = new Container();
  private readonly dragLayer = new Container();
  private dragSummon: {
    kind: TdClassKind;
    slotIndex: number;
    ghost: Container;
    pointerId: number;
  } | null = null;
  private boundDragMove: ((e: PointerEvent) => void) | null = null;
  private boundDragUp: ((e: PointerEvent) => void) | null = null;

  private units: TdUnit[] = [];
  private wallHp = TD_WALL_MAX_HP;
  private readonly wallMaxHp = TD_WALL_MAX_HP;
  private mana = TD_MANA_START;
  private readonly classLevels = {} as Record<TdClassKind, number>;
  /** 本场已召唤过的不同职业；满 {@link TD_ROSTER_LOCK_SIZE} 后手牌只从此列表抽 */
  private readonly rosterKinds: TdClassKind[] = [];
  private currentHand: TdClassKind[] = [];
  private initOk = false;
  private readonly cardSlots: CardSlotUi[] = [];
  private readonly classRails: ClassRailUi[] = [];
  private waveIndex = 0;
  private waveSpawnTimer = 0;
  private waveActive = false;
  private waveClearTimer = 0;
  private pendingSpawns: PendingSpawn[] = [];
  private battleElapsed = 0;
  private finished = false;

  private wallHpGfx!: Graphics;
  private wallHpText!: Text;
  private waveText!: Text;
  private panelGfx!: Graphics;
  private manaGfx!: Graphics;
  private manaText!: Text;
  private bondToast!: Text;
  private bondToastT = 0;
  private readonly meteorAnims: MeteorAnim[] = [];

  private tickerBound: ((t: Ticker) => void) | null = null;

  constructor(app: Application, run: RunState, onFinish: (outcome: BattleOutcome) => void) {
    super();
    this.sortableChildren = true;
    this.app = app;
    this.run = run;
    this.onFinish = onFinish;

    for (const k of TD_CLASS_POOL) {
      this.classLevels[k] = 0;
    }
    this.currentHand = this.rollHand();

    attachScreenDebugLabel(this, 'TdBattleScreen');
    try {
      this.buildScene();
      this.startWave(0);
      this.initOk = true;
    } catch (err) {
      console.error('[TdBattleScreen] init failed', err);
      this.buildSceneErrorFallback(String(err));
    }
    if (this.initOk) {
      this.tickerBound = (t) => this.onTick(t.deltaMS / 1000);
      this.app.ticker.add(this.tickerBound);
      startScreenMusic('battle');
    }
  }

  private buildScene(): void {
    mountStretchedBattleFloorBackground(this.world, TD_BATTLE_DUNGEON_ID, { dimAlpha: 0.1 });
    mountStretchedDungeonBackground(this.world, TD_BATTLE_DUNGEON_ID, { dimAlpha: 0.18 });

    this.bondStrip.visible = false;
    this.bondStrip.zIndex = 2;
    this.world.addChild(this.bondStrip);

    this.unitsLayer.zIndex = 3;
    this.world.addChild(this.unitsLayer);
    this.fxLayer.zIndex = 4;
    this.world.addChild(this.fxLayer);
    this.world.sortableChildren = true;

    const wallLine = new Graphics();
    wallLine
      .moveTo(TD_PLAYFIELD_LEFT, TD_WALL_LINE_Y)
      .lineTo(TD_PLAYFIELD_RIGHT, TD_WALL_LINE_Y)
      .stroke({ width: Math.max(3, Math.round(4 * LAYOUT_SCALE)), color: 0xfbbf24, alpha: 0.95 });
    this.world.addChild(wallLine);

    this.world.zIndex = 0;
    this.addChild(this.world);

    this.wallHpGfx = new Graphics();
    this.wallHpText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(22 * LAYOUT_SCALE),
        fill: 0xfef3c7,
        fontWeight: '700',
      },
    });
    this.wallHpText.position.set(TD_HUD_SIDE_PAD, TD_WALL_LINE_Y - Math.round(56 * LAYOUT_SCALE));
    this.waveText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(20 * LAYOUT_SCALE),
        fill: 0xe2e8f0,
        fontWeight: '600',
      },
    });
    this.waveText.anchor.set(1, 0);
    this.waveText.position.set(GAME_WIDTH - TD_HUD_SIDE_PAD, TD_HUD_TOP);

    this.hud.addChild(this.wallHpGfx);
    this.hud.addChild(this.wallHpText);
    this.hud.addChild(this.waveText);

    this.panelGfx = new Graphics();
    this.bottomUi.addChild(this.panelGfx);
    this.buildCardPanel();
    this.manaGfx = new Graphics();
    this.manaText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(17 * LAYOUT_SCALE),
        fill: 0xbae6fd,
        fontWeight: '700',
      },
    });
    this.manaText.anchor.set(0.5, 0.5);
    this.bondToast = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(20 * LAYOUT_SCALE),
        fill: 0xfbbf24,
        fontWeight: '800',
        stroke: { color: 0x451a03, width: Math.max(2, Math.round(2 * LAYOUT_SCALE)) },
      },
    });
    this.bondToast.anchor.set(0.5, 0);
    this.bondToast.visible = false;
    this.bottomUi.addChild(this.manaGfx);
    this.bottomUi.addChild(this.manaText);
    this.bottomUi.addChild(this.bondToast);
    this.layoutBottomHudTexts();

    this.uiRoot.sortableChildren = true;
    this.uiRoot.zIndex = 10;
    this.uiRoot.addChild(this.hud);
    this.uiRoot.addChild(this.bottomUi);
    this.addChild(this.uiRoot);

    this.dragLayer.zIndex = 20;
    this.dragLayer.eventMode = 'none';
    this.addChild(this.dragLayer);

    this.redrawDeployPanel();
    this.redrawWallHp();
    this.redrawWaveLabel();
    this.redrawManaBar();
    this.refreshHandUi();
    this.refreshBondStrip();

    this.on('destroyed', () => {
      this.endDragSummon(false);
      stopScreenMusic();
      if (this.tickerBound) this.app.ticker.remove(this.tickerBound);
    });
  }

  private buildSceneErrorFallback(message: string): void {
    if (this.world.parent) this.world.removeFromParent();
    if (this.uiRoot.parent) this.uiRoot.removeFromParent();
    this.removeChildren();

    const bg = new Graphics();
    bg.rect(0, 0, GAME_WIDTH, GAME_HEIGHT).fill(0x1a2e1a);
    this.addChild(bg);

    const err = new Text({
      text: `战斗界面加载失败\n${message}`,
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(24 * LAYOUT_SCALE),
        fill: 0xfca5a5,
        align: 'center',
        wordWrap: true,
        wordWrapWidth: GAME_WIDTH - Math.round(80 * LAYOUT_SCALE),
      },
    });
    err.anchor.set(0.5, 0.5);
    err.position.set(GAME_WIDTH / 2, GAME_HEIGHT / 2);
    this.addChild(err);
  }

  private redrawDeployPanel(): void {
    const pad = Math.round(12 * LAYOUT_SCALE);
    const x = TD_PLAYFIELD_LEFT - pad;
    const w = TD_PLAYFIELD_RIGHT - TD_PLAYFIELD_LEFT + pad * 2;
    const r = Math.round(14 * LAYOUT_SCALE);
    this.panelGfx.clear();
    this.panelGfx.roundRect(x, TD_CARD_PANEL_TOP, w, TD_CARD_PANEL_H, r).fill({ color: 0x0f172a, alpha: 0.92 });
    this.panelGfx.roundRect(x, TD_CARD_PANEL_TOP, w, TD_CARD_PANEL_H, r).stroke({
      width: Math.max(2, Math.round(2 * LAYOUT_SCALE)),
      color: 0x334155,
    });
  }

  /** 仅显示本场已解锁且等级 > 0 的职业（最多 5 个）；未召唤前左侧为空 */
  private refreshBondStrip(): void {
    this.bondStrip.removeChildren();
    this.classRails.length = 0;

    const kinds = this.rosterKinds.filter((k) => this.classLevels[k] > 0);
    this.bondStrip.visible = kinds.length > 0;
    if (kinds.length === 0) return;

    const stripH = TD_WALL_LINE_Y - TD_PLAYFIELD_TOP;
    const rowH = Math.floor(stripH / kinds.length);
    const avatarD = Math.min(Math.round(44 * LAYOUT_SCALE), Math.max(28, rowH - Math.round(8 * LAYOUT_SCALE)));

    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i]!;
      const row = new Container();
      row.position.set(TD_PLAYFIELD_LEFT + TD_BOND_STRIP_PAD, TD_PLAYFIELD_TOP + i * rowH);

      const token = createDraftAllyToken(kind, avatarD);
      const tokenY = Math.max(0, Math.round((rowH - avatarD) / 2) - Math.round(4 * LAYOUT_SCALE));
      token.position.set(0, tokenY);
      row.addChild(token);

      const levelText = new Text({
        text: `Lv.${this.classLevels[kind]}`,
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(18 * LAYOUT_SCALE),
          fill: 0xfbbf24,
          fontWeight: '900',
        },
      });
      levelText.anchor.set(0, 0.5);
      levelText.position.set(
        avatarD + Math.round(4 * LAYOUT_SCALE),
        tokenY + avatarD / 2 + Math.round(6 * LAYOUT_SCALE),
      );

      row.addChild(levelText);
      this.bondStrip.addChild(row);
      this.classRails.push({ kind, levelText });
    }
  }

  private buildCardPanel(): void {
    const cardW = Math.round(200 * LAYOUT_SCALE);
    const cardH = Math.round(TD_CARD_PANEL_H - Math.round(24 * LAYOUT_SCALE));
    const gap = Math.round(16 * LAYOUT_SCALE);
    const totalW = 3 * cardW + 2 * gap;
    const x0 = (GAME_WIDTH - totalW) / 2;
    const y0 = TD_CARD_PANEL_TOP + Math.round(12 * LAYOUT_SCALE);

    for (let i = 0; i < 3; i++) {
      const root = new Container();
      root.position.set(x0 + i * (cardW + gap), y0);
      const bg = new Graphics();
      const draw = (ready: boolean): void => {
        const fill = ready ? 0x1e3a5f : 0x334155;
        const stroke = ready ? 0x38bdf8 : 0x64748b;
        const cr = Math.round(12 * LAYOUT_SCALE);
        const sw = Math.max(2, Math.round(3 * LAYOUT_SCALE));
        bg.clear();
        bg.roundRect(0, 0, cardW, cardH, cr).fill(fill);
        bg.roundRect(0, 0, cardW, cardH, cr).stroke({ width: sw, color: stroke });
      };
      draw(true);

      const title = new Text({
        text: '',
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(24 * LAYOUT_SCALE),
          fill: 0xf8fafc,
          fontWeight: '800',
        },
      });
      title.anchor.set(0.5, 0);
      title.position.set(cardW / 2, Math.round(20 * LAYOUT_SCALE));

      const sub = new Text({
        text: `拖拽召唤×${TD_SUMMON_UNIT_COUNT}`,
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(16 * LAYOUT_SCALE),
          fill: 0x94a3b8,
          fontWeight: '600',
        },
      });
      sub.anchor.set(0.5, 0);
      sub.position.set(cardW / 2, Math.round(56 * LAYOUT_SCALE));

      const cost = new Text({
        text: `${TD_SUMMON_MANA_COST} 蓝量`,
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(20 * LAYOUT_SCALE),
          fill: 0x7dd3fc,
          fontWeight: '800',
        },
      });
      cost.anchor.set(0.5, 1);
      cost.position.set(cardW / 2, cardH - Math.round(14 * LAYOUT_SCALE));

      root.addChild(bg);
      root.addChild(title);
      root.addChild(sub);
      root.addChild(cost);
      root.eventMode = 'static';
      root.cursor = 'grab';

      const slot: CardSlotUi = {
        root,
        kind: 'warrior',
        draw,
      };
      const slotIndex = i;
      this.bindCardDragSummon(root, slotIndex);
      (root as Container & { __title?: Text }).__title = title;
      this.cardSlots.push(slot);
      this.bottomUi.addChild(root);
    }
  }

  private layoutBottomHudTexts(): void {
    this.manaText.position.set(GAME_WIDTH / 2, TD_MANA_BAR_TOP + TD_MANA_BAR_H / 2);
    this.bondToast.position.set(GAME_WIDTH / 2, TD_CARD_PANEL_TOP - Math.round(8 * LAYOUT_SCALE));
  }

  private cardDrawPool(): TdClassKind[] {
    if (this.rosterKinds.length >= TD_ROSTER_LOCK_SIZE) {
      return [...this.rosterKinds];
    }
    return [...TD_CLASS_POOL];
  }

  private registerRosterKind(kind: TdClassKind): void {
    if (this.rosterKinds.includes(kind)) return;
    if (this.rosterKinds.length >= TD_ROSTER_LOCK_SIZE) return;
    this.rosterKinds.push(kind);
  }

  private rollHand(): TdClassKind[] {
    const pool = this.cardDrawPool();
    const bag = [...pool];
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = bag[i]!;
      bag[i] = bag[j]!;
      bag[j] = t;
    }
    const picks: TdClassKind[] = [];
    for (let i = 0; i < 3; i++) {
      picks.push(bag[i % bag.length]!);
    }
    return picks;
  }

  private refreshHandUi(): void {
    for (let i = 0; i < this.cardSlots.length; i++) {
      const slot = this.cardSlots[i]!;
      const kind = this.currentHand[i] ?? TD_CLASS_POOL[0];
      slot.kind = kind;
      const title = (slot.root as Container & { __title?: Text }).__title;
      if (title) title.text = ALLY_DEFS[kind].name;
      const ready = this.mana >= TD_SUMMON_MANA_COST;
      slot.draw(ready);
    }
  }


  private bindCardDragSummon(cardRoot: Container, slotIndex: number): void {
    cardRoot.on('pointerdown', (e: FederatedPointerEvent) => {
      if (this.finished || this.dragSummon) return;
      const kind = this.currentHand[slotIndex];
      if (!kind || this.mana < TD_SUMMON_MANA_COST) return;
      e.stopPropagation();
      playButtonClickSfx();
      this.startDragSummon(kind, slotIndex, e);
    });
  }

  private startDragSummon(kind: TdClassKind, slotIndex: number, e: FederatedPointerEvent): void {
    const ghostR = Math.round(28 * LAYOUT_SCALE);
    const ghost = new Graphics();
    ghost.circle(0, 0, ghostR).fill({ color: 0x38bdf8, alpha: 0.45 });
    ghost.circle(0, 0, ghostR).stroke({ width: 2, color: 0x7dd3fc, alpha: 0.9 });
    const label = new Text({
      text: ALLY_DEFS[kind].name,
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(14 * LAYOUT_SCALE),
        fill: 0xf0f9ff,
        fontWeight: '700',
      },
    });
    label.anchor.set(0.5, 0.5);
    ghost.addChild(label);
    this.dragLayer.addChild(ghost);

    this.dragSummon = { kind, slotIndex, ghost, pointerId: e.pointerId };
    const p0 = this.pointerToGameLogical(e);
    if (p0) ghost.position.set(p0.x, p0.y);
    this.boundDragMove = (ev) => this.onDocumentDragMove(ev);
    this.boundDragUp = (ev) => this.onDocumentDragUp(ev);
    document.addEventListener('pointermove', this.boundDragMove);
    document.addEventListener('pointerup', this.boundDragUp);
    document.addEventListener('pointercancel', this.boundDragUp);
  }

  private pointerToGameLogical(ev: { clientX: number; clientY: number }): { x: number; y: number } | null {
    const canvas = this.app.canvas as HTMLCanvasElement | undefined;
    if (!canvas) return null;
    return clientToGameLogical(ev.clientX, ev.clientY, canvas.getBoundingClientRect());
  }

  private onDocumentDragMove(ev: PointerEvent): void {
    if (!this.dragSummon || ev.pointerId !== this.dragSummon.pointerId) return;
    const p = this.pointerToGameLogical(ev);
    if (!p) return;
    this.dragSummon.ghost.position.set(p.x, p.y);
  }

  private onDocumentDragUp(ev: PointerEvent): void {
    if (!this.dragSummon || ev.pointerId !== this.dragSummon.pointerId) return;
    const p = this.pointerToGameLogical(ev);
    if (p) this.trySummonAllyAt(this.dragSummon.kind, p.x, p.y);
    this.endDragSummon(true);
  }

  private endDragSummon(_cancelled: boolean): void {
    if (this.boundDragMove) {
      document.removeEventListener('pointermove', this.boundDragMove);
      this.boundDragMove = null;
    }
    if (this.boundDragUp) {
      document.removeEventListener('pointerup', this.boundDragUp);
      document.removeEventListener('pointercancel', this.boundDragUp);
      this.boundDragUp = null;
    }
    if (this.dragSummon) {
      this.dragSummon.ghost.destroy({ children: true });
      this.dragSummon = null;
    }
  }

  private trySummonAllyAt(kind: TdClassKind, centerX: number, centerY: number): void {
    if (this.finished) return;
    if (!this.currentHand.includes(kind)) return;
    if (this.mana < TD_SUMMON_MANA_COST) return;

    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);
    if (!tdIsAllyDeployPoint(centerX, centerY, innerR)) return;

    this.mana -= TD_SUMMON_MANA_COST;

    this.registerRosterKind(kind);
    const oldLv = this.classLevels[kind];
    this.classLevels[kind] = oldLv + 1;
    const tier = crossedNewTier(oldLv, this.classLevels[kind]);
    if (tier != null) {
      this.showBondToast(kind, tier);
      this.refreshAlliesOfClass(kind);
    }
    this.refreshBondStrip();

    const megaSlot = Math.floor(Math.random() * TD_SUMMON_UNIT_COUNT);
    const spawned: TdUnit[] = [];
    for (let i = 0; i < TD_SUMMON_UNIT_COUNT; i++) {
      const bearLead = kind === 'druid' && i === 0;
      const jitterX = (Math.random() - 0.5) * Math.round(48 * LAYOUT_SCALE);
      const spawnJitterY = (Math.random() - 0.5) * Math.round(16 * LAYOUT_SCALE);
      const forward = bearLead ? Math.round(36 * LAYOUT_SCALE) : 0;
      const x = clampTdX(centerX + jitterX);
      const y = clampTdUnitY(TD_ALLY_SPAWN_LINE_Y - forward + spawnJitterY, innerR);
      const u = this.makeAllyUnit(kind, x, y, {
        forceMega: i === megaSlot,
        bearForm: bearLead,
        deployIntentY: centerY,
      });
      this.units.push(u);
      spawned.push(u);
    }

    if (classHasWarCry(kind)) {
      this.castWarCry(kind, centerX, centerY, spawned);
    }

    this.currentHand = this.rollHand();
    this.refreshHandUi();
    this.redrawManaBar();
  }

  private refreshAlliesOfClass(kind: TdClassKind): void {
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally' || u.allyKind !== kind) continue;
      this.applyLevelStatsToUnit(u);
    }
  }

  private applyLevelStatsToUnit(u: TdUnit): void {
    const kind = u.allyKind as TdClassKind | undefined;
    if (!kind || !u.baseMaxHp || !u.baseAtk || u.baseHitRadiusDesign == null) return;
    const wasMega = u.bondFlags?.isMega ?? false;
    const stats = computeAllyCombatStats(
      kind,
      this.classLevels,
      u.baseMaxHp,
      u.baseAtk,
      u.baseHitRadiusDesign,
      wasMega,
    );
    const upgraded = applyFlatHpAtkUpgrade(u.hp, u.maxHp, stats.maxHp, stats.atk);
    u.maxHp = upgraded.maxHp;
    u.hp = upgraded.hp;
    u.atk = upgraded.atk;
    u.bondFlags = stats.flags;
    this.syncTokenHp(u);
  }

  private showBondToast(kind: TdClassKind, tier: number): void {
    const desc = bondTierFullDesc(kind, tier as 3 | 6 | 10 | 15 | 21);
    this.bondToast.text = `${ALLY_DEFS[kind].name} ${tier}级 · ${desc}`;
    this.bondToast.visible = true;
    this.bondToastT = 3.5;
  }

  private startWave(wave: number): void {
    if (wave >= TD_WAVE_COUNT) {
      this.endVictory();
      return;
    }
    this.waveIndex = wave;
    this.waveSpawnTimer = 0;
    this.waveActive = true;
    this.waveClearTimer = 0;
    this.pendingSpawns = [];
    this.redrawWaveLabel();

    const plan = planTdWave(this.run.bookChapterId, wave);
    this.queueWaveSpawns(plan);
  }

  private queueWaveSpawns(plan: TdWavePlan): void {
    const legacy = plan.legacyScaleIndex;
    const chapter = plan.chapter;
    const bookM = this.run.bookChapterStrengthMult();
    const progMax = getNodeProgressMaxForBookChapter(this.run.bookChapterId);

    const spawners: Array<() => void> = [];
    for (const wave of plan.enemies) {
      if (wave.type === 'boss' && wave.bossId) {
        spawners.push(() => {
          this.units.push(this.makeBossUnit(wave, chapter, legacy, bookM, progMax));
        });
        continue;
      }
      for (let c = 0; c < wave.count; c++) {
        const w = wave;
        spawners.push(() => {
          this.units.push(this.makeEnemyMinionUnit(w, chapter, legacy, bookM, progMax));
        });
      }
    }

    const rate = tdWaveSpawnRatePerSec(plan.waveIndex);
    const n = spawners.length;
    for (let i = 0; i < n; i++) {
      const t = Math.min(TD_WAVE_SPAWN_SEC, i / rate);
      const fn = spawners[i]!;
      this.pendingSpawns.push({ delaySec: t, spawn: fn });
    }
  }

  private makeAllyUnit(
    kind: TdClassKind,
    x: number,
    y: number,
    options?: { forceMega?: boolean; bearForm?: boolean; deployIntentY?: number },
  ): TdUnit {
    const forceMega = options?.forceMega ?? false;
    const bearForm = options?.bearForm ?? false;
    const deployIntentY = options?.deployIntentY;
    const def = ALLY_DEFS[kind];
    const hitRadiusDesign = tdTableHitRadiusDesign(def.hitRadius);
    const lv = Math.max(1, this.classLevels[kind]);
    const stats = computeAllyCombatStats(
      kind,
      { ...this.classLevels, [kind]: lv },
      def.maxHp,
      def.atk,
      hitRadiusDesign,
      forceMega,
    );
    let maxHp = stats.maxHp;
    let atk = stats.atk;
    let rangeDesign = tdTableRangeDesign(
      kind === 'druid'
        ? bearForm
          ? 10
          : DRUID_CASTER_RANGE_DESIGN
        : def.range,
    );
    if (bearForm && kind === 'druid') {
      maxHp = Math.max(1, maxHp * 2);
      atk = Math.max(1, atk * 2);
    }

    const innerR = stats.hitRadiusPx;
    const token = createBattleAllyToken(
      kind,
      innerR,
      bearForm && kind === 'druid' ? 'druid_bear' : undefined,
    );
    const root = new Container();
    root.addChild(token.root);
    root.position.set(x, y);
    this.unitsLayer.addChild(root);

    const druidLv = this.classLevels.druid ?? 0;
    const combatReviveLeft =
      kind === 'druid' && druidLv >= 15 && isRangedUnit(rangeDesign) && !bearForm ? 1 : 0;

    const u: TdUnit = {
      id: nextUnitId++,
      side: 'ally',
      x,
      y,
      hp: maxHp,
      maxHp,
      atk,
      attackInterval: def.attackSpeed,
      attackCd: 0,
      rangeDesign,
      moveSpeed: tdTableMoveSpeed(def.moveSpeed),
      hitRadiusPx: innerR,
      dead: false,
      allyKind: kind,
      skillIds: [],
      root,
      token,
      label: bearForm ? `${def.name}·熊` : def.name,
      stunT: 0,
      baseMaxHp: def.maxHp,
      baseAtk: def.atk,
      baseHitRadiusDesign: hitRadiusDesign,
      bondFlags: stats.flags,
      bearForm: bearForm || undefined,
      combatReviveLeft: combatReviveLeft > 0 ? combatReviveLeft : undefined,
      deployIntentY,
      lifespanT: def.lifespanSec,
    };
    this.syncTokenHp(u);
    return u;
  }

  private resetAllyLifespan(u: TdUnit): void {
    if (u.side !== 'ally' || !u.allyKind) return;
    u.lifespanT = ALLY_DEFS[u.allyKind].lifespanSec;
  }

  private killUnit(u: TdUnit): void {
    u.hp = 0;
    u.dead = true;
    this.syncTokenHp(u);
  }

  /** 拖拽落点触发战吼（出兵仍在城墙线） */
  private castWarCry(
    kind: TdClassKind,
    anchorX: number,
    anchorY: number,
    spawned: TdUnit[],
  ): void {
    switch (kind) {
      case 'mage':
        this.castMageMeteorShower(anchorX, anchorY, spawned);
        break;
      case 'archer':
        for (const u of spawned) {
          if (u.allyKind === 'archer') this.castArcherPierceArrow(u);
        }
        break;
      case 'warrior':
        for (const u of spawned) {
          if (u.allyKind === 'warrior') this.castWarriorThunderStrike(u);
        }
        break;
      case 'warlock':
        this.castWarlockFearSpell();
        break;
      case 'shaman':
        this.castShamanBloodlustWarCry();
        break;
      case 'druid':
        this.castDruidRoar();
        break;
      default:
        break;
    }
  }

  private livingMageAtkSum(): number {
    let sum = 0;
    for (const u of this.units) {
      if (!u.dead && u.side === 'ally' && u.allyKind === 'mage') sum += u.atk;
    }
    return sum;
  }

  private castMageMeteorShower(anchorX: number, anchorY: number, spawned: TdUnit[]): void {
    const mageLv = this.classLevels.mage ?? 0;
    const coeff = tdMageMeteorAtkCoeff(mageLv);
    const dmg = Math.max(1, Math.round(this.livingMageAtkSum() * coeff));
    const caster =
      spawned.find((u) => u.allyKind === 'mage') ??
      this.units.find((u) => !u.dead && u.side === 'ally' && u.allyKind === 'mage');
    if (!caster) return;

    const enemies = this.units.filter((u) => !u.dead && u.side === 'enemy');
    for (const e of enemies) {
      this.dealDamage(caster, e, dmg);
      const tx = e.x + (Math.random() - 0.5) * Math.round(24 * LAYOUT_SCALE);
      const ty = e.y + (Math.random() - 0.5) * Math.round(16 * LAYOUT_SCALE);
      this.meteorAnims.push(
        spawnMeteorAnim(this.fxLayer, tx, ty, Math.round(36 * LAYOUT_SCALE), { swarm: true }),
      );
    }
    if (enemies.length === 0) {
      this.meteorAnims.push(
        spawnMeteorAnim(this.fxLayer, anchorX, anchorY, Math.round(48 * LAYOUT_SCALE), {
          swarm: false,
        }),
      );
    }
  }

  private castArcherPierceArrow(archer: TdUnit): void {
    const halfW = archer.hitRadiusPx;
    const dmg = Math.max(1, Math.round(archer.atk * TD_ARCHER_PIERCE_DMG_MULT));
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      if (e.y >= archer.y - archer.hitRadiusPx) continue;
      if (Math.abs(e.x - archer.x) > halfW) continue;
      this.dealDamage(archer, e, dmg);
    }
    this.spawnArcherPierceFx(archer);
  }

  private spawnArcherPierceFx(archer: TdUnit): void {
    const g = new Graphics();
    const w = archer.hitRadiusPx * 2;
    const topY = TD_PLAYFIELD_TOP;
    const h = archer.y - topY;
    g.rect(-w / 2, -h, w, h).fill({ color: 0x86efac, alpha: 0.35 });
    g.rect(-w / 2, -h, w, h).stroke({ width: 2, color: 0xbbf7d0, alpha: 0.85 });
    g.position.set(archer.x, archer.y);
    this.fxLayer.addChild(g);
    let t = 0;
    const max = 0.28;
    const tick = (dt: number) => {
      t += dt;
      g.alpha = Math.max(0, 1 - t / max);
      if (t >= max) {
        this.app.ticker.remove(tickFn);
        g.destroy();
      }
    };
    const tickFn = (ticker: Ticker) => tick(ticker.deltaMS / 1000);
    this.app.ticker.add(tickFn);
  }

  private castWarriorThunderStrike(warrior: TdUnit): void {
    const r = tdWarriorThunderRadiusPx();
    const dmg = Math.max(1, Math.round(warrior.atk * TD_WARRIOR_THUNDER_DMG_MULT));
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      if (this.dist(warrior, e) > r + e.hitRadiusPx) continue;
      this.dealDamage(warrior, e, dmg);
    }
    const ring = new Graphics();
    ring.circle(0, 0, r).stroke({ width: 4, color: 0xfbbf24, alpha: 0.9 });
    ring.circle(0, 0, r * 0.55).fill({ color: 0xfde047, alpha: 0.22 });
    ring.position.set(warrior.x, warrior.y);
    this.fxLayer.addChild(ring);
    let t = 0;
    const max = 0.35;
    const tickFn = (ticker: Ticker) => {
      t += ticker.deltaMS / 1000;
      ring.alpha = Math.max(0, 1 - t / max);
      if (t >= max) {
        this.app.ticker.remove(tickFn);
        ring.destroy();
      }
    };
    this.app.ticker.add(tickFn);
  }

  private castWarlockFearSpell(): void {
    const dur = tdWarlockFearDurationSec(this.classLevels.warlock ?? 0);
    const targets = this.pickWarlockFearTargets(TD_WARLOCK_FEAR_WAR_CRY_TARGETS);
    for (const t of targets) {
      t.fearT = Math.max(t.fearT ?? 0, dur);
    }
  }

  private pickWarlockFearTargets(count: number): TdUnit[] {
    const pool = this.units
      .filter((u) => !u.dead && u.side === 'enemy' && (u.fearT ?? 0) <= 0)
      .sort((a, b) => b.maxHp - a.maxHp || b.hp - a.hp);
    return pool.slice(0, count);
  }

  private castShamanBloodlustWarCry(): void {
    const { atkSpeedMult, durationSec } = tdShamanWarCryBloodlust(this.classLevels.shaman ?? 0);
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally') continue;
      u.bloodlustT = durationSec;
      u.bloodlustAtkSpeedMult = atkSpeedMult;
    }
  }

  private castDruidRoar(): void {
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally') continue;
      u.atkBuffT = TD_DRUID_ROAR_DURATION_SEC;
      u.atkBuffMult = TD_DRUID_ROAR_ATK_MULT;
    }
  }

  private makeEnemyMinionUnit(
    wave: CombatEnemyWave,
    chapter: 1 | 2 | 3,
    legacy: number,
    bookM: number,
    progMax: number,
  ): TdUnit {
    const paint = wave.type as EnemyClass;
    const mob = wave.wowMobId ? getWowMob(wave.wowMobId) : undefined;
    const def = ENEMY_DEFS[paint];
    const hitRadiusDesign = tdTableHitRadiusDesign(mob?.hitRadius ?? def.hitRadius);
    const innerR = Math.round(hitRadiusDesign * LAYOUT_SCALE);
    const x = tdRandomEnemySpawnX();
    const y = TD_ENEMY_SPAWN_LINE_Y;

    let hp: number;
    let atk: number;
    let attackSpeed: number;
    let range: number;
    let moveSpeed: number;
    let name: string;
    let skillIds: string[] = [];

    if (mob) {
      hp = scaledEnemyHp(chapter, legacy, mob.baseMaxHp, bookM, progMax);
      atk = scaledEnemyAtk(chapter, legacy, enemyCombatBaseAtkFromTable(mob.baseAtk, mob.range), bookM, progMax);
      attackSpeed = mob.attackSpeed;
      range = mob.range;
      moveSpeed = mob.moveSpeed;
      name = mob.nameCn;
      skillIds = [...(mob.skillIds ?? [])];
    } else {
      hp = scaledEnemyHp(chapter, legacy, def.baseMaxHp, bookM, progMax);
      atk = scaledEnemyAtk(chapter, legacy, def.baseAtk, bookM, progMax);
      attackSpeed = def.attackSpeed;
      range = def.range;
      moveSpeed = def.moveSpeed;
      name = def.name;
      skillIds = [...def.skillIds];
    }

    const token = createBattleEnemyToken(paint as EnemyPaintKind, innerR, {
      wowCirclePortraitUid: mob?.monsterUid,
    });
    const root = new Container();
    root.addChild(token.root);
    root.position.set(x, y);
    this.unitsLayer.addChild(root);

    const u: TdUnit = {
      id: nextUnitId++,
      side: 'enemy',
      x,
      y,
      hp,
      maxHp: hp,
      atk,
      attackInterval: attackSpeed,
      attackCd: 0,
      rangeDesign: tdTableRangeDesign(range),
      moveSpeed: tdTableMoveSpeed(moveSpeed),
      hitRadiusPx: innerR,
      dead: false,
      enemyPaint: paint as EnemyPaintKind,
      wowMobId: wave.wowMobId,
      wowCirclePortraitUid: mob?.monsterUid,
      skillIds,
      root,
      token,
      label: name,
      stunT: 0,
    };
    this.syncTokenHp(u);
    return u;
  }

  private makeBossUnit(
    wave: CombatEnemyWave,
    chapter: 1 | 2 | 3,
    legacy: number,
    bookM: number,
    progMax: number,
  ): TdUnit {
    const bc = resolveWowBookBossCombat(this.run.bookChapterId);
    const hp = scaledEnemyHp(chapter, legacy, bc.baseMaxHpTable, bookM, progMax);
    const atk = scaledEnemyAtk(chapter, legacy, bc.combatBaseAtk, bookM, progMax);
    const bossHitR = tdTableHitRadiusDesign(bc.hitRadiusDesign);
    const innerR = Math.round(bossHitR * LAYOUT_SCALE);
    const bossUid = bossUidForBookChapter(this.run.bookChapterId) ?? undefined;
    const paint: EnemyPaintKind = 'boss_farseer';
    const token = createBattleEnemyToken(paint, innerR, { wowCirclePortraitUid: bossUid });
    const x = clampTdX(GAME_WIDTH / 2);
    const y = TD_ENEMY_SPAWN_LINE_Y;
    const root = new Container();
    root.addChild(token.root);
    root.position.set(x, y);
    this.unitsLayer.addChild(root);

    const label =
      wave.wowBossDisplayName && wave.wowBossDisplayName.trim().length > 0
        ? wave.wowBossDisplayName.trim()
        : bossDisplayName(wave.bossId ?? 'white');

    const u: TdUnit = {
      id: nextUnitId++,
      side: 'enemy',
      x,
      y,
      hp,
      maxHp: hp,
      atk,
      attackInterval: bc.attackSpeed * 0.5,
      attackCd: 0,
      rangeDesign: tdTableRangeDesign(bc.range),
      moveSpeed: tdTableMoveSpeed(bc.moveSpeed),
      hitRadiusPx: innerR,
      dead: false,
      bossId: wave.bossId,
      enemyPaint: paint,
      skillIds: [...bc.skillIds],
      root,
      token,
      label,
      stunT: 0,
    };
    this.syncTokenHp(u);
    return u;
  }

  private syncTokenHp(u: TdUnit): void {
    const ratio = u.maxHp > 0 ? Math.max(0, u.hp / u.maxHp) : 0;
    const color = u.side === 'ally' ? 0x22c55e : 0xef4444;
    redrawHpRingWithShield(
      u.token.ringCur,
      u.token.ringLost,
      u.token.ringShield,
      u.token.cx,
      u.token.cy,
      u.token.ringR,
      u.token.thick,
      ratio,
      0,
      color,
    );
  }

  private weaponReachPx(u: TdUnit): number {
    return u.rangeDesign * LAYOUT_SCALE + u.hitRadiusPx * 2;
  }

  private dist(a: TdUnit, b: TdUnit): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  /** 仅在索敌圆内的最近敌方单位（圆心=自身，半径见 {@link tdAggroRadiusPx}） */
  private findTargetInAggro(attacker: TdUnit): TdUnit | null {
    const aggroR = tdAggroRadiusPx(attacker.rangeDesign, attacker.side);
    const foes = this.units.filter((u) => !u.dead && u.side !== attacker.side);
    let best: TdUnit | null = null;
    let bestD = Infinity;
    for (const f of foes) {
      const d = this.dist(attacker, f);
      if (d <= aggroR && d < bestD) {
        bestD = d;
        best = f;
      }
    }
    return best;
  }

  private moveToward(u: TdUnit, tx: number, ty: number, dt: number): void {
    const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
    const dx = tx - u.x;
    const dy = ty - u.y;
    const d = Math.hypot(dx, dy);
    if (d > 1e-3) {
      const step = spd * dt;
      const move = Math.min(step, d);
      u.x += (dx / d) * move;
      u.y += (dy / d) * move;
    }
    u.x = clampTdX(u.x);
    u.y = clampTdUnitY(u.y, u.hitRadiusPx);
    u.root.position.set(u.x, u.y);
  }

  private onTick(dt: number): void {
    if (!this.initOk || this.finished) return;
    this.battleElapsed += dt;

    this.mana = Math.min(TD_MANA_MAX, this.mana + TD_MANA_REGEN_PER_SEC * dt);
    this.redrawManaBar();
    this.refreshHandUi();
    if (this.bondToastT > 0) {
      this.bondToastT = Math.max(0, this.bondToastT - dt);
      if (this.bondToastT <= 0) this.bondToast.visible = false;
    }

    tickMeteorAnims(this.meteorAnims, dt);

    this.tickWaveSpawns(dt);
    this.simStep(dt);
    this.checkWaveAdvance(dt);

    if (this.wallHp <= 0) {
      this.endDefeat();
    }
  }

  private tickWaveSpawns(dt: number): void {
    if (!this.waveActive) return;
    this.waveSpawnTimer += dt;
    const ready: PendingSpawn[] = [];
    const keep: PendingSpawn[] = [];
    for (const p of this.pendingSpawns) {
      if (p.delaySec <= this.waveSpawnTimer) ready.push(p);
      else keep.push(p);
    }
    this.pendingSpawns = keep;
    for (const p of ready) {
      p.spawn();
    }
  }

  private checkWaveAdvance(dt: number): void {
    if (!this.waveActive) return;
    if (this.pendingSpawns.length > 0) return;
    const enemiesAlive = this.units.some((u) => !u.dead && u.side === 'enemy');
    if (enemiesAlive) {
      this.waveClearTimer = 0;
      return;
    }
    this.waveClearTimer += dt;
    if (this.waveClearTimer < 1.2) return;
    this.waveActive = false;
    this.startWave(this.waveIndex + 1);
  }

  private simStep(dt: number): void {
    for (const u of this.units) {
      if (u.dead) continue;
      if (u.side === 'ally' && u.lifespanT != null) {
        u.lifespanT = Math.max(0, u.lifespanT - dt);
        if (u.lifespanT <= 0) {
          this.killUnit(u);
          continue;
        }
      }
      if ((u.bloodlustT ?? 0) > 0) {
        u.bloodlustT = Math.max(0, (u.bloodlustT ?? 0) - dt);
      }
      if ((u.atkBuffT ?? 0) > 0) {
        u.atkBuffT = Math.max(0, (u.atkBuffT ?? 0) - dt);
      }
      if ((u.fearT ?? 0) > 0) {
        u.fearT = Math.max(0, (u.fearT ?? 0) - dt);
      }
      if (u.stunT > 0) {
        u.stunT = Math.max(0, u.stunT - dt);
        continue;
      }
      const atkSpeedMult = (u.bloodlustT ?? 0) > 0 ? (u.bloodlustAtkSpeedMult ?? 1) : 1;
      u.attackCd = Math.max(0, u.attackCd - dt * atkSpeedMult);

      if (u.side === 'enemy') {
        this.tickEnemyAi(u, dt);
      } else {
        this.tickAllyAi(u, dt);
      }
    }

    this.units = this.units.filter((u) => {
      if (!u.dead) return true;
      u.root.destroy({ children: true });
      return false;
    });
  }

  private tickEnemyAi(u: TdUnit, dt: number): void {
    if ((u.fearT ?? 0) > 0) {
      const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
      u.y -= spd * dt;
      u.y = Math.max(TD_PLAYFIELD_TOP + u.hitRadiusPx, u.y);
      u.root.position.set(u.x, u.y);
      return;
    }

    const target = this.findTargetInAggro(u);
    const reach = this.weaponReachPx(u);

    if (target) {
      if (this.dist(u, target) <= reach) {
        if (u.attackCd <= 0) {
          this.dealDamage(u, target, u.atk);
          u.attackCd = u.attackInterval;
        }
        u.root.position.set(u.x, u.y);
        return;
      }
      this.moveToward(u, target.x, target.y, dt);
      return;
    }

    const atWall = u.y + u.hitRadiusPx >= TD_WALL_LINE_Y - Math.round(12 * LAYOUT_SCALE);
    if (atWall) {
      if (u.attackCd <= 0) {
        this.wallHp = Math.max(0, this.wallHp - u.atk);
        u.attackCd = u.attackInterval;
        this.redrawWallHp();
      }
      u.root.position.set(u.x, u.y);
      return;
    }

    this.moveToward(u, u.x, TD_WALL_LINE_Y, dt);
  }

  private tickAllyAi(u: TdUnit, dt: number): void {
    const target = this.findTargetInAggro(u);
    const reach = this.weaponReachPx(u);

    if (!target) {
      const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
      u.y -= spd * dt;
      u.y = clampTdUnitY(u.y, u.hitRadiusPx);
      u.root.position.set(u.x, u.y);
      return;
    }

    if (this.dist(u, target) <= reach) {
      if (u.attackCd <= 0) {
        this.dealDamage(u, target, u.atk);
        const bf = u.bondFlags;
        if (u.allyKind === 'archer' && bf && bf.archerDoubleShotChance > 0) {
          if (Math.random() < bf.archerDoubleShotChance) {
            this.dealDamage(u, target, u.atk);
          }
        }
        u.attackCd = u.attackInterval / this.allyAttackSpeedMult(u);
      }
      u.root.position.set(u.x, u.y);
      return;
    }

    this.moveToward(u, target.x, target.y, dt);
  }

  private allyAttackSpeedMult(u: TdUnit): number {
    return (u.bloodlustT ?? 0) > 0 ? (u.bloodlustAtkSpeedMult ?? 1) : 1;
  }

  private dealDamage(attacker: TdUnit, target: TdUnit, raw: number): void {
    let dmg = raw;
    if (attacker.side === 'ally' && (attacker.atkBuffT ?? 0) > 0) {
      dmg = Math.max(1, Math.round(dmg * (attacker.atkBuffMult ?? 1)));
    }
    const bf = target.bondFlags;
    if (target.side === 'ally' && bf && bf.warriorBlockChance > 0) {
      const ranged = isRangedUnit(attacker.rangeDesign);
      if (!ranged || bf.warriorBlocksRanged) {
        if (Math.random() < bf.warriorBlockChance) {
          dmg = Math.max(1, Math.round(dmg * bf.warriorBlockRetain));
        }
      }
    }
    if (
      target.side === 'ally' &&
      target.bearForm &&
      target.allyKind === 'druid' &&
      (this.classLevels.druid ?? 0) >= 3
    ) {
      dmg = Math.max(1, Math.round(dmg * DRUID_BEAR_DAMAGE_RETAIN));
    }
    target.hp -= dmg;
    if (target.hp <= 0) {
      if (
        target.side === 'ally' &&
        (target.combatReviveLeft ?? 0) > 0 &&
        target.allyKind === 'druid'
      ) {
        target.combatReviveLeft = (target.combatReviveLeft ?? 1) - 1;
        target.hp = Math.max(1, Math.ceil(target.maxHp * 0.3));
        target.dead = false;
        this.resetAllyLifespan(target);
      } else {
        this.killUnit(target);
      }
    } else {
      this.syncTokenHp(target);
    }
  }

  private redrawWallHp(): void {
    const w = Math.round(420 * LAYOUT_SCALE);
    const h = Math.round(18 * LAYOUT_SCALE);
    const x = TD_HUD_SIDE_PAD;
    const y = TD_WALL_LINE_Y - Math.round(36 * LAYOUT_SCALE);
    const ratio = Math.max(0, Math.min(1, this.wallHp / this.wallMaxHp));
    this.wallHpGfx.clear();
    this.wallHpGfx.roundRect(x, y, w, h, h / 2).fill({ color: 0x1e293b });
    if (ratio > 0) {
      this.wallHpGfx.roundRect(x, y, w * ratio, h, h / 2).fill({ color: 0xef4444 });
    }
    this.wallHpText.text = `城墙 ${Math.ceil(this.wallHp)} / ${this.wallMaxHp}`;
  }

  private redrawWaveLabel(): void {
    const legacy = tdWaveLegacyScaleIndex(this.waveIndex);
    const progMax = getNodeProgressMaxForBookChapter(this.run.bookChapterId);
    const mult = 1 + ((progMax - 1) * legacy) / Math.max(1, 15);
    const spawnRate = tdWaveSpawnRatePerSec(this.waveIndex);
    this.waveText.text = `第 ${this.waveIndex + 1} / ${TD_WAVE_COUNT} 波 · ${spawnRate.toFixed(1)}只/秒 · 强度 ${mult.toFixed(2)}×`;
  }

  private redrawManaBar(): void {
    if (!this.manaGfx || !this.manaText) return;
    const cells = TD_MANA_MAX;
    const gap = Math.max(2, Math.round(4 * LAYOUT_SCALE));
    const barW = Math.max(1, TD_PLAYFIELD_RIGHT - TD_PLAYFIELD_LEFT);
    const cellW = Math.max(4, (barW - gap * (cells - 1)) / cells);
    const h = TD_MANA_BAR_H;
    const y = TD_MANA_BAR_TOP;
    const filled = Math.floor(this.mana);
    const cr = Math.round(4 * LAYOUT_SCALE);

    this.manaGfx.clear();
    for (let i = 0; i < cells; i++) {
      const x = TD_PLAYFIELD_LEFT + i * (cellW + gap);
      const on = i < filled;
      this.manaGfx.roundRect(x, y, cellW, h, cr).fill(on ? 0x0ea5e9 : 0x1e293b);
      this.manaGfx.roundRect(x, y, cellW, h, cr).stroke({ width: 1, color: on ? 0x38bdf8 : 0x475569 });
    }
    this.manaText.text = `蓝量 ${filled} / ${TD_MANA_MAX}`;
  }

  private endVictory(): void {
    if (this.finished) return;
    this.finished = true;
    this.run.playerHp = Math.max(0, Math.min(this.wallMaxHp, Math.ceil(this.wallHp)));
    this.onFinish({
      perfect: this.wallHp >= this.wallMaxHp,
      enemyHpRatioRemaining: 0,
      elapsed: this.battleElapsed,
    });
  }

  private endDefeat(): void {
    if (this.finished) return;
    this.finished = true;
    this.run.playerHp = 0;
    this.onFinish({
      perfect: false,
      enemyHpRatioRemaining: 1,
      elapsed: this.battleElapsed,
    });
  }
}
