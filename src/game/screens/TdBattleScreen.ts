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
import { bookChapterStrengthPercent } from '../bookChapterConfig';
import { clientToGameLogical } from '../layoutStage';
import { playButtonClickSfx, startScreenMusic, stopScreenMusic } from '../gameAudio';
import type { EnemyPaintKind, ProjectileVisualStyle } from '../battleVisuals';
import { bossDisplayName } from '../roundConfig';
import type { RunState } from '../runState';
import {
  DRUID_BEAR_DAMAGE_RETAIN,
  DRUID_CASTER_RANGE_DESIGN,
  SHAMAN_HEAL_WAVE_ATK_MULT,
  SHAMAN_LIGHTNING_BOLT_ATK_MULT,
  shamanBondHealWaveTargets,
} from '../battleBonds';
import type { FloatEntry, HitSparkBurst, MeteorAnim } from '../battleVisuals';
import {
  attachAllyBondBloodlustGlow,
  attachWarlockFearSpiralFx,
  spawnFloatNumber,
  spawnHitSparkBurst,
  spawnMeteorAnim,
  tickAllyBondBloodlustGlow,
  tickFloatEntries,
  tickHitSparkBursts,
  tickMeteorAnims,
  tickWarlockFearSpiralFx,
} from '../battleVisuals';
import {
  TD_BATTLE_DUNGEON_ID,
  TD_CLASS_POOL,
  TD_HERO_RESPAWN_SEC,
  tdTableBaseHp,
  TD_MANA_MAX,
  TD_MANA_REGEN_PER_SEC,
  TD_MANA_START,
  TD_ROSTER_LOCK_SIZE,
  TD_DEPLOY_CHANNEL_SEC,
  TD_SUMMON_MANA_COST,
  TD_SUMMON_UNIT_COUNT,
  TD_WALL_MAX_HP,
  TD_WAVE_COUNT,
  TD_WAVE_PAUSE_SEC,
  TD_WAVE_SPAWN_SEC,
  tdWaveSpawnRatePerSec,
  tdAggroRadiusPx,
  tdTableHitRadiusDesign,
  TD_AGGRO_RESCAN_SEC,
  tdTableAllyMoveSpeed,
  tdTableEnemyMoveSpeed,
  tdTableRangeDesign,
  type TdClassKind,
} from '../td/tdBattleConfig';
import {
  applyFlatHpAtkUpgrade,
  computeAllyCombatStats,
  crossedNewAdvance,
  tdAdvanceLevelDisplayText,
  tdSummonsRequiredForNextLevel,
  isRangedUnit,
  type TdBondCombatFlags,
} from '../td/tdClassLevelBonds';
import {
  formatTdRosterBondLine,
  tdRosterBondAchievedTier,
  tdRosterBondUiState,
  type TdRosterBondContext,
} from '../td/tdRosterBond';
import {
  enemyInWarriorThunderFan,
  TD_WARRIOR_THUNDER_FAN_DEG,
  tdWarriorThunderDmgMult,
  tdWarriorThunderRadiusPx,
  TD_WARRIOR_THUNDER_SLOW_MULT,
  TD_WARRIOR_THUNDER_SLOW_SEC,
  warriorShouldMegaOnSummon,
} from '../td/tdWarriorAdvance';
import {
  KNIGHT_CHARGE_COOLDOWN,
  KNIGHT_CHARGE_HIT_DIST_PX,
  KNIGHT_CHARGE_MIN_DIST_PX,
  KNIGHT_CHARGE_SPEED_MULT,
  KNIGHT_CHARGE_STUN_SEC,
  knightDeathDenyHealRatio,
  knightDeathDenyInvulnSec,
  knightHasCharge,
  knightHasChargeStun,
  knightDeathDenyCharges,
  knightShouldMegaLeadOnSummon,
  TD_KNIGHT_HOLY_STORM_DURATION_SEC,
  TD_KNIGHT_HOLY_STORM_TICK_SEC,
  tdKnightHolyStormDmgRatio,
  tdKnightHolyStormRadiusPx,
} from '../td/tdKnightAdvance';
import {
  tdDeployDepthBonusStrength,
  tdDeployDepthIncomingMult,
  tdDeployDepthLineY,
  tdDeployDepthOutgoingMult,
} from '../td/tdDeployDepthBuff';
import {
  TD_MAGE_BLINK_CD_SEC,
  TD_MAGE_BLINK_MAX_DESIGN,
  TD_MAGE_SPLASH_DMG_RATIO,
  mageShouldMegaOnSummon,
} from '../td/tdMageAdvance';
import { spawnBlinkAfterimage } from '../genericSkillFx';
import {
  TD_ARCHER_FOCUS_DMG_PER_STACK,
  TD_ARCHER_KITE_MIN_RANGE_RATIO,
  archerShouldMegaOnSummon,
  tdArcherPierceDmgMult,
} from '../td/tdArcherAdvance';
import {
  clampTdUnitY,
  clampTdX,
  TD_CARD_PANEL_H,
  TD_CARD_PANEL_TOP,
  TD_ENEMY_SPAWN_LINE_Y,
  TD_HUD_TOP,
  TD_BOND_STRIP_PAD,
  TD_HUD_SIDE_PAD,
  TD_PLAYFIELD_TOP,
  TD_MANA_BAR_H,
  TD_MANA_BAR_TOP,
  TD_PLAYFIELD_LEFT,
  TD_PLAYFIELD_RIGHT,
  TD_HERO_RAIL_CENTER_X,
  TD_HERO_RAIL_LEFT,
  TD_HERO_RAIL_PAD,
  TD_HERO_RAIL_W,
  TD_WALL_LINE_Y,
  tdHeroPatrolY,
  tdHeroRecallY,
  tdHeroSpawnXY,
  classHasWarCryDragRadiusPreview,
  tdAllyDeployRangeDesign,
  tdDeployZoneTopY,
  tdRandomEnemySpawnX,
  tdResolveDeployPoint,
  tdSummonTrianglePositions,
  tdUnitTokenCenterXY,
} from '../td/tdBattleLayout';
import {
  spawnTdProjectile,
  tdDragPreviewTokenDiameter,
  tdProjectileMuzzleXY,
  tdProjectileStyleFor,
  tdUnitUsesProjectileAttack,
  tickTdProjectiles,
  type TdProjectile,
} from '../td/tdBattleProjectiles';
import {
  armArcherSnareTrap,
  heroBonusCritForId,
  heroRangeBonus,
  heroStatMultForId,
  onTdHeroAllyHitEnemy,
  tickPriestBondHeal,
  tickTdHeroCombat,
  type TdHeroCombatHost,
} from '../td/tdHeroCombat';
import { gsCombatStatMult } from '../gearCombatBonus';
import { sumEquippedGearGs } from '../playerGearStorage';
import {
  getHeroDef,
  heroStarStatMult,
  isArcherSnareTrapHero,
  type HeroId,
} from '../heroRegistry';
import { getDeployedHeroIds, loadHeroMeta, maxHeroDeploySlots } from '../heroMetaStorage';
import {
  allyBasicSkillDesc,
  advanceLevelDisplayColor,
  advanceTierAccentColor,
  advanceTierActive,
  advanceTierFullDesc,
  ADVANCE_TIER_THRESHOLDS,
  highestAdvanceTierAtLevel,
} from '../bondCopy';
import { createStyledGameButton } from '../ui/gameButtons';
import { drawGoldenSolidPanel, GOLDEN_PANEL_ACCENT, GOLDEN_PANEL_BODY, GOLDEN_PANEL_MUTED } from '../ui/goldenSolidPanel';
import {
  TD_DRUID_ROAR_ATK_MULT,
  TD_DRUID_ROAR_DURATION_SEC,
  TD_WARLOCK_FEAR_WAR_CRY_TARGETS,
  classHasWarCry,
  TD_MAGE_WAR_CRY_WINDUP_SEC,
  TD_PRIEST_PRAYER_CHANNEL_SEC,
  tdMageWarCryDmgMult,
  tdMageWarCryRadiusPx,
  tdPriestPrayerHealAmount,
  tdPriestPrayerRadiusPx,
  tdShamanWarCryBloodlust,
  tdWarlockFearDurationSec,
  TD_ASSASSIN_AMBUSH_BODY_ALPHA,
  TD_ASSASSIN_AMBUSH_DMG_MULT,
  tdAssassinAmbushDurationSec,
  tdAssassinAmbushReachPx,
} from '../td/tdWarCries';
import { INTRA_CHAPTER_LEGACY_INDEX_MAX } from '../gearItems';
import { planTdWave, tdWaveLegacyScaleIndex, type TdWavePlan } from '../td/tdWavePlanner';
import {
  tdScaledEnemyAtk,
  tdScaledEnemyHp,
  tdWaveStatMult,
} from '../td/tdChapterBattleConfig';
import {
  TD_ALLY_GROUND_WARN,
  TdGroundCircleWarnFx,
} from '../td/tdGroundCircleWarn';
import type { PendingDeployWarCry } from '../td/tdDeployWarCryQueue';
import {
  type GaleArrowFx,
  type ScreenShakePulse,
  type ThunderClapFx,
  spawnGaleArrowFx,
  spawnThunderClapFx,
  startScreenShake,
  tickGaleArrowFx,
  tickScreenShake,
  tickThunderClapFx,
  beginAttackLungeToward,
  destroyPriestPrayerAuraFx,
  spawnPriestPrayerAuraFx,
  tickPriestPrayerAuraFx,
  tickTokenAttackLunge,
  type PriestPrayerAuraFx,
  type HolyStormFx,
  destroyHolyStormFx,
  spawnHolyStormFx,
  tickHolyStormFx,
} from '../td/tdBattleSkillFx';
import type { AllyClass, BattleOutcome, BossId, EnemyClass } from '../types';
import {
  ALLY_DEFS,
  ENEMY_DEFS,
  enemyCombatBaseAtkFromTable,
} from '../unitDefs';
import {
  createBattleAllyToken,
  createBattleEnemyToken,
  createBattleHeroToken,
  createDraftAllyToken,
  createDraftHeroToken,
  clearTokenDeployChannel,
  redrawHpRingWithShield,
  redrawTokenDeployChannel,
  swapHeroTokenPortrait,
  type BattleTokenParts,
} from '../unitCircleTokens';
import { attachScreenDebugLabel } from '../ui/screenDebugLabel';
import { spawnFloatingGameTip } from '../ui/floatingGameTip';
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
  /** 战士雷霆一击：移速与攻速降低 */
  thunderSlowT?: number;
  archerFocusStacks?: number;
  archerFocusTargetId?: number;
  archerAttackCount?: number;
  mageBlinkCdRem?: number;
  atkBuffT?: number;
  atkBuffMult?: number;
  baseMaxHp?: number;
  baseAtk?: number;
  baseHitRadiusDesign?: number;
  bondFlags?: TdBondCombatFlags;
  bearForm?: boolean;
  bloodlustT?: number;
  bloodlustAtkSpeedMult?: number;
  bloodlustGlow?: Container;
  bloodlustGlowPhase?: number;
  fearSpiralFx?: Container;
  fearSpiralPhase?: number;
  combatReviveLeft?: number;
  /** 拖拽落点 Y（战吼落点参考；出兵仍在城墙线） */
  deployIntentY?: number;
  /** 刚召唤时保持站位、不向上游走（秒） */
  deployHoldT?: number;
  /** 圆盘内部署扇形读条剩余（秒） */
  deployChannelRem?: number;
  /** 当前锁定的索敌目标；被打断或目标死亡后清空并重新扫描 */
  aggroTargetId?: number;
  aggroScanCd?: number;
  /** 敌方已开始攻墙后不再切换索敌，只打城墙 */
  enemyWallLocked?: boolean;
  /** 法师战吼：召唤流星蓄力 */
  mageWarCryChannel?: {
    tx: number;
    ty: number;
    radiusPx: number;
    dmg: number;
    warn: TdGroundCircleWarnFx;
    cancelled: boolean;
  };
  /** 牧师战吼：治疗祷言引导 */
  priestPrayerChannel?: {
    radiusPx: number;
    elapsed: number;
    healTickAccum: number;
    cancelled: boolean;
    aura: PriestPrayerAuraFx;
  };
  /** 刺客战吼：伺机待发 */
  assassinAmbush?: {
    elapsed: number;
    durationSec: number;
  };
  /** 我方剩余存活时间（秒）；归零则死亡（英雄无此项） */
  lifespanT?: number;
  heroId?: HeroId;
  isHero?: boolean;
  heroDeploySlot?: number;
  shield?: number;
  bonusCrit?: number;
  knightState?: 'fight' | 'charge';
  knightCooldown?: number;
  knightChargeTargetId?: number;
  knightDeathDenyLeft?: number;
  knightInvulnT?: number;
  knightHolyStorm?: {
    rem: number;
    tickAcc: number;
    radiusPx: number;
    dmg: number;
    fx: HolyStormFx;
  };
  heroArcaneCdRem?: number;
  heroArcaneChannel?: { targetId: number; t: number; boltsFired: number };
  heroShelterCdRem?: number;
  heroHolySanctionCdRem?: number;
  mulanWhirlwindProcLockT?: number;
  atkLungeT?: number;
  atkLungeDx?: number;
  atkLungeDy?: number;
  tokenLetterBaseY?: number;
  snareTrapBuff?: { armedRemainSec: number; activeRemainSec: number; stunUsed?: boolean };
  /** 萨满：治疗波 / 闪电箭交替 */
  shamanAbilityPhase?: 'heal' | 'bolt';
  shamanAbilityCd?: number;
  /** 英雄水平巡逻方向 */
  heroPatrolDir?: 1 | -1;
};

type HeroRailSlotUi = {
  heroId: HeroId;
  deploySlot: number;
  unitId: number | null;
  respawnT: number;
  root: Container;
  hpBar: Graphics;
  respawnBar: Graphics;
  respawnLabel: Text;
  portrait: Container;
};

type CardSlotUi = {
  root: Container;
  draw: (ready: boolean) => void;
  kind: TdClassKind;
  title: Text;
  levelText: Text;
};

const BOND_RAIL_BUMP_SEC = 0.38;
/** 左侧等级条：头像直径与行间距（自顶向下紧凑排列） */
const BOND_RAIL_AVATAR_D = Math.round(44 * LAYOUT_SCALE);
const BOND_RAIL_ROW_GAP = Math.round(6 * LAYOUT_SCALE);

type ClassRailUi = {
  kind: TdClassKind;
  row: Container;
  tokenWrap: Container;
  tierRing: Graphics;
  levelText: Text;
  avatarD: number;
  bumpT: number;
};

