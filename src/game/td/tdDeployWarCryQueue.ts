import type { TdClassKind } from './tdBattleConfig';

export type PendingDeployWarCry = {
  remainSec: number;
  kind: TdClassKind;
  deployX: number;
  deployY: number;
  spawnedUnitIds: number[];
};
