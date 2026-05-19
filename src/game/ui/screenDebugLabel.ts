import { Container, Text } from 'pixi.js';
import { GAME_WIDTH, LAYOUT_SCALE } from '../constants';

const LABELS: Record<string, string> = {
  TitleScreen: '封面',
  ChapterSelectScreen: '章节选择',
  TdBattleScreen: '塔防战斗',
  ChapterRunSettlementScreen: '章节结算',
  StrengthenScreen: '强化',
  GearFarmScreen: '刷装',
  AssetLoadingScreen: '加载',
};

export function attachScreenDebugLabel(screen: Container, key: keyof typeof LABELS | string): void {
  if (!import.meta.env.DEV) return;
  const label = LABELS[key] ?? key;
  const t = new Text({
    text: label,
    style: {
      fontFamily: 'monospace',
      fontSize: Math.round(14 * LAYOUT_SCALE),
      fill: 0x94a3b8,
    },
  });
  t.alpha = 0.65;
  t.position.set(8, GAME_WIDTH > 900 ? 8 : 8);
  screen.addChild(t);
}