type BondDetailOverlayUi = {
  root: Container;
  kind: TdClassKind;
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
  private readonly floatLayer = new Container();
  private readonly floatEntries: FloatEntry[] = [];
  private readonly uiRoot = new Container();
  private readonly hud = new Container();
  private readonly bottomUi = new Container();
  private readonly bondStrip = new Container();
  private readonly heroRail = new Container();
  private readonly heroRailSlots: HeroRailSlotUi[] = [];
  private readonly dragLayer = new Container();
  private dragSummon: {
    kind: TdClassKind;
    slotIndex: number;
    pointerId: number;
    /** 战斗区内 3 人部署虚影 */
    previewRoot: Container;
    previewTokens: Container[];
    lastPointer: { x: number; y: number } | null;
    /** 战士/牧师拖拽：部署域 + 战吼预警圆 */
    dragOverlay?: Container;
    deployZoneGfx?: Graphics;
    warCryRadiusGfx?: Graphics;
    /** 量化后的预览缓存键，避免 pointermove 重复重绘 */
    lastPreviewKey?: string;
    lastAffordable?: boolean;
  } | null = null;
  private boundDragMove: ((e: PointerEvent) => void) | null = null;
  private boundDragUp: ((e: PointerEvent) => void) | null = null;

  private units: TdUnit[] = [];
  private wallHp = TD_WALL_MAX_HP;
  private readonly wallMaxHp = TD_WALL_MAX_HP;
  private mana = TD_MANA_START;
  private readonly classLevels = {} as Record<TdClassKind, number>;
  /** 当前阶累计召唤次数（未满则未升阶；升阶后清零） */
  private readonly classLevelPicks = {} as Record<TdClassKind, number>;
  /** 本场已召唤过的不同职业；满 {@link TD_ROSTER_LOCK_SIZE} 后手牌只从此列表抽 */
  private readonly rosterKinds: TdClassKind[] = [];
  private currentHand: TdClassKind[] = [];
  private initOk = false;
  private readonly cardSlots: CardSlotUi[] = [];
  private rosterBondText!: Text;
  private readonly classRails: ClassRailUi[] = [];
  private waveIndex = 0;
  private waveSpawnTimer = 0;
  private waveActive = false;
  private waveClearTimer = 0;
  private pendingSpawns: PendingSpawn[] = [];
  private battleElapsed = 0;
  private finished = false;
  private battlePaused = false;
  private bondDetailOverlay: BondDetailOverlayUi | null = null;

  private wallHpGfx!: Graphics;
  private wallHpText!: Text;
  private waveText!: Text;
  private panelGfx!: Graphics;
  private manaGfx!: Graphics;
  private manaText!: Text;
  private advanceToast!: Text;
  private advanceToastT = 0;
  private readonly meteorAnims: MeteorAnim[] = [];
  private readonly pendingDeployWarCries: PendingDeployWarCry[] = [];
  private readonly thunderClapFx: ThunderClapFx[] = [];
  private readonly galeArrowFx: GaleArrowFx[] = [];
  private readonly projectiles: TdProjectile[] = [];
  private readonly hitSparks: HitSparkBurst[] = [];
  private screenShake: ScreenShakePulse | null = null;
  private manaBarFilled = -1;
  private handCardsAffordable: boolean | null = null;

  private tickerBound: ((t: Ticker) => void) | null = null;

  constructor(app: Application, run: RunState, onFinish: (outcome: BattleOutcome) => void) {
    super();
    this.sortableChildren = true;
    this.app = app;
    this.run = run;
    this.onFinish = onFinish;

    for (const k of TD_CLASS_POOL) {
      this.classLevels[k] = 0;
      this.classLevelPicks[k] = 0;
    }
    this.currentHand = this.rollHand();

    attachScreenDebugLabel(this, 'TdBattleScreen');
    try {
      this.buildScene();
      this.spawnInitialHeroes();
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
    this.floatLayer.zIndex = 5;
    this.world.addChild(this.floatLayer);
    this.world.sortableChildren = true;

    const wallLine = new Graphics();
    wallLine
      .moveTo(TD_PLAYFIELD_LEFT, TD_WALL_LINE_Y)
      .lineTo(TD_PLAYFIELD_RIGHT, TD_WALL_LINE_Y)
      .stroke({ width: Math.max(3, Math.round(4 * LAYOUT_SCALE)), color: 0xfbbf24, alpha: 0.95 });
    this.world.addChild(wallLine);

    const obsY = tdDeployDepthLineY();
    const obsLine = new Graphics();
    const dashLen = Math.max(8, Math.round(14 * LAYOUT_SCALE));
    const gap = Math.max(6, Math.round(10 * LAYOUT_SCALE));
    for (let x = TD_PLAYFIELD_LEFT; x < TD_PLAYFIELD_RIGHT; x += dashLen + gap) {
      const x1 = Math.min(x + dashLen, TD_PLAYFIELD_RIGHT);
      obsLine.moveTo(x, obsY).lineTo(x1, obsY);
    }
    obsLine.stroke({
      width: Math.max(2, Math.round(2.5 * LAYOUT_SCALE)),
      color: 0x93c5fd,
      alpha: 0.75,
    });
    this.world.addChild(obsLine);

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
    this.advanceToast = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(20 * LAYOUT_SCALE),
        fill: 0xfbbf24,
        fontWeight: '800',
        stroke: { color: 0x451a03, width: Math.max(2, Math.round(2 * LAYOUT_SCALE)) },
        wordWrap: true,
        wordWrapWidth: Math.round(560 * LAYOUT_SCALE),
        align: 'center',
      },
    });
    this.advanceToast.anchor.set(0.5, 1);
    this.advanceToast.visible = false;
    this.hud.addChild(this.advanceToast);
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
    this.bottomUi.addChild(this.manaGfx);
    this.bottomUi.addChild(this.manaText);
    this.layoutBottomHudTexts();
    this.layoutAdvanceToast();

    this.uiRoot.sortableChildren = true;
    this.uiRoot.zIndex = 10;
    this.uiRoot.addChild(this.hud);
    this.uiRoot.addChild(this.bottomUi);
    this.buildHeroRail();
    this.uiRoot.addChild(this.heroRail);
    this.addChild(this.uiRoot);

    this.dragLayer.zIndex = 20;
    this.dragLayer.eventMode = 'none';
    this.addChild(this.dragLayer);

    this.redrawDeployPanel();
    this.redrawWallHp();
    this.redrawWaveLabel();
    this.redrawManaBar();
    this.manaBarFilled = Math.floor(this.mana);
    this.refreshHandUi();
    this.syncBondStrip();

    this.on('destroyed', () => {
      this.closeBondDetail();
      this.endDragSummon(false);
      stopScreenMusic();
      if (this.tickerBound) this.app.ticker.remove(this.tickerBound);
    });
  }

  private buildHeroRail(): void {
    this.heroRail.removeChildren();
    this.heroRailSlots.length = 0;
    this.heroRail.zIndex = 11;

    const railBg = new Graphics();
    const railH = TD_WALL_LINE_Y - TD_PLAYFIELD_TOP;
    railBg
      .rect(TD_HERO_RAIL_LEFT, TD_PLAYFIELD_TOP, TD_HERO_RAIL_W, railH)
      .fill({ color: 0x0f172a, alpha: 0.88 });
    railBg
      .rect(TD_HERO_RAIL_LEFT, TD_PLAYFIELD_TOP, TD_HERO_RAIL_W, railH)
      .stroke({ width: 2, color: 0x334155 });
    this.heroRail.addChild(railBg);

    const cap = maxHeroDeploySlots();
    const deployed = getDeployedHeroIds();
    const slotH = railH / Math.max(1, cap);

    for (let s = 0; s < cap; s++) {
      const hid = deployed[s];
      if (!hid) continue;
      const def = getHeroDef(hid);
      if (!def) continue;

      const rowTop = TD_PLAYFIELD_TOP + s * slotH + TD_HERO_RAIL_PAD;
      const avatarD = Math.min(Math.round(52 * LAYOUT_SCALE), Math.round(slotH - TD_HERO_RAIL_PAD * 2));
      const root = new Container();
      root.position.set(TD_HERO_RAIL_CENTER_X - avatarD / 2, rowTop);

      const portrait = createDraftHeroToken(hid, def.allyClass, avatarD);
      root.addChild(portrait);

      const hpBar = new Graphics();
      hpBar.position.set(0, avatarD + Math.round(4 * LAYOUT_SCALE));
      root.addChild(hpBar);

      const respawnBar = new Graphics();
      respawnBar.position.set(0, avatarD + Math.round(4 * LAYOUT_SCALE));
      respawnBar.visible = false;
      root.addChild(respawnBar);

      const respawnLabel = new Text({
        text: '',
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(14 * LAYOUT_SCALE),
          fill: 0x94a3b8,
          fontWeight: '700',
        },
      });
      respawnLabel.anchor.set(0.5, 0);
      respawnLabel.position.set(avatarD / 2, avatarD + Math.round(16 * LAYOUT_SCALE));
      respawnLabel.visible = false;
      root.addChild(respawnLabel);

      this.heroRail.addChild(root);
      this.heroRailSlots.push({
        heroId: hid,
        deploySlot: s,
        unitId: null,
        respawnT: 0,
        root,
        hpBar,
        respawnBar,
        respawnLabel,
        portrait,
      });
    }
  }

  private spawnInitialHeroes(): void {
    for (const slot of this.heroRailSlots) {
      this.spawnHeroInSlot(slot, { triggerWarCry: false });
    }
    this.refreshAllHeroBattlePortraits();
  }

  /** 英雄立绘可能在进战后才预加载完成，刷新战场代币圆盘 */
  private refreshAllHeroBattlePortraits(): void {
    for (const u of this.units) {
      if (!u.isHero || !u.heroId || !u.allyKind) continue;
      swapHeroTokenPortrait(u.token, u.hitRadiusPx, u.heroId, u.allyKind, false);
    }
  }

  private spawnHeroInSlot(slot: HeroRailSlotUi, opts: { triggerWarCry: boolean }): void {
    if (slot.respawnT > 0) return;
    const existing = slot.unitId != null ? this.units.find((u) => u.id === slot.unitId) : null;
    if (existing && !existing.dead) return;

    const hid = slot.heroId;
    const def = getHeroDef(hid);
    if (!def) return;

    const kind = def.allyClass as TdClassKind;
    this.registerRosterKind(kind);
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);
    const { x, y } = tdHeroSpawnXY(slot.deploySlot, innerR);
    const u = this.makeHeroUnit(hid, kind, x, y, slot.deploySlot);
    this.units.push(u);
    slot.unitId = u.id;
    slot.respawnT = 0;
    this.setHeroRailPortraitDim(slot, false);
    this.syncHeroRailSlot(slot);

    if (opts.triggerWarCry && classHasWarCry(kind)) {
      this.castWarCry(kind, x, y, [u]);
    }
    if (isArcherSnareTrapHero(hid)) {
      armArcherSnareTrap(u);
    }
  }

  private setHeroRailPortraitDim(slot: HeroRailSlotUi, dim: boolean): void {
    slot.portrait.alpha = dim ? 0.35 : 1;
  }

  private syncHeroRailSlot(slot: HeroRailSlotUi): void {
    const u = slot.unitId != null ? this.units.find((x) => x.id === slot.unitId) : null;
    const barW = Math.round(52 * LAYOUT_SCALE);
    const barH = Math.round(8 * LAYOUT_SCALE);

    if (slot.respawnT > 0) {
      slot.hpBar.visible = false;
      slot.respawnBar.visible = true;
      slot.respawnLabel.visible = true;
      const ratio = 1 - slot.respawnT / TD_HERO_RESPAWN_SEC;
      slot.respawnBar.clear();
      slot.respawnBar.roundRect(0, 0, barW, barH, barH / 2).fill(0x1e293b);
      slot.respawnBar.roundRect(0, 0, barW * ratio, barH, barH / 2).fill(0x38bdf8);
      slot.respawnLabel.text = `复活 ${Math.ceil(slot.respawnT)}s`;
      return;
    }

    slot.respawnBar.visible = false;
    slot.respawnLabel.visible = false;
    slot.hpBar.visible = true;
    slot.hpBar.clear();
    if (!u || u.dead) {
      slot.hpBar.roundRect(0, 0, barW, barH, barH / 2).fill(0x334155);
      return;
    }
    const ratio = u.maxHp > 0 ? Math.max(0, u.hp / u.maxHp) : 0;
    slot.hpBar.roundRect(0, 0, barW, barH, barH / 2).fill(0x1e293b);
    if (ratio > 0) {
      slot.hpBar.roundRect(0, 0, barW * ratio, barH, barH / 2).fill(0x22c55e);
    }
  }

  private onHeroUnitDied(slot: HeroRailSlotUi): void {
    slot.unitId = null;
    slot.respawnT = TD_HERO_RESPAWN_SEC;
    this.setHeroRailPortraitDim(slot, true);
    this.syncHeroRailSlot(slot);
  }

  private tickHeroRespawns(dt: number): void {
    for (const slot of this.heroRailSlots) {
      if (slot.respawnT <= 0) continue;
      slot.respawnT = Math.max(0, slot.respawnT - dt);
      this.syncHeroRailSlot(slot);
      if (slot.respawnT <= 0) {
        this.spawnHeroInSlot(slot, { triggerWarCry: true });
      }
    }
  }

  private tdGearStatMult(): number {
    return gsCombatStatMult(sumEquippedGearGs());
  }

  private makeHeroUnit(
    heroId: HeroId,
    kind: TdClassKind,
    x: number,
    y: number,
    deploySlot: number,
  ): TdUnit {
    const hd = getHeroDef(heroId)!;
    const meta = loadHeroMeta();
    const stars = meta.heroes[heroId]?.stars ?? 1;
    const starM = heroStarStatMult(stars);
    const gearM = this.tdGearStatMult();
    const idMult = heroStatMultForId(heroId);
    const lv = Math.max(1, this.classLevels[kind]);
    const hitRadiusDesign = tdTableHitRadiusDesign(hd.hitRadius);
    const tableHp = tdTableBaseHp(hd.maxHp);
    const stats = computeAllyCombatStats(
      kind,
      { ...this.classLevels, [kind]: lv },
      tableHp,
      hd.atk,
      hitRadiusDesign,
      false,
      this.rosterBondCtx(),
    );
    let maxHp = Math.max(
      1,
      Math.round(stats.maxHp * starM * gearM * idMult.hpMult),
    );
    let atk = Math.max(1, Math.round(stats.atk * starM * gearM * idMult.atkMult));
    const rangeDesign = tdTableRangeDesign(heroRangeBonus(heroId, hd.range));
    const innerR = stats.hitRadiusPx;
    const token = createBattleHeroToken(heroId, kind, innerR);
    const root = new Container();
    root.addChild(token.root);
    root.position.set(x, y);
    this.unitsLayer.addChild(root);

    const u: TdUnit = {
      id: nextUnitId++,
      side: 'ally',
      x,
      y,
      hp: maxHp,
      maxHp,
      atk,
      attackInterval: hd.attackSpeed,
      attackCd: 0,
      rangeDesign,
      moveSpeed: tdTableAllyMoveSpeed(hd.moveSpeed),
      hitRadiusPx: innerR,
      dead: false,
      allyKind: kind,
      skillIds: [],
      root,
      token,
      label: hd.name,
      stunT: 0,
      baseMaxHp: tableHp,
      baseAtk: hd.atk,
      baseHitRadiusDesign: hitRadiusDesign,
      bondFlags: stats.flags,
      heroId,
      isHero: true,
      heroDeploySlot: deploySlot,
      bonusCrit: heroBonusCritForId(heroId),
      knightState: kind === 'knight' ? 'fight' : undefined,
      shield: 0,
      aggroScanCd: 0,
    };
    this.syncTokenHp(u);
    this.captureTokenLetterBase(u);
    return u;
  }

  private heroCombatHost(): TdHeroCombatHost {
    const u = this.units;
    return {
      app: this.app,
      fxLayer: this.fxLayer,
      classLevels: this.classLevels,
      units: u as import('../td/tdHeroCombat').TdHeroCombatUnit[],
      dealDamage: (a, t, raw, opts) =>
        this.dealDamage(a as TdUnit, t as TdUnit, raw, opts as { attackLunge?: boolean } | undefined),
      applyHeal: (t, amt) => this.applyHeal(t as TdUnit, amt),
      grantShield: (t, amt) => this.grantShield(t as TdUnit, amt),
      findTargetInAggro: (a) => this.findTargetInAggro(a as TdUnit),
      dist: (a, b) => this.dist(a as TdUnit, b as TdUnit),
      weaponReachPx: (x) => this.weaponReachPx(x as TdUnit),
      syncTokenHp: (x) => this.syncTokenHp(x as TdUnit),
      livingEnemies: () => u.filter((x) => !x.dead && x.side === 'enemy'),
      livingAllies: () => u.filter((x) => !x.dead && x.side === 'ally'),
    };
  }

  private applyHeal(target: TdUnit, amount: number): void {
    if (target.dead) return;
    const hp0 = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + Math.max(1, Math.round(amount)));
    const healed = target.hp - hp0;
    if (healed > 0) this.spawnUnitFloat(target, `+${healed}`, 'heal');
    this.syncTokenHp(target);
  }

  private grantShield(target: TdUnit, amount: number): void {
    if (target.dead) return;
    const sh0 = target.shield ?? 0;
    target.shield = Math.min(target.maxHp, sh0 + Math.max(0, Math.round(amount)));
    const gained = (target.shield ?? 0) - sh0;
    if (gained > 0) this.spawnUnitFloat(target, `+${gained}`, 'shield', 1);
    this.syncTokenHp(target);
  }

  private floatAnchorY(u: TdUnit): number {
    return u.y - u.hitRadiusPx - Math.round(6 * LAYOUT_SCALE);
  }

  private spawnUnitFloat(
    u: TdUnit,
    text: string,
    kind: 'damage' | 'crit' | 'magic' | 'heal' | 'block' | 'buff' | 'shield',
    stackIndex = 0,
  ): void {
    const xOff = stackIndex * Math.round(14 * LAYOUT_SCALE);
    const yOff = stackIndex * Math.round(10 * LAYOUT_SCALE);
    this.floatEntries.push(
      spawnFloatNumber(this.floatLayer, u.x + xOff, this.floatAnchorY(u) - yOff, text, kind),
    );
  }

  private spawnWallDamageFloat(x: number, amount: number): void {
    if (amount <= 0) return;
    const wx = clampTdX(x);
    const wy = TD_WALL_LINE_Y - Math.round(14 * LAYOUT_SCALE);
    this.floatEntries.push(
      spawnFloatNumber(this.floatLayer, wx, wy, `-${amount}`, 'damage'),
    );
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
  private syncBondStrip(): void {
    const kinds = this.rosterKinds.filter((k) => this.classLevels[k] > 0);
    this.bondStrip.visible = kinds.length > 0;

    for (let i = this.classRails.length - 1; i >= 0; i--) {
      const rail = this.classRails[i]!;
      if (!kinds.includes(rail.kind)) {
        rail.row.destroy({ children: true });
        this.classRails.splice(i, 1);
      }
    }

    if (kinds.length === 0) return;

    const avatarD = BOND_RAIL_AVATAR_D;
    const rowStride = avatarD + BOND_RAIL_ROW_GAP;

    for (let i = 0; i < kinds.length; i++) {
      const kind = kinds[i]!;
      let rail = this.classRails.find((r) => r.kind === kind);
      if (!rail) {
        rail = this.createBondRailRow(kind, avatarD);
        this.classRails.push(rail);
        this.bondStrip.addChild(rail.row);
      }
      rail.row.position.set(TD_PLAYFIELD_LEFT + TD_BOND_STRIP_PAD, TD_PLAYFIELD_TOP + i * rowStride);
      this.updateBondRailDisplay(rail);
    }
  }

  private createBondRailRow(kind: TdClassKind, avatarD: number): ClassRailUi {
    const row = new Container();
    const innerR = avatarD / 2;
    const tokenWrap = new Container();
    tokenWrap.pivot.set(innerR, innerR);

    const tierRing = new Graphics();
    tokenWrap.addChild(tierRing);

    const token = createDraftAllyToken(kind, avatarD);
    token.eventMode = 'none';
    // 立绘圆心在 (0,-innerR)，进阶环圆心在 (innerR,innerR)，对齐到框心
    token.position.set(innerR, innerR * 2);
    tokenWrap.addChild(token);

    const levelText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
        fontSize: Math.round(18 * LAYOUT_SCALE),
        fill: 0xffffff,
        fontWeight: '900',
      },
    });
    levelText.anchor.set(0, 0.5);

    row.addChild(tokenWrap);
    row.addChild(levelText);

    const openDetail = () => this.openBondDetail(kind);
    const bindTap = (node: Container): void => {
      node.eventMode = 'static';
      node.cursor = 'pointer';
      node.on('pointertap', (e) => {
        e.stopPropagation();
        openDetail();
      });
    };
    bindTap(tokenWrap);
    bindTap(levelText);

    return { kind, row, tokenWrap, tierRing, levelText, avatarD, bumpT: 0 };
  }

  private layoutBondRailRow(rail: ClassRailUi): void {
    const innerR = rail.avatarD / 2;
    rail.tokenWrap.position.set(innerR, innerR);
    rail.levelText.position.set(rail.avatarD + Math.round(4 * LAYOUT_SCALE), innerR);
    this.redrawBondTierRing(rail);
  }

  private redrawBondTierRing(rail: ClassRailUi): void {
    const lv = this.classLevels[rail.kind];
    const tier = highestAdvanceTierAtLevel(lv);
    const innerR = rail.avatarD / 2;
    const g = rail.tierRing;
    g.clear();
    if (lv < 1) return;
    const color =
      lv <= 2 ? advanceLevelDisplayColor(lv) : tier ? advanceTierAccentColor(tier) : null;
    if (color == null) return;
    const sw = Math.max(2, Math.round(3 * LAYOUT_SCALE));
    const ringR = innerR + Math.round(4 * LAYOUT_SCALE);
    g.circle(innerR, innerR, ringR).stroke({ width: sw, color, alpha: 0.95 });
    g.circle(innerR, innerR, ringR + sw).stroke({ width: sw, color, alpha: 0.28 });
  }

  private classLevelLabel(kind: TdClassKind): string {
    return tdAdvanceLevelDisplayText(this.classLevels[kind] ?? 0, this.classLevelPicks[kind] ?? 0);
  }

  private updateBondRailDisplay(rail: ClassRailUi): void {
    const lv = this.classLevels[rail.kind];
    rail.levelText.text = this.classLevelLabel(rail.kind);
    rail.levelText.style.fill = advanceLevelDisplayColor(lv);
    this.layoutBondRailRow(rail);
  }

  private bumpBondRailAvatar(kind: TdClassKind): void {
    const rail = this.classRails.find((r) => r.kind === kind);
    if (rail) rail.bumpT = BOND_RAIL_BUMP_SEC;
  }

  private tickBondRailAnimations(dt: number): void {
    for (const rail of this.classRails) {
      if (rail.bumpT <= 0) {
        rail.tokenWrap.scale.set(1);
        continue;
      }
      rail.bumpT = Math.max(0, rail.bumpT - dt);
      const t = 1 - rail.bumpT / BOND_RAIL_BUMP_SEC;
      const scale = 1 + 0.2 * Math.sin(t * Math.PI);
      rail.tokenWrap.scale.set(scale);
    }
  }

  private openBondDetail(kind: TdClassKind): void {
    if (this.finished || this.bondDetailOverlay) return;
    this.battlePaused = true;

    const root = new Container();
    root.zIndex = 50_000;
    root.eventMode = 'static';

    const dim = new Graphics();
    dim.rect(0, 0, GAME_WIDTH, GAME_HEIGHT).fill({ color: 0x020617, alpha: 0.72 });
    dim.eventMode = 'static';
    dim.on('pointertap', () => this.closeBondDetail());
    root.addChild(dim);

    const pw = Math.min(Math.round(620 * LAYOUT_SCALE), GAME_WIDTH - Math.round(48 * LAYOUT_SCALE));
    const ph = Math.min(Math.round(720 * LAYOUT_SCALE), GAME_HEIGHT - Math.round(80 * LAYOUT_SCALE));
    const px = (GAME_WIDTH - pw) / 2;
    const py = (GAME_HEIGHT - ph) / 2;

    const plate = new Graphics();
    const frame = new Graphics();
    drawGoldenSolidPanel(plate, frame, pw, ph, LAYOUT_SCALE);
    plate.position.set(px, py);
    frame.position.set(px, py);
    plate.eventMode = 'static';
    plate.on('pointertap', (e) => e.stopPropagation());
    root.addChild(plate);
    root.addChild(frame);

    const pad = Math.round(24 * LAYOUT_SCALE);
    const innerW = pw - pad * 2;
    let y = py + pad;
    const fontFamily = 'system-ui, Segoe UI, Roboto, "Microsoft YaHei", sans-serif';
    const titleFs = Math.round(26 * LAYOUT_SCALE);
    const bodyFs = Math.round(18 * LAYOUT_SCALE);
    const lv = this.classLevels[kind];
    const def = ALLY_DEFS[kind];
    const stats = computeAllyCombatStats(
      kind,
      this.classLevels,
      tdTableBaseHp(def.maxHp),
      def.atk,
      def.hitRadius,
      false,
      this.rosterBondCtx(),
    );

    const title = new Text({
      text: `${def.name} · ${this.classLevelLabel(kind)}`,
      style: { fontFamily, fontSize: titleFs, fill: GOLDEN_PANEL_ACCENT, fontWeight: '800' },
    });
    title.position.set(px + pad, y);
    root.addChild(title);
    y += title.height + Math.round(12 * LAYOUT_SCALE);

    const statLine = new Text({
      text: `生命 ${stats.maxHp}　攻击 ${stats.atk}`,
      style: { fontFamily, fontSize: bodyFs, fill: GOLDEN_PANEL_BODY, fontWeight: '600' },
    });
    statLine.position.set(px + pad, y);
    root.addChild(statLine);
    y += statLine.height + Math.round(16 * LAYOUT_SCALE);

    const basicHead = new Text({
      text: '基础技能',
      style: { fontFamily, fontSize: bodyFs, fill: GOLDEN_PANEL_MUTED, fontWeight: '700' },
    });
    basicHead.position.set(px + pad, y);
    root.addChild(basicHead);
    y += basicHead.height + Math.round(6 * LAYOUT_SCALE);

    const basicBody = new Text({
      text: allyBasicSkillDesc(kind),
      style: {
        fontFamily,
        fontSize: bodyFs,
        fill: GOLDEN_PANEL_BODY,
        fontWeight: '500',
        wordWrap: true,
        wordWrapWidth: innerW,
        lineHeight: Math.round(24 * LAYOUT_SCALE),
      },
    });
    basicBody.position.set(px + pad, y);
    root.addChild(basicBody);
    y += basicBody.height + Math.round(16 * LAYOUT_SCALE);

    const bondHead = new Text({
      text: '进阶',
      style: { fontFamily, fontSize: bodyFs, fill: GOLDEN_PANEL_MUTED, fontWeight: '700' },
    });
    bondHead.position.set(px + pad, y);
    root.addChild(bondHead);
    y += bondHead.height + Math.round(8 * LAYOUT_SCALE);

    for (const tier of ADVANCE_TIER_THRESHOLDS) {
      const active = advanceTierActive(lv, tier);
      const tierLabel = new Text({
        text: `${tier} 阶`,
        style: {
          fontFamily,
          fontSize: bodyFs,
          fill: active ? advanceTierAccentColor(tier) : 0x64748b,
          fontWeight: '800',
        },
      });
      tierLabel.position.set(px + pad, y);
      root.addChild(tierLabel);

      const tierDesc = new Text({
        text: advanceTierFullDesc(kind, tier),
        style: {
          fontFamily,
          fontSize: Math.round(16 * LAYOUT_SCALE),
          fill: active ? GOLDEN_PANEL_BODY : 0x64748b,
          fontWeight: '500',
          wordWrap: true,
          wordWrapWidth: innerW - Math.round(52 * LAYOUT_SCALE),
          lineHeight: Math.round(22 * LAYOUT_SCALE),
        },
      });
      tierDesc.position.set(px + pad + Math.round(52 * LAYOUT_SCALE), y);
      root.addChild(tierDesc);
      y += Math.max(tierLabel.height, tierDesc.height) + Math.round(10 * LAYOUT_SCALE);
    }

    const closeBtn = createStyledGameButton('classic', {
      text: '关闭',
      width: Math.round(200 * LAYOUT_SCALE),
      height: Math.round(52 * LAYOUT_SCALE),
      fontSize: Math.round(20 * LAYOUT_SCALE),
      onTap: () => this.closeBondDetail(),
    });
    closeBtn.position.set(px + (pw - closeBtn.width) / 2, py + ph - closeBtn.height - Math.round(18 * LAYOUT_SCALE));
    root.addChild(closeBtn);

    this.uiRoot.addChild(root);
    this.bondDetailOverlay = { root, kind };
  }

  private closeBondDetail(): void {
    if (!this.bondDetailOverlay) return;
    this.bondDetailOverlay.root.destroy({ children: true });
    this.bondDetailOverlay = null;
    this.battlePaused = false;
  }

  private rosterBondCtx(): TdRosterBondContext {
    return { rosterKinds: this.rosterKinds, classLevels: this.classLevels };
  }

  private refreshRosterBondLabel(): void {
    const line = formatTdRosterBondLine(
      tdRosterBondUiState(this.rosterKinds, this.classLevels),
    );
    this.rosterBondText.text = line;
  }

  private refreshAlliesForRosterBond(): void {
    for (const k of this.rosterKinds) {
      this.refreshAlliesOfClass(k);
    }
  }

  private buildCardPanel(): void {
    const bondFs = Math.round(13 * LAYOUT_SCALE);
    this.rosterBondText = new Text({
      text: '',
      style: {
        fontFamily: 'system-ui, Segoe UI, Roboto, "Microsoft YaHei", sans-serif',
        fontSize: bondFs,
        fill: 0xfde68a,
        fontWeight: '700',
        align: 'center',
        wordWrap: true,
        wordWrapWidth: Math.round(680 * LAYOUT_SCALE),
      },
    });
    this.rosterBondText.anchor.set(0.5, 0);
    this.rosterBondText.position.set(
      GAME_WIDTH / 2,
      TD_CARD_PANEL_TOP + Math.round(6 * LAYOUT_SCALE),
    );
    this.bottomUi.addChild(this.rosterBondText);
    this.refreshRosterBondLabel();

    const cardW = Math.round(168 * LAYOUT_SCALE);
    const cardH = Math.round(TD_CARD_PANEL_H - Math.round(52 * LAYOUT_SCALE));
    const gap = Math.round(12 * LAYOUT_SCALE);
    const totalW = 3 * cardW + 2 * gap;
    const x0 = (GAME_WIDTH - totalW) / 2;
    const y0 = TD_CARD_PANEL_TOP + Math.round(44 * LAYOUT_SCALE);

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
          fontSize: Math.round(20 * LAYOUT_SCALE),
          fill: 0xf8fafc,
          fontWeight: '800',
        },
      });
      title.anchor.set(0.5, 0);
      title.position.set(cardW / 2, Math.round(12 * LAYOUT_SCALE));

      const sub = new Text({
        text: `拖拽×${TD_SUMMON_UNIT_COUNT}`,
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(13 * LAYOUT_SCALE),
          fill: 0x94a3b8,
          fontWeight: '600',
        },
      });
      const levelText = new Text({
        text: '0 阶',
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(17 * LAYOUT_SCALE),
          fill: 0xffffff,
          fontWeight: '900',
        },
      });
      levelText.anchor.set(0.5, 0);
      levelText.position.set(cardW / 2, Math.round(36 * LAYOUT_SCALE));

      sub.anchor.set(0.5, 0);
      sub.position.set(cardW / 2, Math.round(56 * LAYOUT_SCALE));

      const cost = new Text({
        text: `${TD_SUMMON_MANA_COST} 蓝`,
        style: {
          fontFamily: 'system-ui, Segoe UI, Roboto, sans-serif',
          fontSize: Math.round(16 * LAYOUT_SCALE),
          fill: 0x7dd3fc,
          fontWeight: '800',
        },
      });
      cost.anchor.set(0.5, 1);
      cost.position.set(cardW / 2, cardH - Math.round(10 * LAYOUT_SCALE));

      root.addChild(bg);
      root.addChild(title);
      root.addChild(levelText);
      root.addChild(sub);
      root.addChild(cost);
      root.eventMode = 'static';
      root.cursor = 'grab';

      const slot: CardSlotUi = {
        root,
        kind: 'warrior',
        draw,
        title,
        levelText,
      };
      const slotIndex = i;
      this.bindCardDragSummon(root, slotIndex);
      this.cardSlots.push(slot);
      this.bottomUi.addChild(root);
    }
  }

  private layoutBottomHudTexts(): void {
    this.manaText.position.set(GAME_WIDTH / 2, TD_MANA_BAR_TOP + TD_MANA_BAR_H / 2);
  }

  /** 进阶提示：贴在城墙血量文字上方、水平居中 */
  private layoutAdvanceToast(): void {
    const wallLabelY = TD_WALL_LINE_Y - Math.round(56 * LAYOUT_SCALE);
    const gap = Math.round(10 * LAYOUT_SCALE);
    this.advanceToast.position.set(GAME_WIDTH / 2, Math.max(TD_HUD_TOP + gap, wallLabelY - gap));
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
    this.refreshRosterBondLabel();
    for (let i = 0; i < this.cardSlots.length; i++) {
      const slot = this.cardSlots[i]!;
      const kind = this.currentHand[i] ?? TD_CLASS_POOL[0];
      slot.kind = kind;
      slot.title.text = ALLY_DEFS[kind].name;
      const lv = this.classLevels[kind] ?? 0;
      slot.levelText.text = this.classLevelLabel(kind);
      slot.levelText.style.fill = advanceLevelDisplayColor(lv);
    }
    const ready = this.canAffordSummon();
    this.handCardsAffordable = ready;
    for (const slot of this.cardSlots) {
      slot.draw(ready);
    }
  }

  /** 仅蓝量跨过整数格时重绘，避免每帧 clear 手牌底与蓝条 */
  private refreshHandAffordUiIfNeeded(): void {
    const ready = this.canAffordSummon();
    if (ready === this.handCardsAffordable) return;
    this.handCardsAffordable = ready;
    for (const slot of this.cardSlots) {
      slot.draw(ready);
    }
    if (this.dragSummon) {
      this.applyDragPreviewAffordTint(ready);
    }
  }

  private redrawManaBarIfNeeded(): void {
    const filled = Math.floor(this.mana);
    if (filled === this.manaBarFilled) return;
    this.manaBarFilled = filled;
    this.redrawManaBar();
  }


  private bindCardDragSummon(cardRoot: Container, slotIndex: number): void {
    cardRoot.on('pointerdown', (e: FederatedPointerEvent) => {
      if (this.finished || this.dragSummon) return;
      const kind = this.currentHand[slotIndex];
      if (!kind) return;
      e.stopPropagation();
      playButtonClickSfx();
      this.startDragSummon(kind, slotIndex, e);
    });
  }

  private canAffordSummon(): boolean {
    return this.mana >= TD_SUMMON_MANA_COST;
  }

  private isInTdBattleArea(x: number, y: number): boolean {
    return (
      x >= TD_PLAYFIELD_LEFT &&
      x <= TD_PLAYFIELD_RIGHT &&
      y >= TD_PLAYFIELD_TOP &&
      y <= TD_WALL_LINE_Y
    );
  }

  private dragPreviewSpawnPositions(
    kind: TdClassKind,
    mouseX: number,
    mouseY: number,
  ): { x: number; y: number }[] | null {
    if (!this.isInTdBattleArea(mouseX, mouseY)) return null;
    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);

    const deployDepth = tdAllyDeployRangeDesign(kind);
    const { x, y } = tdResolveDeployPoint(mouseX, mouseY, deployDepth, innerR);
    return this.previewSummonPositions(x, y, kind);
  }

  private applyDragPreviewAffordTint(affordable: boolean): void {
    const drag = this.dragSummon;
    if (!drag) return;
    for (const tok of drag.previewTokens) {
      tok.alpha = 0.52;
      tok.tint = affordable ? 0xffffff : 0xf87171;
    }
  }

  private updateDragSummonPointer(mouseX: number, mouseY: number): void {
    const drag = this.dragSummon;
    if (!drag) return;
    drag.lastPointer = { x: mouseX, y: mouseY };

    const affordable = this.canAffordSummon();
    const previewKey = `${Math.round(mouseX / 6)}:${Math.round(mouseY / 6)}:${affordable ? 1 : 0}`;
    if (drag.lastPreviewKey === previewKey) return;
    drag.lastPreviewKey = previewKey;
    drag.lastAffordable = affordable;

    const positions = this.dragPreviewSpawnPositions(drag.kind, mouseX, mouseY);
    const inBattle = positions != null;
    drag.previewRoot.visible = inBattle;
    if (!inBattle) {
      if (drag.warCryRadiusGfx) drag.warCryRadiusGfx.clear();
      return;
    }

    for (let i = 0; i < TD_SUMMON_UNIT_COUNT; i++) {
      drag.previewTokens[i]!.position.set(positions[i]!.x, positions[i]!.y);
    }
    this.applyDragPreviewAffordTint(affordable);

    if (drag.warCryRadiusGfx) {
      this.updateDragWarCryPreview(mouseX, mouseY, drag.kind);
    }
  }

  private redrawDeployZoneMask(g: Graphics, zoneTopY: number): void {
    g.clear();
    const x = TD_PLAYFIELD_LEFT;
    const y = zoneTopY;
    const w = TD_PLAYFIELD_RIGHT - TD_PLAYFIELD_LEFT;
    const h = TD_WALL_LINE_Y - zoneTopY;
    if (w <= 0 || h <= 0) return;
    g.rect(x, y, w, h).fill({ color: 0xffffff, alpha: 0.2 });
    g.rect(x, y, w, h).stroke({
      width: Math.max(2, Math.round(2 * LAYOUT_SCALE)),
      color: 0xffffff,
      alpha: 0.45,
    });
    const wallSw = Math.max(2, Math.round(3 * LAYOUT_SCALE));
    g.moveTo(TD_PLAYFIELD_LEFT, TD_WALL_LINE_Y)
      .lineTo(TD_PLAYFIELD_RIGHT, TD_WALL_LINE_Y)
      .stroke({ width: wallSw, color: 0xfbbf24, alpha: 0.85 });
  }

  private previewSummonPositions(
    deployX: number,
    deployY: number,
    kind: TdClassKind,
  ): { x: number; y: number }[] {
    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);
    return tdSummonTrianglePositions(deployX, deployY, kind, innerR);
  }

  private spawnPositionsForDeploy(
    deployX: number,
    deployY: number,
    kind: TdClassKind,
  ): { x: number; y: number }[] {
    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);
    return tdSummonTrianglePositions(deployX, deployY, kind, innerR);
  }

  private redrawWarCryRadiusCircles(
    g: Graphics,
    centers: readonly { x: number; y: number }[],
    radiusPx: number,
    valid: boolean,
  ): void {
    g.clear();
    const fillA = valid ? 0.22 : 0.12;
    const strokeA = valid ? 0.88 : 0.45;
    const sw = Math.max(2, Math.round(3 * LAYOUT_SCALE));
    for (const c of centers) {
      g.circle(c.x, c.y, radiusPx).fill({ color: 0xfbbf24, alpha: fillA });
      g.circle(c.x, c.y, radiusPx).stroke({ color: 0xfbbf24, alpha: strokeA, width: sw });
    }
  }

  private updateDragWarCryPreview(mouseX: number, mouseY: number, kind: TdClassKind): void {
    const gfx = this.dragSummon?.warCryRadiusGfx;
    if (!gfx || !classHasWarCryDragRadiusPreview(kind)) return;
    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);
    const deployDepth = tdAllyDeployRangeDesign(kind);
    const { x, y, inWhiteZone } = tdResolveDeployPoint(mouseX, mouseY, deployDepth, innerR);
    if (kind === 'warrior') {
      const previewLv = Math.max(1, (this.classLevels.warrior ?? 0) + 1);
      const r = tdWarriorThunderRadiusPx(previewLv);
      gfx.clear();
      for (const pos of this.previewSummonPositions(x, y, kind)) {
        const c = tdUnitTokenCenterXY(pos.x, pos.y, innerR);
        this.drawWarriorThunderFanPreview(gfx, c.x, c.y, r, inWhiteZone);
      }
    } else if (kind === 'priest') {
      const unitCenters = this.previewSummonPositions(x, y, kind);
      this.redrawWarCryRadiusCircles(gfx, unitCenters, tdPriestPrayerRadiusPx(), inWhiteZone);
    } else if (kind === 'archer') {
      this.redrawArcherPierceDragPreview(gfx, x, y, innerR, inWhiteZone);
    } else if (kind === 'knight') {
      const centers = this.previewSummonPositions(x, y, kind).map((pos) =>
        tdUnitTokenCenterXY(pos.x, pos.y, innerR),
      );
      this.redrawWarCryRadiusCircles(gfx, centers, tdKnightHolyStormRadiusPx(), inWhiteZone);
    }
  }

  /** 战士战吼：前方 135° 扇形预警（以代币圆心为顶点，不 clear） */
  private drawWarriorThunderFanPreview(
    g: Graphics,
    cx: number,
    cy: number,
    radiusPx: number,
    valid: boolean,
  ): void {
    const fillA = valid ? 0.22 : 0.12;
    const strokeA = valid ? 0.88 : 0.45;
    const sw = Math.max(2, Math.round(3 * LAYOUT_SCALE));
    const half = (TD_WARRIOR_THUNDER_FAN_DEG * Math.PI) / 180 / 2;
    const fwd = -Math.PI / 2;
    g.moveTo(cx, cy);
    g.arc(cx, cy, radiusPx, fwd - half, fwd + half);
    g.lineTo(cx, cy);
    g.fill({ color: 0xfbbf24, alpha: fillA });
    g.moveTo(cx, cy);
    g.arc(cx, cy, radiusPx, fwd - half, fwd + half);
    g.stroke({ color: 0xfbbf24, alpha: strokeA, width: sw });
    const tipY = cy - radiusPx;
    g.moveTo(cx, cy).lineTo(cx, tipY).stroke({
      color: 0xe2e8f0,
      alpha: strokeA * 0.85,
      width: Math.max(1.5, sw * 0.65),
    });
  }

  /** 射手战吼疾风箭矢：竖直窄带（宽=碰撞直径），自部署点向上 */
  private redrawArcherPierceDragPreview(
    g: Graphics,
    cx: number,
    cy: number,
    innerR: number,
    valid: boolean,
  ): void {
    g.clear();
    const halfW = innerR;
    const top = TD_PLAYFIELD_TOP;
    const h = Math.max(4, cy - top);
    const fillA = valid ? 0.2 : 0.1;
    const strokeA = valid ? 0.88 : 0.45;
    const sw = Math.max(2, Math.round(2.5 * LAYOUT_SCALE));
    g.rect(cx - halfW, top, halfW * 2, h).fill({ color: 0xfbbf24, alpha: fillA });
    g.rect(cx - halfW, top, halfW * 2, h).stroke({ color: 0xfbbf24, alpha: strokeA, width: sw });
    g.moveTo(cx, cy)
      .lineTo(cx, top)
      .stroke({ color: 0xe2e8f0, alpha: strokeA * 0.85, width: Math.max(1.5, sw * 0.65) });
  }

  private startDragSummon(kind: TdClassKind, slotIndex: number, e: FederatedPointerEvent): void {
    let dragOverlay: Container | undefined;
    let deployZoneGfx: Graphics | undefined;
    let warCryRadiusGfx: Graphics | undefined;

    dragOverlay = new Container();
    deployZoneGfx = new Graphics();
    this.redrawDeployZoneMask(deployZoneGfx, tdDeployZoneTopY(tdAllyDeployRangeDesign(kind)));
    dragOverlay.addChild(deployZoneGfx);

    if (classHasWarCryDragRadiusPreview(kind)) {
      warCryRadiusGfx = new Graphics();
      dragOverlay.addChild(warCryRadiusGfx);
    }

    this.dragLayer.addChild(dragOverlay);

    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);
    const diameter = tdDragPreviewTokenDiameter(innerR);
    const previewRoot = new Container();
    previewRoot.visible = false;
    const previewTokens: Container[] = [];
    for (let i = 0; i < TD_SUMMON_UNIT_COUNT; i++) {
      const tok = createDraftAllyToken(kind, diameter);
      tok.eventMode = 'none';
      previewRoot.addChild(tok);
      previewTokens.push(tok);
    }
    this.dragLayer.addChild(previewRoot);

    this.dragSummon = {
      kind,
      slotIndex,
      pointerId: e.pointerId,
      previewRoot,
      previewTokens,
      lastPointer: null,
      dragOverlay,
      deployZoneGfx,
      warCryRadiusGfx,
    };
    const p0 = this.pointerToGameLogical(e);
    if (p0) this.updateDragSummonPointer(p0.x, p0.y);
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
    this.updateDragSummonPointer(p.x, p.y);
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
      this.dragSummon.previewRoot.destroy({ children: true });
      if (this.dragSummon.dragOverlay) {
        this.dragSummon.dragOverlay.destroy({ children: true });
      }
      this.dragSummon = null;
    }
  }

  private trySummonAllyAt(kind: TdClassKind, centerX: number, centerY: number): void {
    if (this.finished) return;
    if (!this.currentHand.includes(kind)) return;
    if (!this.isInTdBattleArea(centerX, centerY)) return;

    const def = ALLY_DEFS[kind];
    const innerR = Math.round(tdTableHitRadiusDesign(def.hitRadius) * LAYOUT_SCALE);

    if (!this.canAffordSummon()) {
      spawnFloatingGameTip(this, '能量不足');
      return;
    }

    const deployDepth = tdAllyDeployRangeDesign(kind);
    const { x: deployX, y: deployY } = tdResolveDeployPoint(centerX, centerY, deployDepth, innerR);
    this.executeSummonAt(kind, deployX, deployY, () =>
      this.spawnPositionsForDeploy(deployX, deployY, kind),
    );
  }

  private executeSummonAt(
    kind: TdClassKind,
    deployX: number,
    deployY: number,
    spawnPositions: () => { x: number; y: number }[],
  ): void {
    if (this.finished) return;
    if (!this.currentHand.includes(kind)) return;
    if (this.mana < TD_SUMMON_MANA_COST) return;

    this.mana -= TD_SUMMON_MANA_COST;

    const rosterBefore = [...this.rosterKinds];
    const bondTierBefore = tdRosterBondAchievedTier(rosterBefore, this.classLevels);

    this.registerRosterKind(kind);
    const oldLv = this.classLevels[kind];
    const picks = (this.classLevelPicks[kind] ?? 0) + 1;
    const cost = tdSummonsRequiredForNextLevel(oldLv);
    let newLv = oldLv;
    let leveled = false;
    if (picks >= cost) {
      this.classLevelPicks[kind] = 0;
      newLv = oldLv + 1;
      this.classLevels[kind] = newLv;
      leveled = true;
      const tier = crossedNewAdvance(oldLv, newLv);
      if (tier != null) {
        this.showAdvanceToast(kind, tier);
      }
      this.refreshAlliesOfClass(kind);
    } else {
      this.classLevelPicks[kind] = picks;
    }
    this.bumpBondRailAvatar(kind);
    this.syncBondStrip();

    const forceMegaAll =
      leveled &&
      ((kind === 'warrior' && warriorShouldMegaOnSummon(newLv)) ||
        (kind === 'archer' && archerShouldMegaOnSummon(newLv)) ||
        (kind === 'mage' && mageShouldMegaOnSummon(newLv)));
    const knightMegaLead =
      leveled && kind === 'knight' && knightShouldMegaLeadOnSummon(newLv);
    const spawned: TdUnit[] = [];
    const positions = spawnPositions();
    for (let i = 0; i < TD_SUMMON_UNIT_COUNT; i++) {
      const pos = positions[i]!;
      const bearLead = kind === 'druid' && i === 0;
      const u = this.makeAllyUnit(kind, pos.x, pos.y, {
        forceMega: forceMegaAll || (knightMegaLead && i === 0),
        bearForm: bearLead,
        deployIntentY: deployY,
        deployHoldT: TD_DEPLOY_CHANNEL_SEC,
        deployChannelRem: TD_DEPLOY_CHANNEL_SEC,
      });
      this.units.push(u);
      spawned.push(u);
    }

    if (classHasWarCry(kind)) {
      this.queueDeployWarCry(kind, deployX, deployY, spawned);
    }

    const bondTierAfter = tdRosterBondAchievedTier(this.rosterKinds, this.classLevels);
    if (bondTierAfter !== bondTierBefore) {
      this.refreshAlliesForRosterBond();
    }

    this.currentHand = this.rollHand();
    this.refreshHandUi();
    this.manaBarFilled = -1;
    this.redrawManaBarIfNeeded();
  }

  private refreshAlliesOfClass(kind: TdClassKind): void {
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally' || u.allyKind !== kind) continue;
      if (u.isHero && u.heroId) {
        this.refreshHeroUnitStats(u);
      } else {
        this.applyLevelStatsToUnit(u);
      }
    }
  }

  private refreshHeroUnitStats(u: TdUnit): void {
    const heroId = u.heroId;
    const kind = u.allyKind as TdClassKind | undefined;
    if (!heroId || !kind) return;
    const hd = getHeroDef(heroId);
    if (!hd) return;
    const meta = loadHeroMeta();
    const stars = meta.heroes[heroId]?.stars ?? 1;
    const starM = heroStarStatMult(stars);
    const gearM = this.tdGearStatMult();
    const idMult = heroStatMultForId(heroId);
    const lv = Math.max(1, this.classLevels[kind]);
    const hitRadiusDesign = tdTableHitRadiusDesign(hd.hitRadius);
    const tableHp = tdTableBaseHp(hd.maxHp);
    const stats = computeAllyCombatStats(
      kind,
      { ...this.classLevels, [kind]: lv },
      tableHp,
      hd.atk,
      hitRadiusDesign,
      false,
    );
    const newMax = Math.max(1, Math.round(stats.maxHp * starM * gearM * idMult.hpMult));
    const newAtk = Math.max(1, Math.round(stats.atk * starM * gearM * idMult.atkMult));
    const ratio = u.maxHp > 0 ? u.hp / u.maxHp : 1;
    u.maxHp = newMax;
    u.hp = Math.max(1, Math.min(newMax, Math.round(newMax * ratio)));
    u.atk = newAtk;
    u.bondFlags = stats.flags;
    this.syncTokenHp(u);
    const slot = this.heroRailSlots.find((s) => s.heroId === heroId);
    if (slot) this.syncHeroRailSlot(slot);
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
      this.rosterBondCtx(),
    );
    const upgraded = applyFlatHpAtkUpgrade(u.hp, u.maxHp, stats.maxHp, stats.atk);
    u.maxHp = upgraded.maxHp;
    u.hp = upgraded.hp;
    u.atk = upgraded.atk;
    u.bondFlags = stats.flags;
    if (kind === 'knight' && knightDeathDenyCharges(this.classLevels.knight ?? 0) > 0) {
      if ((u.knightDeathDenyLeft ?? 0) <= 0) {
        u.knightDeathDenyLeft = 1;
      }
    }
    this.syncTokenHp(u);
  }

  private showAdvanceToast(kind: TdClassKind, tier: number): void {
    const desc = advanceTierFullDesc(kind, tier as 3 | 6 | 10 | 15 | 21);
    this.advanceToast.text = `${ALLY_DEFS[kind].name} ${tier} 阶 · ${desc}`;
    this.layoutAdvanceToast();
    this.advanceToast.visible = true;
    this.advanceToastT = 3.5;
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
    const chapter = plan.chapter;
    const bookM = this.run.bookChapterStrengthMult();
    const waveStatMult = tdWaveStatMult(this.run.bookChapterId, plan.waveIndex);
    const chapterId = this.run.bookChapterId;
    const legacyIdx = plan.legacyScaleIndex;

    const spawners: Array<() => void> = [];
    for (const wave of plan.enemies) {
      if (wave.type === 'boss' && wave.bossId) {
        spawners.push(() => {
          this.units.push(
            this.makeBossUnit(wave, chapter, chapterId, bookM, waveStatMult, legacyIdx),
          );
        });
        continue;
      }
      for (let c = 0; c < wave.count; c++) {
        const w = wave;
        spawners.push(() => {
          this.units.push(
            this.makeEnemyMinionUnit(w, chapter, chapterId, bookM, waveStatMult, legacyIdx),
          );
        });
      }
    }

    const rate = tdWaveSpawnRatePerSec(plan.waveIndex, chapterId);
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
    options?: {
      forceMega?: boolean;
      bearForm?: boolean;
      deployIntentY?: number;
      deployHoldT?: number;
      deployChannelRem?: number;
    },
  ): TdUnit {
    const forceMega = options?.forceMega ?? false;
    const bearForm = options?.bearForm ?? false;
    const deployIntentY = options?.deployIntentY;
    const deployHoldT = options?.deployHoldT;
    const deployChannelRem = options?.deployChannelRem;
    const def = ALLY_DEFS[kind];
    const hitRadiusDesign = tdTableHitRadiusDesign(def.hitRadius);
    const lv = Math.max(1, this.classLevels[kind]);
    const tableHp = tdTableBaseHp(def.maxHp);
    const stats = computeAllyCombatStats(
      kind,
      { ...this.classLevels, [kind]: lv },
      tableHp,
      def.atk,
      hitRadiusDesign,
      forceMega,
      this.rosterBondCtx(),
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
      moveSpeed: tdTableAllyMoveSpeed(def.moveSpeed),
      hitRadiusPx: innerR,
      dead: false,
      allyKind: kind,
      skillIds: [],
      root,
      token,
      label: bearForm ? `${def.name}·熊` : def.name,
      stunT: 0,
      baseMaxHp: tableHp,
      baseAtk: def.atk,
      baseHitRadiusDesign: hitRadiusDesign,
      bondFlags: stats.flags,
      bearForm: bearForm || undefined,
      combatReviveLeft: combatReviveLeft > 0 ? combatReviveLeft : undefined,
      deployIntentY,
      deployHoldT,
      deployChannelRem,
      aggroScanCd: 0,
      lifespanT: def.lifespanSec,
    };
    if (kind === 'shaman') {
      u.shamanAbilityPhase = 'heal';
      u.shamanAbilityCd = 0;
    }
    if (kind === 'knight') {
      u.knightState = 'fight';
      u.knightCooldown = 0;
      u.knightDeathDenyLeft = knightDeathDenyCharges(lv);
    }
    this.syncTokenHp(u);
    this.captureTokenLetterBase(u);
    if ((deployChannelRem ?? 0) > 0) {
      redrawTokenDeployChannel(token, innerR, 1);
    }
    return u;
  }

  private resetAllyLifespan(u: TdUnit): void {
    if (u.side !== 'ally' || !u.allyKind) return;
    u.lifespanT = ALLY_DEFS[u.allyKind].lifespanSec;
  }

  private killUnit(u: TdUnit): void {
    u.assassinAmbush = undefined;
    this.clearUnitFxAttachments(u);
    if (!u.dead) u.root.alpha = 1;
    u.hp = 0;
    u.dead = true;
    this.syncTokenHp(u);
    if (u.isHero && u.heroDeploySlot != null) {
      const slot = this.heroRailSlots.find((s) => s.deploySlot === u.heroDeploySlot);
      if (slot) this.onHeroUnitDied(slot);
    }
  }

  private queueDeployWarCry(
    kind: TdClassKind,
    deployX: number,
    deployY: number,
    spawned: TdUnit[],
  ): void {
    this.pendingDeployWarCries.push({
      remainSec: TD_DEPLOY_CHANNEL_SEC,
      kind,
      deployX,
      deployY,
      spawnedUnitIds: spawned.map((u) => u.id),
    });
  }

  private resolveSpawnedUnits(ids: number[]): TdUnit[] {
    const out: TdUnit[] = [];
    for (const id of ids) {
      const u = this.units.find((x) => x.id === id && !x.dead);
      if (u) out.push(u);
    }
    return out;
  }

  private tickDeployChannelAndWarCries(dt: number): void {
    for (let i = this.pendingDeployWarCries.length - 1; i >= 0; i--) {
      const p = this.pendingDeployWarCries[i]!;
      p.remainSec -= dt;
      if (p.remainSec > 0) continue;
      const spawned = this.resolveSpawnedUnits(p.spawnedUnitIds);
      if (spawned.length > 0) {
        this.castWarCry(p.kind, p.deployX, p.deployY, spawned);
      }
      this.pendingDeployWarCries.splice(i, 1);
    }
  }

  /** 拖拽落点触发战吼（出兵在城墙线；团辅类仅一名施放） */
  private castWarCry(
    kind: TdClassKind,
    _anchorX: number,
    _anchorY: number,
    spawned: TdUnit[],
  ): void {
    switch (kind) {
      case 'mage':
        for (const u of spawned) {
          if (u.allyKind === 'mage') this.beginMageWarCryMeteor(u);
        }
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
      case 'priest':
        for (const u of spawned) {
          if (u.allyKind === 'priest') this.beginPriestPrayerChannel(u);
        }
        break;
      case 'warlock':
        for (const u of spawned) {
          if (u.allyKind === 'warlock') this.castWarlockFearSpellForCaster(u);
        }
        break;
      case 'shaman':
        this.castShamanBloodlustWarCry(spawned);
        break;
      case 'druid':
        this.castDruidRoar(spawned);
        break;
      case 'assassin':
        for (let i = 0; i < spawned.length; i++) {
          const u = spawned[i]!;
          if (u.allyKind === 'assassin') this.beginAssassinAmbush(u, i);
        }
        break;
      case 'knight':
        for (const u of spawned) {
          if (u.allyKind === 'knight') this.beginKnightHolyStorm(u);
        }
        break;
      default:
        break;
    }
  }

  private isAssassinAmbushActive(u: TdUnit): boolean {
    const ch = u.assassinAmbush;
    return !!ch && ch.elapsed < ch.durationSec;
  }

  private beginAssassinAmbush(u: TdUnit, spawnIndex: number): void {
    if (u.dead || u.allyKind !== 'assassin') return;
    const durationSec = tdAssassinAmbushDurationSec(spawnIndex);
    u.assassinAmbush = { elapsed: 0, durationSec };
    this.clearUnitAggro(u);
    u.deployHoldT = Math.max(u.deployHoldT ?? 0, TD_DEPLOY_CHANNEL_SEC + durationSec + 0.1);
    u.root.alpha = TD_ASSASSIN_AMBUSH_BODY_ALPHA;
  }

  private tickAssassinAmbush(dt: number): void {
    for (const u of this.units) {
      const ch = u.assassinAmbush;
      if (!ch || u.dead) continue;
      ch.elapsed += dt;
      u.root.alpha = TD_ASSASSIN_AMBUSH_BODY_ALPHA;
      if (ch.elapsed < ch.durationSec) continue;
      this.resolveAssassinAmbush(u);
    }
  }

  private pickAssassinAmbushTarget(assassin: TdUnit): TdUnit | null {
    const reach = tdAssassinAmbushReachPx();
    const inRange: TdUnit[] = [];
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      if (this.dist(assassin, e) > reach + e.hitRadiusPx) continue;
      inRange.push(e);
    }
    if (inRange.length === 0) return null;

    const ranged = inRange.filter((e) => isRangedUnit(e.rangeDesign));
    const pool = ranged.length > 0 ? ranged : inRange;
    let best: TdUnit | null = null;
    let bestHp = Infinity;
    for (const e of pool) {
      if (e.hp < bestHp) {
        bestHp = e.hp;
        best = e;
      }
    }
    return best;
  }

  private ambushPositionBehind(assassin: TdUnit, target: TdUnit): { x: number; y: number } {
    const gap = Math.round(10 * LAYOUT_SCALE);
    const y = clampTdUnitY(
      target.y - target.hitRadiusPx - assassin.hitRadiusPx - gap,
      assassin.hitRadiusPx,
    );
    const x = clampTdX(target.x);
    return { x, y };
  }

  private resolveAssassinAmbush(u: TdUnit): void {
    u.assassinAmbush = undefined;
    u.root.alpha = 1;
    this.clearUnitAggro(u);
    if (u.dead) return;

    const target = this.pickAssassinAmbushTarget(u);
    if (target) {
      const pos = this.ambushPositionBehind(u, target);
      u.x = pos.x;
      u.y = pos.y;
      u.root.position.set(u.x, u.y);
      const dmg = Math.max(1, Math.round(u.atk * TD_ASSASSIN_AMBUSH_DMG_MULT));
      const forceCrit = isRangedUnit(target.rangeDesign);
      this.dealDamage(u, target, dmg, { forceCrit, attackLunge: true });
    }
  }

  private pickOneSpawnedAlly(spawned: TdUnit[], kind: TdClassKind): TdUnit | null {
    const fromSpawn = spawned.find((u) => u.allyKind === kind);
    if (fromSpawn) return fromSpawn;
    return this.units.find((u) => !u.dead && u.side === 'ally' && u.allyKind === kind) ?? null;
  }

  private beginMageWarCryMeteor(caster: TdUnit): void {
    if (caster.dead || caster.mageWarCryChannel) return;
    const mageLv = this.classLevels.mage ?? 0;
    const enemies = this.units.filter((u) => !u.dead && u.side === 'enemy');
    let tx: number;
    let ty: number;
    if (enemies.length > 0) {
      const e = enemies[Math.floor(Math.random() * enemies.length)]!;
      tx = e.x;
      ty = e.y;
    } else {
      tx = clampTdX(TD_PLAYFIELD_LEFT + Math.random() * (TD_PLAYFIELD_RIGHT - TD_PLAYFIELD_LEFT));
      ty = TD_ENEMY_SPAWN_LINE_Y + Math.round(40 * LAYOUT_SCALE);
    }
    const radiusPx = tdMageWarCryRadiusPx(mageLv);
    const dmg = Math.max(1, Math.round(caster.atk * tdMageWarCryDmgMult(mageLv)));
    const warn = new TdGroundCircleWarnFx({
      cx: tx,
      cy: ty,
      rMax: radiusPx,
      windupSec: TD_MAGE_WAR_CRY_WINDUP_SEC,
      palette: TD_ALLY_GROUND_WARN,
    });
    this.fxLayer.addChild(warn);
    caster.mageWarCryChannel = { tx, ty, radiusPx, dmg, warn, cancelled: false };
    this.clearUnitAggro(caster);
    caster.deployHoldT = Math.max(
      caster.deployHoldT ?? 0,
      TD_DEPLOY_CHANNEL_SEC + TD_MAGE_WAR_CRY_WINDUP_SEC + 0.15,
    );
  }

  private priestPrayerAuraAnchor(u: TdUnit): { x: number; y: number } {
    return { x: u.x, y: u.y - u.hitRadiusPx * 0.45 };
  }

  private beginPriestPrayerChannel(caster: TdUnit): void {
    if (caster.dead || caster.priestPrayerChannel) return;
    const radiusPx = tdPriestPrayerRadiusPx();
    const anchor = this.priestPrayerAuraAnchor(caster);
    caster.priestPrayerChannel = {
      radiusPx,
      elapsed: 0,
      healTickAccum: 0,
      cancelled: false,
      aura: spawnPriestPrayerAuraFx(this.fxLayer, anchor.x, anchor.y, radiusPx),
    };
    this.clearUnitAggro(caster);
    caster.deployHoldT = Math.max(
      caster.deployHoldT ?? 0,
      TD_DEPLOY_CHANNEL_SEC + TD_PRIEST_PRAYER_CHANNEL_SEC + 0.15,
    );
  }

  private cancelPriestPrayerChannel(u: TdUnit): void {
    const ch = u.priestPrayerChannel;
    if (!ch) return;
    destroyPriestPrayerAuraFx(ch.aura);
    u.priestPrayerChannel = undefined;
    this.clearUnitAggro(u);
  }

  private tickPriestPrayerChannels(dt: number): void {
    const priestLv = this.classLevels.priest ?? 0;
    for (const u of this.units) {
      const ch = u.priestPrayerChannel;
      if (!ch) continue;
      if (u.dead || ch.cancelled || u.stunT > 0) {
        this.cancelPriestPrayerChannel(u);
        continue;
      }
      const anchor = this.priestPrayerAuraAnchor(u);
      tickPriestPrayerAuraFx(ch.aura, dt, anchor.x, anchor.y);
      ch.elapsed += dt;
      ch.healTickAccum += dt;
      while (ch.healTickAccum >= 1 && ch.elapsed <= TD_PRIEST_PRAYER_CHANNEL_SEC + 1e-6) {
        ch.healTickAccum -= 1;
        for (const ally of this.units) {
          if (ally.dead || ally.side !== 'ally') continue;
          const d = Math.hypot(ally.x - u.x, ally.y - u.y);
          if (d > ch.radiusPx + ally.hitRadiusPx) continue;
          const heal = tdPriestPrayerHealAmount(u.atk, priestLv, ally.hp, ally.maxHp);
          this.applyHeal(ally, heal);
        }
      }
      if (ch.elapsed >= TD_PRIEST_PRAYER_CHANNEL_SEC) {
        this.cancelPriestPrayerChannel(u);
      }
    }
  }

  private cancelMageWarCryChannel(u: TdUnit): void {
    const ch = u.mageWarCryChannel;
    if (!ch) return;
    ch.warn.destroy({ children: true });
    u.mageWarCryChannel = undefined;
    this.clearUnitAggro(u);
  }

  private tickMageWarCryChannels(dt: number): void {
    for (const u of this.units) {
      const ch = u.mageWarCryChannel;
      if (!ch) continue;
      if (u.dead || ch.cancelled || u.stunT > 0) {
        this.cancelMageWarCryChannel(u);
        continue;
      }
      const tick = ch.warn.tick(dt);
      if (tick.impactNow) {
        for (const e of this.units) {
          if (e.dead || e.side !== 'enemy') continue;
          const d = Math.hypot(e.x - ch.tx, e.y - ch.ty);
          if (d <= ch.radiusPx + e.hitRadiusPx) {
            this.dealDamage(u, e, ch.dmg);
          }
        }
        this.meteorAnims.push(
          spawnMeteorAnim(this.fxLayer, ch.tx, ch.ty, ch.radiusPx, { swarm: false }),
        );
      }
      if (tick.done) {
        this.cancelMageWarCryChannel(u);
      }
    }
  }

  private castArcherPierceArrow(archer: TdUnit): void {
    const advanceLv = Math.max(1, this.classLevels.archer ?? 1);
    const halfW = archer.hitRadiusPx;
    const dmgMult = tdArcherPierceDmgMult(advanceLv);
    const baseDmg = Math.max(1, Math.round(archer.atk * dmgMult));
    const pierceCritChance = archer.bondFlags?.archerPierceRangedCritChance ?? 0;
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      if (e.y >= archer.y - archer.hitRadiusPx) continue;
      if (Math.abs(e.x - archer.x) > halfW) continue;
      const crit =
        pierceCritChance > 0 &&
        isRangedUnit(e.rangeDesign) &&
        Math.random() < pierceCritChance;
      this.dealDamage(archer, e, baseDmg, crit ? { forceCrit: true, attackLunge: true } : { attackLunge: true });
    }
    this.galeArrowFx.push(
      spawnGaleArrowFx(this.fxLayer, archer.x, archer.y, TD_PLAYFIELD_TOP, archer.hitRadiusPx),
    );
  }

  private castWarriorThunderStrike(warrior: TdUnit): void {
    const advanceLv = Math.max(1, this.classLevels.warrior ?? 1);
    const r = tdWarriorThunderRadiusPx(advanceLv);
    const dmgMult = tdWarriorThunderDmgMult(advanceLv);
    const dmg = Math.max(1, Math.round(warrior.atk * dmgMult));
    const applySlow = advanceLv >= 6;
    const wc = this.unitTokenCenter(warrior);
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      const ec = this.unitTokenCenter(e);
      if (!enemyInWarriorThunderFan(wc.x, wc.y, ec.x, ec.y, r, e.hitRadiusPx)) continue;
      this.dealDamage(warrior, e, dmg, { attackLunge: true });
      if (applySlow) {
        e.thunderSlowT = Math.max(e.thunderSlowT ?? 0, TD_WARRIOR_THUNDER_SLOW_SEC);
      }
    }
    this.thunderClapFx.push(
      spawnThunderClapFx(this.fxLayer, wc.x, wc.y, r, {
        fanDeg: TD_WARRIOR_THUNDER_FAN_DEG,
      }),
    );
    const shakeAmp = Math.round((10 + r * 0.04) * LAYOUT_SCALE);
    this.screenShake = startScreenShake(shakeAmp, 0.32);
  }

  private beginKnightHolyStorm(knight: TdUnit): void {
    if (knight.dead || knight.knightHolyStorm) return;
    const radiusPx = tdKnightHolyStormRadiusPx();
    const kLv = Math.max(1, this.classLevels.knight ?? 1);
    const dmg = Math.max(1, Math.round(knight.atk * tdKnightHolyStormDmgRatio(kLv)));
    const fx = spawnHolyStormFx(knight.token.cx, knight.token.cy, radiusPx);
    const diskIdx = knight.token.root.getChildIndex(knight.token.disk);
    knight.token.root.addChildAt(fx.root, Math.max(0, diskIdx));
    knight.knightHolyStorm = {
      rem: TD_KNIGHT_HOLY_STORM_DURATION_SEC,
      tickAcc: 0,
      radiusPx,
      dmg,
      fx,
    };
    this.tickKnightHolyStormDamage(knight);
  }

  private cancelKnightHolyStorm(knight: TdUnit): void {
    const ch = knight.knightHolyStorm;
    if (!ch) return;
    destroyHolyStormFx(ch.fx);
    knight.knightHolyStorm = undefined;
  }

  private tickKnightHolyStormDamage(knight: TdUnit): void {
    const ch = knight.knightHolyStorm;
    if (!ch || knight.dead) return;
    const kc = this.unitTokenCenter(knight);
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      const ec = this.unitTokenCenter(e);
      const d = Math.hypot(ec.x - kc.x, ec.y - kc.y);
      if (d > ch.radiusPx + e.hitRadiusPx) continue;
      this.dealDamage(knight, e, ch.dmg);
    }
  }

  private tickKnightHolyStorms(dt: number): void {
    for (const u of this.units) {
      const ch = u.knightHolyStorm;
      if (!ch) continue;
      if (u.dead || u.stunT > 0) {
        this.cancelKnightHolyStorm(u);
        continue;
      }
      tickHolyStormFx(ch.fx, dt);
      ch.rem -= dt;
      ch.tickAcc += dt;
      while (ch.tickAcc >= TD_KNIGHT_HOLY_STORM_TICK_SEC && ch.rem > 0) {
        ch.tickAcc -= TD_KNIGHT_HOLY_STORM_TICK_SEC;
        this.tickKnightHolyStormDamage(u);
      }
      if (ch.rem <= 0) {
        this.cancelKnightHolyStorm(u);
      }
    }
  }

  private castWarlockFearSpellForCaster(_caster: TdUnit): void {
    const dur = tdWarlockFearDurationSec(this.classLevels.warlock ?? 0);
    const targets = this.pickWarlockFearTargets(TD_WARLOCK_FEAR_WAR_CRY_TARGETS);
    for (const t of targets) {
      t.fearT = Math.max(t.fearT ?? 0, dur);
      this.ensureFearSpiralFx(t);
    }
  }

  private pickWarlockFearTargets(count: number): TdUnit[] {
    const pool = this.units
      .filter((u) => !u.dead && u.side === 'enemy' && (u.fearT ?? 0) <= 0)
      .sort((a, b) => b.maxHp - a.maxHp || b.hp - a.hp);
    return pool.slice(0, count);
  }

  private castShamanBloodlustWarCry(spawned: TdUnit[]): void {
    if (!this.pickOneSpawnedAlly(spawned, 'shaman')) return;
    const { atkSpeedMult, durationSec } = tdShamanWarCryBloodlust(this.classLevels.shaman ?? 0);
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally') continue;
      u.bloodlustT = durationSec;
      u.bloodlustAtkSpeedMult = atkSpeedMult;
      this.ensureBloodlustGlow(u);
    }
  }

  private ensureBloodlustGlow(u: TdUnit): void {
    if (u.bloodlustGlow || u.dead) return;
    u.bloodlustGlow = attachAllyBondBloodlustGlow(u.token.disk, u.hitRadiusPx);
    u.bloodlustGlowPhase = 0;
  }

  private clearBloodlustGlow(u: TdUnit): void {
    if (!u.bloodlustGlow) return;
    u.bloodlustGlow.destroy({ children: true });
    u.bloodlustGlow = undefined;
  }

  private clearFearSpiralFx(u: TdUnit): void {
    if (!u.fearSpiralFx) return;
    u.fearSpiralFx.destroy({ children: true });
    u.fearSpiralFx = undefined;
  }

  private clearUnitFxAttachments(u: TdUnit): void {
    this.clearBloodlustGlow(u);
    this.clearFearSpiralFx(u);
    this.cancelKnightHolyStorm(u);
  }

  private ensureFearSpiralFx(u: TdUnit): void {
    if (u.fearSpiralFx || u.dead || u.side !== 'enemy') return;
    u.fearSpiralFx = attachWarlockFearSpiralFx(u.token.disk, u.hitRadiusPx);
    u.fearSpiralPhase = 0;
  }

  private castDruidRoar(spawned: TdUnit[]): void {
    if (!this.pickOneSpawnedAlly(spawned, 'druid')) return;
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally') continue;
      u.atkBuffT = TD_DRUID_ROAR_DURATION_SEC;
      u.atkBuffMult = TD_DRUID_ROAR_ATK_MULT;
    }
  }

  private makeEnemyMinionUnit(
    wave: CombatEnemyWave,
    chapter: 1 | 2 | 3,
    bookChapterId: number,
    bookM: number,
    waveStatMult: number,
    legacyRoundIndex: number,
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
      hp = tdScaledEnemyHp(
        chapter,
        mob.baseMaxHp,
        bookChapterId,
        bookM,
        waveStatMult,
        legacyRoundIndex,
      );
      atk = tdScaledEnemyAtk(
        chapter,
        enemyCombatBaseAtkFromTable(mob.baseAtk, mob.range),
        bookChapterId,
        bookM,
        waveStatMult,
        legacyRoundIndex,
      );
      attackSpeed = mob.attackSpeed;
      range = mob.range;
      moveSpeed = mob.moveSpeed;
      name = mob.nameCn;
      skillIds = [...(mob.skillIds ?? [])];
    } else {
      hp = tdScaledEnemyHp(
        chapter,
        def.baseMaxHp,
        bookChapterId,
        bookM,
        waveStatMult,
        legacyRoundIndex,
      );
      atk = tdScaledEnemyAtk(
        chapter,
        def.baseAtk,
        bookChapterId,
        bookM,
        waveStatMult,
        legacyRoundIndex,
      );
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
      moveSpeed: tdTableEnemyMoveSpeed(moveSpeed),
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
    this.captureTokenLetterBase(u);
    return u;
  }

  private makeBossUnit(
    wave: CombatEnemyWave,
    chapter: 1 | 2 | 3,
    bookChapterId: number,
    bookM: number,
    waveStatMult: number,
    legacyRoundIndex: number,
  ): TdUnit {
    const bc = resolveWowBookBossCombat(bookChapterId);
    const hp = tdScaledEnemyHp(
      chapter,
      bc.baseMaxHpTable,
      bookChapterId,
      bookM,
      waveStatMult,
      legacyRoundIndex,
    );
    const atk = tdScaledEnemyAtk(
      chapter,
      bc.combatBaseAtk,
      bookChapterId,
      bookM,
      waveStatMult,
      legacyRoundIndex,
    );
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
      moveSpeed: tdTableEnemyMoveSpeed(bc.moveSpeed),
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
    this.captureTokenLetterBase(u);
    return u;
  }

  private captureTokenLetterBase(u: TdUnit): void {
    if (u.tokenLetterBaseY != null) return;
    u.tokenLetterBaseY = u.token.letter.position.y;
  }

  private beginAttackLunge(attacker: TdUnit, target: TdUnit): void {
    beginAttackLungeToward(attacker, attacker.x, attacker.y, target.x, target.y);
  }

  private beginAttackLungeTowardPoint(attacker: TdUnit, x: number, y: number): void {
    beginAttackLungeToward(attacker, attacker.x, attacker.y, x, y);
  }

  private tickUnitAttackLunge(u: TdUnit, dt: number): void {
    this.captureTokenLetterBase(u);
    tickTokenAttackLunge(
      u.token.disk,
      u.token.letter,
      u.tokenLetterBaseY ?? u.token.letter.position.y,
      u,
      dt,
    );
    const ox = u.token.disk.position.x;
    const oy = u.token.disk.position.y;
    u.token.ringCur.position.set(ox, oy);
    u.token.ringLost.position.set(ox, oy);
    u.token.ringShield.position.set(ox, oy);
  }

  /** 远程弹道 / 近战直伤（与 HeyBro 一致） */
  private fireUnitBasicAttack(
    attacker: TdUnit,
    target: TdUnit,
    dmg: number,
    opts?: {
      forceCrit?: boolean;
      critMult?: number;
      skipMageSplash?: boolean;
    },
  ): void {
    if (tdUnitUsesProjectileAttack(attacker)) {
      const style = tdProjectileStyleFor(attacker);
      this.queueAllyProjectile(attacker, target, style, (a, t) => {
        this.dealDamage(a, t, dmg, { ...opts, attackLunge: false });
      });
      return;
    }
    this.dealDamage(attacker, target, dmg, { ...opts, attackLunge: true });
  }

  private queueAllyProjectile(
    attacker: TdUnit,
    target: TdUnit,
    style: ProjectileVisualStyle,
    onHit: (attacker: TdUnit, target: TdUnit) => void,
  ): void {
    const m = tdProjectileMuzzleXY(attacker.x, attacker.y, attacker.hitRadiusPx, target.x, target.y);
    beginAttackLungeToward(attacker, attacker.x, attacker.y, target.x, target.y);
    const aid = attacker.id;
    const tid = target.id;
    spawnTdProjectile(this.fxLayer, m.x, m.y, tid, aid, () => {
      const a = this.units.find((x) => x.id === aid && !x.dead);
      const t = this.units.find((x) => x.id === tid && !x.dead);
      if (!a || !t) return;
      onHit(a, t);
    }, style, this.projectiles);
  }

  private syncTokenHp(u: TdUnit): void {
    const ratio = u.maxHp > 0 ? Math.max(0, u.hp / u.maxHp) : 0;
    const shieldRatio = u.maxHp > 0 ? Math.max(0, Math.min(1, (u.shield ?? 0) / u.maxHp)) : 0;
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
      shieldRatio,
      color,
    );
    if (u.isHero && u.heroDeploySlot != null) {
      const slot = this.heroRailSlots.find((s) => s.deploySlot === u.heroDeploySlot);
      if (slot) this.syncHeroRailSlot(slot);
    }
  }

  private allyRangeBonusPx(u: TdUnit): number {
    if (u.side !== 'ally' || u.allyKind !== 'archer') return 0;
    return u.bondFlags?.archerRangeBonusPx ?? 0;
  }

  private effectiveRangeDesign(u: TdUnit): number {
    return u.rangeDesign + this.allyRangeBonusPx(u) / LAYOUT_SCALE;
  }

  private weaponReachPx(u: TdUnit): number {
    return this.effectiveRangeDesign(u) * LAYOUT_SCALE + u.hitRadiusPx * 2;
  }

  private dist(a: TdUnit, b: TdUnit): number {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  }

  /** 代币碰撞圆心（战吼范围、深度加成等均以此为准） */
  private unitTokenCenter(u: TdUnit): { x: number; y: number } {
    return tdUnitTokenCenterXY(u.x, u.y, u.hitRadiusPx);
  }

  private clearUnitAggro(u: TdUnit): void {
    u.aggroTargetId = undefined;
    u.aggroScanCd = 0;
  }

  private tickAggroRescanCd(u: TdUnit, dt: number): void {
    u.aggroScanCd = Math.max(0, (u.aggroScanCd ?? 0) - dt);
  }

  private getLockedAggroTarget(u: TdUnit): TdUnit | null {
    if (u.aggroTargetId == null) return null;
    const t = this.units.find((x) => x.id === u.aggroTargetId && !x.dead);
    if (!t || t.side === u.side) {
      u.aggroTargetId = undefined;
      u.aggroScanCd = 0;
      return null;
    }
    return t;
  }

  /** 有锁定目标则沿用；否则每 {@link TD_AGGRO_RESCAN_SEC} 扫描一次 */
  private pickAggroTarget(u: TdUnit): TdUnit | null {
    const locked = this.getLockedAggroTarget(u);
    if (locked) return locked;
    if ((u.aggroScanCd ?? 0) > 0) return null;
    u.aggroScanCd = TD_AGGRO_RESCAN_SEC;
    const found = this.findTargetInAggro(u);
    u.aggroTargetId = found?.id;
    return found;
  }

  /** 仅在索敌圆内的最近敌方单位（圆心=自身，半径见 {@link tdAggroRadiusPx}） */
  private findTargetInAggro(attacker: TdUnit): TdUnit | null {
    const aggroR = tdAggroRadiusPx(this.effectiveRangeDesign(attacker), attacker.side);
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

  private enemyThunderSlowMult(u: TdUnit): number {
    return (u.thunderSlowT ?? 0) > 0 ? TD_WARRIOR_THUNDER_SLOW_MULT : 1;
  }

  private moveToward(u: TdUnit, tx: number, ty: number, dt: number, speedMult = 1): void {
    const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE * speedMult;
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
    this.tickBondRailAnimations(dt);
    if (this.battlePaused) return;

    this.battleElapsed += dt;

    this.mana = Math.min(TD_MANA_MAX, this.mana + TD_MANA_REGEN_PER_SEC * dt);
    this.redrawManaBarIfNeeded();
    this.refreshHandAffordUiIfNeeded();
    if (this.advanceToastT > 0) {
      this.advanceToastT = Math.max(0, this.advanceToastT - dt);
      if (this.advanceToastT <= 0) this.advanceToast.visible = false;
    }

    this.screenShake = tickScreenShake(this.screenShake, dt, this.world);
    tickMeteorAnims(this.meteorAnims, dt);
    tickThunderClapFx(this.thunderClapFx, dt);
    tickGaleArrowFx(this.galeArrowFx, dt);
    tickHitSparkBursts(this.hitSparks, dt);
    tickTdProjectiles(
      this.projectiles,
      dt,
      (id) => {
        const t = this.units.find((x) => x.id === id);
        if (!t) return undefined;
        return { x: t.x, y: t.y, dead: t.dead, hitRadiusPx: t.hitRadiusPx };
      },
      (id) => this.units.find((x) => x.id === id && !x.dead)?.hitRadiusPx ?? 0,
    );
    tickFloatEntries(this.floatEntries, dt);
    this.tickDeployChannelAndWarCries(dt);
    this.tickAssassinAmbush(dt);
    this.tickMageWarCryChannels(dt);
    this.tickPriestPrayerChannels(dt);
    this.tickKnightHolyStorms(dt);
    tickTdHeroCombat(this.heroCombatHost(), dt);
    this.tickHeroRespawns(dt);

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
    if (this.waveSpawnTimer > TD_WAVE_SPAWN_SEC) return;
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
    if (this.waveSpawnTimer < TD_WAVE_SPAWN_SEC) {
      this.waveClearTimer = 0;
      return;
    }
    if (this.pendingSpawns.length > 0) {
      for (const p of this.pendingSpawns) p.spawn();
      this.pendingSpawns = [];
    }
    this.waveClearTimer += dt;
    if (this.waveClearTimer < TD_WAVE_PAUSE_SEC) return;
    this.waveActive = false;
    this.startWave(this.waveIndex + 1);
  }

  private simStep(dt: number): void {
    for (const u of this.units) {
      if (u.dead) continue;
      if (u.side === 'ally' && !u.isHero && u.lifespanT != null) {
        u.lifespanT = Math.max(0, u.lifespanT - dt);
        if (u.lifespanT <= 0) {
          this.killUnit(u);
          continue;
        }
      }
      if ((u.bloodlustT ?? 0) > 0) {
        u.bloodlustT = Math.max(0, (u.bloodlustT ?? 0) - dt);
        this.ensureBloodlustGlow(u);
        u.bloodlustGlowPhase = (u.bloodlustGlowPhase ?? 0) + dt;
        if (u.bloodlustGlow) {
          tickAllyBondBloodlustGlow(u.bloodlustGlow, dt, u.bloodlustGlowPhase);
        }
      } else if (u.bloodlustGlow) {
        this.clearBloodlustGlow(u);
      }
      if ((u.atkBuffT ?? 0) > 0) {
        u.atkBuffT = Math.max(0, (u.atkBuffT ?? 0) - dt);
      }
      if ((u.fearT ?? 0) > 0) {
        u.fearT = Math.max(0, (u.fearT ?? 0) - dt);
        this.ensureFearSpiralFx(u);
        u.fearSpiralPhase = (u.fearSpiralPhase ?? 0) + dt;
        if (u.fearSpiralFx) {
          tickWarlockFearSpiralFx(u.fearSpiralFx, dt, u.fearSpiralPhase);
        }
      } else if (u.fearSpiralFx) {
        this.clearFearSpiralFx(u);
      }
      if ((u.thunderSlowT ?? 0) > 0) {
        u.thunderSlowT = Math.max(0, (u.thunderSlowT ?? 0) - dt);
      }
      if ((u.mageBlinkCdRem ?? 0) > 0) {
        u.mageBlinkCdRem = Math.max(0, (u.mageBlinkCdRem ?? 0) - dt);
      }
      if ((u.mulanWhirlwindProcLockT ?? 0) > 0) {
        u.mulanWhirlwindProcLockT = Math.max(0, (u.mulanWhirlwindProcLockT ?? 0) - dt);
      }
      if ((u.knightInvulnT ?? 0) > 0) {
        u.knightInvulnT = Math.max(0, (u.knightInvulnT ?? 0) - dt);
      }
      this.tickUnitAttackLunge(u, dt);
      if (u.stunT > 0) {
        u.stunT = Math.max(0, u.stunT - dt);
        if (u.mageWarCryChannel) u.mageWarCryChannel.cancelled = true;
        if (u.priestPrayerChannel) u.priestPrayerChannel.cancelled = true;
        this.clearUnitAggro(u);
        continue;
      }
      if (this.isAssassinAmbushActive(u)) {
        continue;
      }
      if ((u.deployChannelRem ?? 0) > 0) {
        u.deployChannelRem = Math.max(0, (u.deployChannelRem ?? 0) - dt);
        const ratio =
          TD_DEPLOY_CHANNEL_SEC > 0 ? (u.deployChannelRem ?? 0) / TD_DEPLOY_CHANNEL_SEC : 0;
        redrawTokenDeployChannel(u.token, u.hitRadiusPx, ratio);
      } else {
        clearTokenDeployChannel(u.token);
      }
      if ((u.deployHoldT ?? 0) > 0) {
        u.deployHoldT = Math.max(0, (u.deployHoldT ?? 0) - dt);
        continue;
      }
      let atkSpeedMult = (u.bloodlustT ?? 0) > 0 ? (u.bloodlustAtkSpeedMult ?? 1) : 1;
      if (u.side === 'enemy') {
        atkSpeedMult *= this.enemyThunderSlowMult(u);
      }
      u.attackCd = Math.max(0, u.attackCd - dt * atkSpeedMult);

      if (u.side === 'enemy') {
        this.tickEnemyAi(u, dt);
      } else if (u.isHero) {
        this.tickHeroAllyAi(u, dt);
      } else {
        this.tickAllyAi(u, dt);
      }
    }

    this.units = this.units.filter((u) => {
      if (!u.dead) return true;
      this.clearUnitFxAttachments(u);
      u.root.destroy({ children: true });
      return false;
    });
  }

  private tickEnemyAi(u: TdUnit, dt: number): void {
    const slowM = this.enemyThunderSlowMult(u);
    if ((u.fearT ?? 0) > 0) {
      this.clearUnitAggro(u);
      const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE * slowM;
      u.y -= spd * dt;
      u.y = Math.max(TD_PLAYFIELD_TOP + u.hitRadiusPx, u.y);
      u.root.position.set(u.x, u.y);
      return;
    }

    this.tickAggroRescanCd(u, dt);
    const reach = this.weaponReachPx(u);
    const atWall = u.y + u.hitRadiusPx >= TD_WALL_LINE_Y - Math.round(12 * LAYOUT_SCALE);

    if (u.enemyWallLocked) {
      if (atWall) {
        if (u.attackCd <= 0) {
          const wallDmg = Math.min(u.atk, this.wallHp);
          this.beginAttackLungeTowardPoint(u, u.x, TD_WALL_LINE_Y);
          this.wallHp = Math.max(0, this.wallHp - u.atk);
          u.attackCd = u.attackInterval;
          this.spawnWallDamageFloat(u.x, wallDmg);
          this.redrawWallHp();
        }
      } else {
        this.moveToward(u, u.x, TD_WALL_LINE_Y, dt, slowM);
      }
      u.root.position.set(u.x, u.y);
      return;
    }

    const target = this.pickAggroTarget(u);
    if (target) {
      if (this.dist(u, target) <= reach) {
        if (u.attackCd <= 0) {
          this.fireUnitBasicAttack(u, target, u.atk);
          u.attackCd = u.attackInterval;
        }
        u.root.position.set(u.x, u.y);
        return;
      }
      this.moveToward(u, target.x, target.y, dt, slowM);
      return;
    }

    if (atWall) {
      if (u.attackCd <= 0) {
        const wallDmg = Math.min(u.atk, this.wallHp);
        this.beginAttackLungeTowardPoint(u, u.x, TD_WALL_LINE_Y);
        this.wallHp = Math.max(0, this.wallHp - u.atk);
        u.attackCd = u.attackInterval;
        this.spawnWallDamageFloat(u.x, wallDmg);
        this.redrawWallHp();
        u.enemyWallLocked = true;
        u.aggroTargetId = undefined;
      }
      u.root.position.set(u.x, u.y);
      return;
    }

    this.moveToward(u, u.x, TD_WALL_LINE_Y, dt, slowM);
  }

  /** 英雄：150 线巡逻；越过距墙 600 线则拉回 150 */
  private tickHeroAllyAi(u: TdUnit, dt: number): void {
    const patrolY = tdHeroPatrolY(u.hitRadiusPx);
    const recallY = tdHeroRecallY(u.hitRadiusPx);

    if (u.y < recallY) {
      this.moveToward(u, u.x, patrolY, dt);
      u.root.position.set(u.x, u.y);
      return;
    }

    if (u.allyKind === 'priest' && (u.bondFlags?.priestHealCoeff ?? 0) > 0) {
      tickPriestBondHeal(this.heroCombatHost(), u, dt);
    }

    if (u.allyKind === 'archer') {
      this.tickArcherAllyAi(u, dt);
    } else if (u.allyKind === 'shaman') {
      this.tickShamanAllyAi(u, dt);
    } else {
      this.tickHeroDefaultCombatAi(u, dt, recallY);
    }

    if (u.y < recallY) {
      u.y = recallY;
      this.moveToward(u, u.x, patrolY, dt);
    }

    const hasTarget = this.getLockedAggroTarget(u) ?? this.pickAggroTarget(u);
    if (!hasTarget) {
      this.tickHeroHorizontalPatrol(u, dt, patrolY);
    }

    u.root.position.set(u.x, u.y);
  }

  private tickHeroHorizontalPatrol(u: TdUnit, dt: number, patrolY: number): void {
    if (u.heroPatrolDir == null) {
      u.heroPatrolDir = Math.random() < 0.5 ? -1 : 1;
    }
    u.y = patrolY;
    const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
    const minX = TD_PLAYFIELD_LEFT + u.hitRadiusPx;
    const maxX = TD_PLAYFIELD_RIGHT - u.hitRadiusPx;
    u.x += u.heroPatrolDir * spd * dt;
    if (u.x <= minX) {
      u.x = minX;
      u.heroPatrolDir = 1;
    } else if (u.x >= maxX) {
      u.x = maxX;
      u.heroPatrolDir = -1;
    }
    u.x = clampTdX(u.x);
  }

  private tickHeroDefaultCombatAi(u: TdUnit, dt: number, recallY: number): void {
    this.tickAggroRescanCd(u, dt);
    const target = this.pickAggroTarget(u);
    const reach = this.weaponReachPx(u);
    if (!target) return;

    if (this.dist(u, target) <= reach) {
      if (u.attackCd <= 0) {
        this.fireUnitBasicAttack(u, target, u.atk);
        u.attackCd = u.attackInterval / this.allyAttackSpeedMult(u);
      }
      return;
    }

    const ty = Math.max(recallY, target.y);
    this.moveToward(u, target.x, ty, dt);
  }

  private farthestEnemy(from: TdUnit): TdUnit | null {
    let best: TdUnit | null = null;
    let bestD = -1;
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      const d = Math.hypot(e.x - from.x, e.y - from.y);
      if (d > bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private beginKnightCharge(u: TdUnit): void {
    u.knightState = 'charge';
    const t = this.farthestEnemy(u);
    u.knightChargeTargetId = t?.id ?? undefined;
  }

  private endKnightCharge(u: TdUnit, applyCooldown = true): void {
    u.knightState = 'fight';
    u.knightChargeTargetId = undefined;
    if (applyCooldown) u.knightCooldown = KNIGHT_CHARGE_COOLDOWN;
  }

  private tickKnightCharge(u: TdUnit, dt: number): void {
    let tgt = this.units.find((x) => x.id === u.knightChargeTargetId && !x.dead);
    if (!tgt) tgt = this.farthestEnemy(u) ?? undefined;
    if (!tgt) {
      this.endKnightCharge(u);
      return;
    }
    u.knightChargeTargetId = tgt.id;
    const dx = tgt.x - u.x;
    const dy = tgt.y - u.y;
    const dist = Math.hypot(dx, dy) || 1;
    const rSum = u.hitRadiusPx + tgt.hitRadiusPx;
    const hitDist = KNIGHT_CHARGE_HIT_DIST_PX + rSum;
    if (dist <= hitDist) {
      const mult = u.bondFlags?.knightChargeDamageMult ?? 2;
      const dmg = Math.max(1, Math.round(u.atk * mult));
      this.dealDamage(u, tgt, dmg, { attackLunge: true });
      const kLv = this.classLevels.knight ?? 0;
      if (knightHasChargeStun(kLv) && !tgt.bossId) {
        tgt.stunT = Math.max(tgt.stunT, KNIGHT_CHARGE_STUN_SEC);
      }
      this.endKnightCharge(u);
      return;
    }
    const sp = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE * KNIGHT_CHARGE_SPEED_MULT;
    const nx = dx / dist;
    const ny = dy / dist;
    const step = sp * dt;
    const travel = Math.min(step, Math.max(0, dist - hitDist * 0.85));
    u.x += nx * travel;
    u.y += ny * travel;
    u.x = clampTdX(u.x);
    u.y = clampTdUnitY(u.y, u.hitRadiusPx);
    u.root.position.set(u.x, u.y);
  }

  private tickKnightAllyAi(u: TdUnit, dt: number): void {
    if (u.knightState === 'charge') {
      this.tickKnightCharge(u, dt);
      return;
    }
    const kLv = this.classLevels.knight ?? 0;
    u.knightCooldown = Math.max(0, (u.knightCooldown ?? 0) - dt);
    if (knightHasCharge(kLv) && (u.knightCooldown ?? 0) <= 0) {
      const far = this.farthestEnemy(u);
      if (far) {
        const farDist = Math.hypot(far.x - u.x, far.y - u.y);
        if (farDist > KNIGHT_CHARGE_MIN_DIST_PX) {
          this.beginKnightCharge(u);
          this.tickKnightCharge(u, dt);
          return;
        }
      }
    }
    this.tickAggroRescanCd(u, dt);
    const target = this.pickAggroTarget(u);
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
        this.fireUnitBasicAttack(u, target, u.atk);
        u.attackCd = u.attackInterval / this.allyAttackSpeedMult(u);
      }
      u.root.position.set(u.x, u.y);
      return;
    }
    this.moveToward(u, target.x, target.y, dt);
  }

  private tickAllyAi(u: TdUnit, dt: number): void {
    if (u.allyKind === 'priest' && (u.bondFlags?.priestHealCoeff ?? 0) > 0) {
      tickPriestBondHeal(this.heroCombatHost(), u, dt);
    }
    if (u.allyKind === 'archer') {
      this.tickArcherAllyAi(u, dt);
      return;
    }
    if (u.allyKind === 'shaman') {
      this.tickShamanAllyAi(u, dt);
      return;
    }
    if (u.allyKind === 'knight') {
      this.tickKnightAllyAi(u, dt);
      return;
    }
    this.tickAggroRescanCd(u, dt);
    const target = this.pickAggroTarget(u);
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
        this.fireUnitBasicAttack(u, target, u.atk);
        u.attackCd = u.attackInterval / this.allyAttackSpeedMult(u);
      }
      u.root.position.set(u.x, u.y);
      return;
    }

    this.moveToward(u, target.x, target.y, dt);
  }

  private allyNeedsHeal(u: TdUnit): boolean {
    return u.hp < u.maxHp;
  }

  private tryCastShamanHealWave(shaman: TdUnit): boolean {
    const n = shamanBondHealWaveTargets(this.classLevels.shaman ?? 0);
    const ranked = this.units
      .filter((a) => !a.dead && a.side === 'ally' && this.allyNeedsHeal(a))
      .map((a) => ({ a, pct: a.hp / Math.max(1, a.maxHp) }))
      .sort((p, q) => p.pct - q.pct);
    if (!ranked.length) return false;
    const heal = Math.max(1, Math.round(shaman.atk * SHAMAN_HEAL_WAVE_ATK_MULT));
    for (const { a } of ranked.slice(0, n)) {
      this.applyHeal(a, heal);
    }
    return true;
  }

  private pickShamanLightningTarget(shaman: TdUnit): TdUnit | null {
    const tgt = this.pickAggroTarget(shaman) ?? this.nearestEnemyTo(shaman);
    if (!tgt) return null;
    if (this.dist(shaman, tgt) > this.weaponReachPx(shaman)) return null;
    return tgt;
  }

  private nearestEnemyTo(u: TdUnit): TdUnit | null {
    let best: TdUnit | null = null;
    let bestD = Infinity;
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy') continue;
      const d = this.dist(u, e);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private castShamanLightningBolt(shaman: TdUnit, target: TdUnit): void {
    const dmg = Math.max(1, Math.round(shaman.atk * SHAMAN_LIGHTNING_BOLT_ATK_MULT));
    this.queueAllyProjectile(shaman, target, 'ally_shaman_lightning', (a, t) => {
      this.dealDamage(a, t, dmg);
    });
  }

  /** 萨满：治疗波与闪电箭交替（与 HeyBro 一致），非普攻 */
  private tickShamanAllyAi(u: TdUnit, dt: number): void {
    this.tickAggroRescanCd(u, dt);
    u.shamanAbilityCd = Math.max(0, (u.shamanAbilityCd ?? 0) - dt);

    if ((u.shamanAbilityCd ?? 0) <= 0) {
      const phase = u.shamanAbilityPhase ?? 'heal';
      if (phase === 'heal') {
        this.tryCastShamanHealWave(u);
        u.shamanAbilityPhase = 'bolt';
      } else {
        const tgt = this.pickShamanLightningTarget(u);
        if (tgt) this.castShamanLightningBolt(u, tgt);
        u.shamanAbilityPhase = 'heal';
      }
      u.shamanAbilityCd = Math.max(0.35, u.attackInterval / this.allyAttackSpeedMult(u));
    }

    const target = this.pickAggroTarget(u) ?? this.nearestEnemyTo(u);
    const reach = this.weaponReachPx(u);
    if (!target) {
      const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
      u.y -= spd * dt;
      u.y = clampTdUnitY(u.y, u.hitRadiusPx);
      u.root.position.set(u.x, u.y);
      return;
    }

    if (this.dist(u, target) > reach) {
      this.moveToward(u, target.x, target.y, dt);
    } else {
      u.root.position.set(u.x, u.y);
    }
  }

  private computeArcherBasicDamage(archer: TdUnit, target: TdUnit): number {
    const cap = archer.bondFlags?.archerFocusCap ?? 0;
    if (cap <= 0) {
      return Math.max(1, archer.atk);
    }
    if (archer.archerFocusTargetId !== target.id) {
      archer.archerFocusTargetId = target.id;
      archer.archerFocusStacks = 0;
    }
    archer.archerFocusStacks = Math.min(cap, (archer.archerFocusStacks ?? 0) + 1);
    const mult = 1 + (archer.archerFocusStacks ?? 0) * TD_ARCHER_FOCUS_DMG_PER_STACK;
    return Math.max(1, Math.round(archer.atk * mult));
  }

  private tickArcherAllyAi(u: TdUnit, dt: number): void {
    this.tickAggroRescanCd(u, dt);
    const target = this.pickAggroTarget(u);
    const reach = this.weaponReachPx(u);
    const bf = u.bondFlags;

    if (!target) {
      const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
      u.y -= spd * dt;
      u.y = clampTdUnitY(u.y, u.hitRadiusPx);
      u.root.position.set(u.x, u.y);
      return;
    }

    const dist = this.dist(u, target);

    if (bf?.archerAutoKite && dist <= reach) {
      const kiteThreshold = reach * TD_ARCHER_KITE_MIN_RANGE_RATIO;
      if (dist < kiteThreshold) {
        const spd = u.moveSpeed * BATTLE_MOVE_SPEED_MULT * LAYOUT_SCALE;
        u.y += spd * dt;
        u.y = clampTdUnitY(u.y, u.hitRadiusPx);
        u.root.position.set(u.x, u.y);
        return;
      }
    }

    if (dist <= reach) {
      if (u.attackCd <= 0) {
        this.queueAllyProjectile(u, target, 'ally_archer', (a, t) => {
          const dmg = this.computeArcherBasicDamage(a, t);
          this.dealDamage(a, t, dmg);
          const everyN = a.bondFlags?.archerPierceEveryNAttacks ?? 0;
          if (everyN > 0) {
            a.archerAttackCount = (a.archerAttackCount ?? 0) + 1;
            if (a.archerAttackCount % everyN === 0) {
              this.castArcherPierceArrow(a);
            }
          }
        });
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

  private applyMageSplashOnHit(attacker: TdUnit, primary: TdUnit): void {
    const r = attacker.bondFlags?.mageSplashRadiusPx ?? 0;
    if (r <= 0 || attacker.allyKind !== 'mage') return;
    const splash = Math.max(1, Math.round(attacker.atk * TD_MAGE_SPLASH_DMG_RATIO));
    for (const e of this.units) {
      if (e.dead || e.side !== 'enemy' || e.id === primary.id) continue;
      if (this.dist(attacker, e) <= r + e.hitRadiusPx) {
        this.dealDamage(attacker, e, splash, { skipMageSplash: true });
      }
    }
  }

  private countAlliesNear(x: number, y: number, radiusPx: number, excludeId: number): number {
    let n = 0;
    for (const u of this.units) {
      if (u.dead || u.side !== 'ally' || u.id === excludeId) continue;
      if (Math.hypot(u.x - x, u.y - y) <= radiusPx + u.hitRadiusPx) n++;
    }
    return n;
  }

  private tryMageBlinkOnDamaged(mage: TdUnit): void {
    if ((mage.mageBlinkCdRem ?? 0) > 0) return;
    const maxPx = TD_MAGE_BLINK_MAX_DESIGN * LAYOUT_SCALE;
    const dirs = [
      { dx: 0, dy: 1 },
      { dx: -0.75, dy: 1 },
      { dx: 0.75, dy: 1 },
      { dx: -1, dy: 0.85 },
      { dx: 1, dy: 0.85 },
    ];
    const crowdR = Math.round(72 * LAYOUT_SCALE);
    let best: { x: number; y: number; score: number } | null = null;
    for (const d of dirs) {
      const len = Math.hypot(d.dx, d.dy) || 1;
      const nx = clampTdX(mage.x + (d.dx / len) * maxPx);
      const ny = clampTdUnitY(mage.y + (d.dy / len) * maxPx, mage.hitRadiusPx);
      if (ny <= mage.y + Math.round(6 * LAYOUT_SCALE)) continue;
      const score = this.countAlliesNear(nx, ny, crowdR, mage.id);
      if (!best || score < best.score) best = { x: nx, y: ny, score };
    }
    if (!best) return;
    const x0 = mage.x;
    const y0 = mage.y;
    mage.x = best.x;
    mage.y = best.y;
    mage.root.position.set(mage.x, mage.y);
    mage.mageBlinkCdRem = TD_MAGE_BLINK_CD_SEC;
    spawnBlinkAfterimage(this.fxLayer, x0, y0, mage.x, mage.y);
  }

  private dealDamage(
    attacker: TdUnit,
    target: TdUnit,
    raw: number,
    opts?: {
      forceCrit?: boolean;
      critMult?: number;
      skipMageSplash?: boolean;
      attackLunge?: boolean;
    },
  ): void {
    if (opts?.attackLunge) this.beginAttackLunge(attacker, target);
    if (target.side === 'ally' && this.isAssassinAmbushActive(target)) return;

    let dmg = raw;
    if (attacker.side === 'ally' && (attacker.atkBuffT ?? 0) > 0) {
      dmg = Math.max(1, Math.round(dmg * (attacker.atkBuffMult ?? 1)));
    }
    if (opts?.forceCrit) {
      dmg = Math.max(1, Math.round(dmg * (opts.critMult ?? 1.5)));
    }
    if (attacker.side === 'ally' && !attacker.isHero) {
      const outS = tdDeployDepthBonusStrength(this.unitTokenCenter(attacker).y);
      dmg = Math.max(1, Math.round(dmg * tdDeployDepthOutgoingMult(outS)));
    }
    let blocked = false;
    const bf = target.bondFlags;
    if (target.side === 'ally' && bf && bf.warriorBlockChance > 0) {
      const ranged = isRangedUnit(attacker.rangeDesign);
      if (!ranged || bf.warriorBlocksRanged) {
        if (Math.random() < bf.warriorBlockChance) {
          blocked = true;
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
    if (target.side === 'ally' && !target.isHero && (target.knightInvulnT ?? 0) > 0) {
      dmg = 0;
    }
    if (target.side === 'ally' && !target.isHero && dmg > 0) {
      const inS = tdDeployDepthBonusStrength(this.unitTokenCenter(target).y);
      dmg = Math.max(0, Math.round(dmg * tdDeployDepthIncomingMult(inS)));
    }
    if (target.mageWarCryChannel && dmg > 0) {
      target.mageWarCryChannel.cancelled = true;
    }
    if (target.priestPrayerChannel && dmg > 0) {
      target.priestPrayerChannel.cancelled = true;
    }
    const shieldBefore = target.shield ?? 0;
    let shieldAbsorb = 0;
    if (target.side === 'ally' && shieldBefore > 0) {
      let remain = dmg;
      if (shieldBefore >= remain) {
        target.shield = shieldBefore - remain;
        shieldAbsorb = remain;
        remain = 0;
      } else {
        shieldAbsorb = shieldBefore;
        remain -= shieldBefore;
        target.shield = 0;
      }
      dmg = remain;
    }
    const hpDmg = dmg;
    if (hpDmg > 0) target.hp -= hpDmg;

    let floatStack = 0;
    if (blocked) {
      this.spawnUnitFloat(target, '格挡', 'block', floatStack++);
    }
    if (shieldAbsorb > 0) {
      this.spawnUnitFloat(target, `-${shieldAbsorb}`, 'shield', floatStack++);
    }
    if (hpDmg > 0) {
      const isCrit = !!opts?.forceCrit;
      const isMagic = attacker.side === 'ally' && attacker.allyKind === 'mage';
      const kind = isCrit ? 'crit' : isMagic ? 'magic' : 'damage';
      const label = isCrit ? `-${hpDmg}!` : `-${hpDmg}`;
      this.spawnUnitFloat(target, label, kind, floatStack++);
      this.hitSparks.push(spawnHitSparkBurst(this.fxLayer, target.x, target.y));
    }
    if (attacker.side === 'ally' && target.side === 'enemy' && dmg > 0) {
      if (!opts?.skipMageSplash) this.applyMageSplashOnHit(attacker, target);
      onTdHeroAllyHitEnemy(this.heroCombatHost(), attacker, target);
    }
    if (
      dmg > 0 &&
      target.side === 'ally' &&
      target.allyKind === 'mage' &&
      target.hp > 0 &&
      target.bondFlags?.mageBlinkOnHit
    ) {
      this.tryMageBlinkOnDamaged(target);
    }
    if (target.hp <= 0) {
      if (
        target.side === 'ally' &&
        target.allyKind === 'knight' &&
        (target.knightDeathDenyLeft ?? 0) > 0
      ) {
        target.knightDeathDenyLeft = (target.knightDeathDenyLeft ?? 1) - 1;
        target.hp = Math.max(1, Math.round(target.maxHp * knightDeathDenyHealRatio()));
        target.knightInvulnT = knightDeathDenyInvulnSec();
        this.spawnUnitFloat(target, '圣佑', 'heal');
      } else if (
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
    const cid = this.run.bookChapterId;
    const bookPct = bookChapterStrengthPercent(cid);
    const mult = tdWaveStatMult(cid, this.waveIndex);
    const spawnRate = tdWaveSpawnRatePerSec(this.waveIndex, cid);
    const legacyIdx = tdWaveLegacyScaleIndex(this.waveIndex);
    this.waveText.text =
      `第 ${this.waveIndex + 1}/${TD_WAVE_COUNT} 波 · 关卡${bookPct}% · 进度${legacyIdx}/${INTRA_CHAPTER_LEGACY_INDEX_MAX} · ${spawnRate.toFixed(1)}只/秒 · 波倍${mult.toFixed(2)}×`;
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
    this.closeBondDetail();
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
    this.closeBondDetail();
    this.finished = true;
    this.run.playerHp = 0;
    this.onFinish({
      perfect: false,
      enemyHpRatioRemaining: 1,
      elapsed: this.battleElapsed,
    });
  }
}
