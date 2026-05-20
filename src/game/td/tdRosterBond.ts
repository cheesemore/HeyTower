import { TD_ROSTER_LOCK_SIZE, type TdClassKind } from './tdBattleConfig';

/** 全职业羁绊档位（取已达成最高档，不与低档叠加） */
export const TD_ROSTER_BOND_TIER_DEFS = [
  { tier: 1, label: '羁绊1', desc: '上阵过5个职业', hpAtkBonus: 0.1 },
  { tier: 2, label: '羁绊2', desc: '5个职业达到3阶', hpAtkBonus: 0.3, minAdvance: 3 },
  { tier: 3, label: '羁绊3', desc: '5个职业6阶', hpAtkBonus: 0.6, minAdvance: 6 },
  { tier: 4, label: '羁绊4', desc: '5个职业10阶', hpAtkBonus: 1, minAdvance: 10 },
] as const;

export type TdRosterBondContext = {
  rosterKinds: readonly TdClassKind[];
  classLevels: Record<TdClassKind, number>;
};

export type TdRosterBondUiState = {
  achievedTier: number;
  displayTier: number;
  label: string;
  desc: string;
  hpAtkBonus: number;
  progress: number;
  target: number;
  isMax: boolean;
};

function rosterFive(rosterKinds: readonly TdClassKind[]): TdClassKind[] {
  return rosterKinds.slice(0, TD_ROSTER_LOCK_SIZE);
}

function countAtAdvance(
  roster: readonly TdClassKind[],
  classLevels: Record<TdClassKind, number>,
  minAdvance: number,
): number {
  return roster.filter((k) => (classLevels[k] ?? 0) >= minAdvance).length;
}

/** 已生效的最高羁绊档（0 = 无加成） */
export function tdRosterBondAchievedTier(
  rosterKinds: readonly TdClassKind[],
  classLevels: Record<TdClassKind, number>,
): number {
  if (rosterKinds.length < TD_ROSTER_LOCK_SIZE) return 0;
  const roster = rosterFive(rosterKinds);
  if (countAtAdvance(roster, classLevels, 10) >= TD_ROSTER_LOCK_SIZE) return 4;
  if (countAtAdvance(roster, classLevels, 6) >= TD_ROSTER_LOCK_SIZE) return 3;
  if (countAtAdvance(roster, classLevels, 3) >= TD_ROSTER_LOCK_SIZE) return 2;
  return 1;
}

/** 与职业升阶加成相加：如羁绊 +100%、升阶 +50% → 总 +150%（乘算为 1 + 1 + 0.5） */
export function tdRosterBondHpAtkBonus(ctx: TdRosterBondContext): number {
  const tier = tdRosterBondAchievedTier(ctx.rosterKinds, ctx.classLevels);
  if (tier <= 0) return 0;
  return TD_ROSTER_BOND_TIER_DEFS[tier - 1]!.hpAtkBonus;
}

export function tdRosterBondUiState(
  rosterKinds: readonly TdClassKind[],
  classLevels: Record<TdClassKind, number>,
): TdRosterBondUiState {
  const achieved = tdRosterBondAchievedTier(rosterKinds, classLevels);
  const roster = rosterFive(rosterKinds);

  if (achieved >= 4) {
    const def = TD_ROSTER_BOND_TIER_DEFS[3]!;
    return {
      achievedTier: 4,
      displayTier: 4,
      label: def.label,
      desc: def.desc,
      hpAtkBonus: def.hpAtkBonus,
      progress: TD_ROSTER_LOCK_SIZE,
      target: TD_ROSTER_LOCK_SIZE,
      isMax: true,
    };
  }

  const displayTier = achieved + 1;
  const def = TD_ROSTER_BOND_TIER_DEFS[displayTier - 1]!;
  let progress = 0;
  if (displayTier === 1) {
    progress = rosterKinds.length;
  } else {
    const minAdv =
      'minAdvance' in def ? (def.minAdvance as number) : 0;
    progress = countAtAdvance(roster, classLevels, minAdv);
  }

  return {
    achievedTier: achieved,
    displayTier,
    label: def.label,
    desc: def.desc,
    hpAtkBonus: def.hpAtkBonus,
    progress: Math.min(progress, TD_ROSTER_LOCK_SIZE),
    target: TD_ROSTER_LOCK_SIZE,
    isMax: false,
  };
}

export function formatTdRosterBondLine(state: TdRosterBondUiState): string {
  const pct = Math.round(state.hpAtkBonus * 100);
  const tag = state.isMax ? `${state.label}（MAX）` : state.label;
  return `${tag}  ${state.desc}  生命+${pct}% 攻击+${pct}%  (${state.progress}/${state.target})`;
}
