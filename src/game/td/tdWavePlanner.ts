import { mobIdsForBookChapter } from '../bookChapterConfig';
import { INTRA_CHAPTER_LEGACY_INDEX_MAX } from '../gearItems';
import { roundsForBookChapter } from '../roundConfig';
import { mulberry32 } from '../seedRandom';
import type { BossId, CombatEnemyWave, RoundMeta } from '../types';
import { getWowMob, wowFinalBossNameCn, wowMobEnemyPaint } from '../wowBookData';
import { TD_WAVE_COUNT, TD_WAVE_SPAWN_SEC } from './tdBattleConfig';
import { tdWaveMinionCountForChapter } from './tdChapterBattleConfig';

function pickThreeMobIdsFromPool(pool: readonly string[], rnd: () => number): [string, string, string] {
  const n = pool.length;
  if (!n) {
    throw new Error('[tdWavePlanner] mob pool empty');
  }
  let i0: number;
  let i1: number;
  let i2: number;
  if (n >= 3) {
    const ix = Array.from({ length: n }, (_, i) => i);
    for (let i = ix.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const t = ix[i]!;
      ix[i] = ix[j]!;
      ix[j] = t;
    }
    i0 = ix[0]!;
    i1 = ix[1]!;
    i2 = ix[2]!;
  } else if (n === 2) {
    i0 = 0;
    i1 = 1;
    i2 = rnd() < 0.5 ? 0 : 1;
  } else {
    i0 = 0;
    i1 = 0;
    i2 = 0;
  }
  return [pool[i0]!, pool[i1]!, pool[i2]!];
}

function normalWaveFromWowMobPool(
  total: number,
  mobIds: readonly string[],
  rnd: () => number,
): CombatEnemyWave[] {
  const kinds = pickThreeMobIdsFromPool(mobIds, rnd);

  let c0 = Math.max(1, Math.round(total * 0.52));
  let c1 = Math.max(1, Math.round(total * 0.3));
  let c2 = total - c0 - c1;
  if (c2 < 1) {
    c2 = 1;
    c1 = Math.max(1, total - c0 - c2);
  }
  if (c0 + c1 + c2 > total) {
    let over = c0 + c1 + c2 - total;
    while (over > 0 && c0 > 1) {
      c0--;
      over--;
    }
    while (over > 0 && c1 > 1) {
      c1--;
      over--;
    }
  }
  while (c0 + c1 + c2 < total) c0++;

  const row = (id: string, count: number): CombatEnemyWave => {
    const mob = getWowMob(id);
    const paint = mob ? wowMobEnemyPaint(mob) : 'grunt';
    return { type: paint, count, wowMobId: id };
  };

  const out: CombatEnemyWave[] = [];
  if (c0 > 0) out.push(row(kinds[0]!, c0));
  if (c1 > 0) out.push(row(kinds[1]!, c1));
  if (c2 > 0) out.push(row(kinds[2]!, c2));
  return out;
}

function waveSeed(bookChapterId: number, waveIndex: number): number {
  return (bookChapterId >>> 0) * 1000003 + (waveIndex >>> 0) * 7919 + 90210;
}

function effectiveMobPool(bookChapterId: number): readonly string[] {
  let pool = mobIdsForBookChapter(bookChapterId);
  if (pool.length > 0) return pool;
  pool = mobIdsForBookChapter(1);
  return pool.length > 0 ? pool : ['mob_ragefire_trogg'];
}

/** 波次 0…19 映射到旧 16 节点难度轴 0…15（第 20 波首领用 15） */
export function tdWaveLegacyScaleIndex(waveIndex: number, totalWaves = TD_WAVE_COUNT): number {
  const w = Math.max(0, Math.min(totalWaves - 1, Math.floor(waveIndex)));
  if (totalWaves <= 1) return 0;
  return Math.min(
    INTRA_CHAPTER_LEGACY_INDEX_MAX,
    Math.round((w / (totalWaves - 1)) * INTRA_CHAPTER_LEGACY_INDEX_MAX),
  );
}

export function tdChapterForBook(bookChapterId: number): 1 | 2 | 3 {
  const rounds = roundsForBookChapter(bookChapterId);
  const ch = rounds[0]?.chapter ?? 1;
  return ch === 2 || ch === 3 ? ch : 1;
}

export type TdWavePlan = {
  waveIndex: number;
  enemies: CombatEnemyWave[];
  legacyScaleIndex: number;
  chapter: 1 | 2 | 3;
  isBossWave: boolean;
};

/** 规划单波敌阵（waveIndex 0…18 小怪混合，19 为关底首领） */
export function planTdWave(bookChapterId: number, waveIndex: number): TdWavePlan {
  const chapter = tdChapterForBook(bookChapterId);
  const legacyScaleIndex = tdWaveLegacyScaleIndex(waveIndex);
  const isBossWave = waveIndex >= TD_WAVE_COUNT - 1;

  if (isBossWave) {
    const bossId: BossId = 'white';
    const wowBossDisplayName = wowFinalBossNameCn(bookChapterId);
    return {
      waveIndex,
      legacyScaleIndex,
      chapter,
      isBossWave: true,
      enemies: [
        {
          type: 'boss',
          count: 1,
          bossId,
          wowBossDisplayName: wowBossDisplayName || undefined,
        },
      ],
    };
  }

  const pool = effectiveMobPool(bookChapterId);
  const rnd = mulberry32(waveSeed(bookChapterId, waveIndex));
  const enemies = normalWaveFromWowMobPool(
    tdWaveMinionCountForChapter(bookChapterId, waveIndex, TD_WAVE_SPAWN_SEC),
    pool,
    rnd,
  );

  return {
    waveIndex,
    legacyScaleIndex,
    chapter,
    isBossWave: false,
    enemies,
  };
}

export function totalMinionsInWave(plan: TdWavePlan): number {
  let n = 0;
  for (const w of plan.enemies) {
    if (w.type !== 'boss') n += w.count;
  }
  return n;
}

/** 与旧流程兼容：供测试页等引用 */
export function tdWaveAsRoundMeta(plan: TdWavePlan): Pick<RoundMeta, 'chapter' | 'enemies' | 'kind'> {
  return {
    chapter: plan.chapter,
    enemies: plan.enemies,
    kind: plan.isBossWave ? 'boss' : 'normal',
  };
}
