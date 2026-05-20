import allyBondDescDoc from './config/allyBondDescriptions.json';
import { allBondStacks, type BoardSlot } from './battleBonds';
import { ALLY_CLASSES } from './constants';
import type { ArtifactKind } from './strategyTypes';
import type { AllyClass } from './types';
import { ALLY_DEFS } from './unitDefs';

/** 塔防进阶阈值：每召唤一次该职业 +1 阶，达到阈值解锁对应机制 */
export const ADVANCE_TIER_THRESHOLDS = [3, 6, 10, 15, 21] as const;
export type AdvanceTierThreshold = (typeof ADVANCE_TIER_THRESHOLDS)[number];

/** @deprecated 使用 {@link ADVANCE_TIER_THRESHOLDS} */
export const BOND_TIER_THRESHOLDS = ADVANCE_TIER_THRESHOLDS;
export type BondTierThreshold = AdvanceTierThreshold;

export function allyBondDisplayName(kind: AllyClass): string {
  return ALLY_DEFS[kind].name;
}

export function advanceTierActive(advanceLv: number, tier: AdvanceTierThreshold): boolean {
  return advanceLv >= tier;
}

/** @deprecated 使用 {@link advanceTierActive} */
export function bondTierActive(stackSum: number, tier: BondTierThreshold): boolean {
  return advanceTierActive(stackSum, tier);
}

/** 1–2 阶左侧等级/描边色 */
export const ADVANCE_LOW_LEVEL_ACCENT = 0xffffff;

/** 进阶等级展示色：1–2 阶白；≥3 阶按已激活最高档位 */
export function advanceLevelDisplayColor(advanceLv: number): number {
  if (advanceLv >= 1 && advanceLv <= 2) return ADVANCE_LOW_LEVEL_ACCENT;
  const tier = highestAdvanceTierAtLevel(advanceLv);
  return tier ? advanceTierAccentColor(tier) : ADVANCE_LOW_LEVEL_ACCENT;
}

/** 进阶档位描边/高亮色（3 绿 / 6 蓝 / 10 紫 / 15 橙 / 21 红） */
export function advanceTierAccentColor(tier: AdvanceTierThreshold): number {
  switch (tier) {
    case 3:
      return 0x22c55e;
    case 6:
      return 0x3b82f6;
    case 10:
      return 0xa855f7;
    case 15:
      return 0xf97316;
    case 21:
      return 0xef4444;
    default:
      return 0x94a3b8;
  }
}

/** 当前进阶等级已激活的最高档位（无则 null） */
export function highestAdvanceTierAtLevel(advanceLv: number): AdvanceTierThreshold | null {
  let best: AdvanceTierThreshold | null = null;
  for (const t of ADVANCE_TIER_THRESHOLDS) {
    if (advanceLv >= t) best = t;
  }
  return best;
}

/** @deprecated 使用 {@link highestAdvanceTierAtLevel} */
export function highestBondTierAtLevel(lv: number): BondTierThreshold | null {
  return highestAdvanceTierAtLevel(lv);
}

/** @deprecated 使用 {@link advanceTierAccentColor} */
export const bondTierAccentColor = advanceTierAccentColor;

export function advanceTierChipLabel(tier: AdvanceTierThreshold): string {
  return `${tier} 阶`;
}

/** @deprecated 使用 {@link advanceTierChipLabel} */
export function bondTierChipLabel(tier: BondTierThreshold): string {
  return advanceTierChipLabel(tier);
}

/** 与代码一致的中文说明（来自 allyBondDescriptions.json） */
export function advanceTierFullDesc(kind: AllyClass, tier: AdvanceTierThreshold): string {
  return BOND_FULL_DESC[kind][tier];
}

/** @deprecated 使用 {@link advanceTierFullDesc} */
export function bondTierFullDesc(kind: AllyClass, tier: BondTierThreshold): string {
  return advanceTierFullDesc(kind, tier);
}

type AllyBondDescriptionsDoc = {
  basicSkillByAllyClass?: Record<string, string>;
  byAllyClass: Record<string, Record<string, string>>;
};

function loadAllyBasicSkillFromConfig(): Record<AllyClass, string> {
  const raw = (allyBondDescDoc as AllyBondDescriptionsDoc).basicSkillByAllyClass;
  if (!raw || typeof raw !== 'object') {
    throw new Error('[bondCopy] allyBondDescriptions.json 缺少 basicSkillByAllyClass 对象');
  }
  const out = {} as Record<AllyClass, string>;
  for (const kind of ALLY_CLASSES) {
    const s = raw[kind];
    if (typeof s !== 'string' || !s.trim()) {
      throw new Error(`[bondCopy] allyBondDescriptions.json basicSkillByAllyClass 缺少或为空: ${kind}`);
    }
    out[kind] = s;
  }
  return out;
}

function loadBondFullDescFromConfig(): Record<AllyClass, Record<BondTierThreshold, string>> {
  const raw = allyBondDescDoc.byAllyClass as Record<string, Record<string, string>>;
  const out = {} as Record<AllyClass, Record<BondTierThreshold, string>>;
  for (const kind of ALLY_CLASSES) {
    const row = raw[kind];
    if (!row) {
      throw new Error(`[bondCopy] allyBondDescriptions.json 缺少职业: ${kind}`);
    }
    const tiers = {} as Record<AdvanceTierThreshold, string>;
    for (const t of ADVANCE_TIER_THRESHOLDS) {
      const s = row[String(t)];
      if (!s) {
        throw new Error(`[bondCopy] allyBondDescriptions.json 缺少 ${kind} 进阶 ${t}`);
      }
      tiers[t] = s;
    }
    out[kind] = tiers;
  }
  return out;
}

const BOND_FULL_DESC: Record<AllyClass, Record<AdvanceTierThreshold, string>> =
  loadBondFullDescFromConfig();

const ALLY_BASIC_SKILL_DESC: Record<AllyClass, string> = loadAllyBasicSkillFromConfig();

/** 各职业基础战斗方式（招募/规则浮层与战斗详情顶部；文案来自 allyBondDescriptions.json） */
export function allyBasicSkillDesc(kind: AllyClass): string {
  return ALLY_BASIC_SKILL_DESC[kind];
}

/** 备战神器在战斗中的邻格加成（与 BattleScreen 逻辑一致） */
export const ARTIFACT_BATTLE_DESC: Record<ArtifactKind, string> = {
  holy_grail: '圣杯：备战界面中，放在圣杯正上方格子里的我方单位，入场时暴击率+20%。',
  shelter: '庇护衣：放在庇护衣正下方格子里的我方单位，入场时生命+50%。',
  cross_star: '十字星：放在十字星的上下左右四格的我方单位，入场时攻击+20%。',
  revenge_spirit:
    '复仇之魂：与神器上下左右相邻的格子，每有一格有我方单位计 1 次链接（最多计 4 次）。战斗开场：每个被计链接的我方格子上的单位失去当前生命值的 20%（至少保留 1）；随后敌方全体再失去「6%×链接次数」的当前生命（每场至少扣 1）。',
};

export function allAllyClassesOrdered(): readonly AllyClass[] {
  return ALLY_CLASSES;
}

/** 羁绊列表：当前棋盘层数多的职业靠前（同层数保持 `ALLY_CLASSES` 顺序） */
export function allyClassesOrderedByBondStacks(board: readonly BoardSlot[]): AllyClass[] {
  const stacks = allBondStacks(board);
  return [...ALLY_CLASSES].sort((a, b) => {
    const d = stacks[b] - stacks[a];
    if (d !== 0) return d;
    return ALLY_CLASSES.indexOf(a) - ALLY_CLASSES.indexOf(b);
  });
}
