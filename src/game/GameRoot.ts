import { Application, Container } from 'pixi.js';
import { layoutGameStage } from './layoutStage';
import type { BattleOutcome } from './types';
import { RunState } from './runState';
import { TdBattleScreen } from './screens/TdBattleScreen';
import { ChapterSelectScreen } from './screens/ChapterSelectScreen';
import { ChapterRunSettlementScreen } from './screens/ChapterRunSettlementScreen';
import { ModalLayer } from './screens/ModalLayer';
import { GearFarmScreen } from './screens/GearFarmScreen';
import { StrengthenScreen } from './screens/StrengthenScreen';
import { TitleScreen } from './screens/TitleScreen';
import {
  cheatChapterFullClearWithStar,
  getChapterStarFilledCount,
  markChapterFullyCleared,
  recordChapterClearStar,
} from './chapterProgressStorage';
import { syncLotteryTicketsFromChapterProgress } from './heroMetaStorage';
import { clearAllLocalGameSaveData } from './gameSaveClear';
import { preloadEnemyTextures } from './enemyBodyFactory';
import { preloadAllyPortraitTextures } from './allyPortraitAssets';
import { preloadHeroPortraitTextures } from './heroPortraitAssets';
import { TD_WAVE_COUNT } from './td/tdBattleConfig';

export class GameRoot extends Container {
  readonly run = new RunState();
  private readonly app: Application;
  private readonly layer = new Container();
  private readonly modal: ModalLayer;

  constructor(app: Application) {
    super();
    this.app = app;
    this.modal = new ModalLayer();
    this.sortableChildren = true;
    this.layer.zIndex = 0;
    this.addChild(this.layer);
    this.modal.zIndex = 1000;
    this.addChild(this.modal);
    this.showTitle();
  }

  getModalLayer(): ModalLayer {
    return this.modal;
  }

  private showTitle(): void {
    this.clearLayer();
    this.layer.addChild(
      new TitleScreen(this.app, () => {
        this.clearLayer();
        this.showChapterSelect();
      }, undefined, { onRequestClearSave: () => this.promptClearAllLocalSave() }),
    );
  }

  private promptClearAllLocalSave(): void {
    this.modal.confirmDestructive(
      '将删除本机全部游戏存档：\n\n· 关卡进度与评价星\n· 已获得英雄与上阵\n· 招募记录\n· 职业碎片与等级\n· 副本刷装体力\n· 已装备与背包装备\n\n此操作不可恢复。\n是否继续？',
      () => {
        this.modal.confirmDestructive(
          '请再次确认：\n\n真的要清除全部本地存档？',
          () => {
            clearAllLocalGameSaveData();
            this.modal.alert('本地存档已清除。之后进入游戏将按新手状态加载。', () => {});
          },
          () => {},
          { confirmText: '确认清除' },
        );
      },
      undefined,
      { confirmText: '继续' },
    );
  }

  private clearLayer(): void {
    for (const c of [...this.layer.children]) {
      c.destroy({ children: true });
    }
  }

  private finishChapterRunWithSettlement(
    chapterId: number,
    opts: {
      kind: 'success' | 'fail';
      stars?: number;
      failMessage?: string;
      successExtra?: string;
    },
  ): void {
    this.clearLayer();
    this.layer.addChild(
      new ChapterRunSettlementScreen({
        kind: opts.kind,
        chapterId,
        stars: opts.stars,
        failMessage: opts.failMessage,
        successExtra: opts.successExtra,
        onContinue: () => {
          this.run.resetRun();
          this.showChapterSelect();
        },
      }),
    );
  }

  private showChapterSelect(): void {
    void (async () => {
      await preloadAllyPortraitTextures();
      await preloadEnemyTextures();
      this.clearLayer();
      this.layer.addChild(
        new ChapterSelectScreen(
          (chapterId) => {
            this.run.bookChapterId = chapterId;
            this.run.resetRun();
            this.startTdChapterBattle();
          },
          () => this.showTitle(),
          () => this.showStrengthenScreen(),
          () => this.showGearFarmScreen(),
          (chapterId, star) => {
            cheatChapterFullClearWithStar(chapterId, star);
            syncLotteryTicketsFromChapterProgress();
            this.finishChapterRunWithSettlement(chapterId, {
              kind: 'success',
              stars: star,
              successExtra: '测试通关已写入本地存档。',
            });
          },
        ),
      );
    })();
  }

  private showStrengthenScreen(): void {
    void (async () => {
      await preloadAllyPortraitTextures();
      await preloadHeroPortraitTextures().catch(() => {});
      this.clearLayer();
      this.layer.addChild(
        new StrengthenScreen(this.app, this.modal, () => {
          this.showChapterSelect();
        }),
      );
    })();
  }

  private showGearFarmScreen(): void {
    this.clearLayer();
    this.layer.addChild(
      new GearFarmScreen(() => {
        this.showChapterSelect();
      }, this.modal),
    );
  }

  private startTdChapterBattle(): void {
    void (async () => {
      await preloadAllyPortraitTextures();
      await preloadEnemyTextures(this.run.bookChapterId);
      await preloadHeroPortraitTextures().catch(() => {});
      this.clearLayer();
      const battle = new TdBattleScreen(this.app, this.run, (outcome) =>
        this.afterTdChapterBattle(outcome),
      );
      this.layer.addChild(battle);
    })();
  }

  private afterTdChapterBattle(outcome: BattleOutcome): void {
    const chapterId = this.run.bookChapterId;
    const wallHp = this.run.playerHp;

    if (wallHp <= 0) {
      this.finishChapterRunWithSettlement(chapterId, {
        kind: 'fail',
        failMessage: '城墙被攻破，本关未通关。',
      });
      return;
    }

    markChapterFullyCleared(chapterId);
    recordChapterClearStar(chapterId, wallHp);
    syncLotteryTicketsFromChapterProgress();
    const st = getChapterStarFilledCount(chapterId);
    const starDesc =
      st === 3
        ? '城墙生命 100% · 3 星'
        : st === 2
          ? '城墙生命 50%～99% · 2 星'
          : '城墙生命 50% 以下 · 1 星';
    const perfectLine = outcome.perfect ? '城墙完好 · ' : '';
    this.finishChapterRunWithSettlement(chapterId, {
      kind: 'success',
      stars: st,
      successExtra: `${perfectLine}守住全部 ${TD_WAVE_COUNT} 波。${starDesc}`,
    });
  }

  layoutStage(screenW: number, screenH: number): void {
    layoutGameStage(this, screenW, screenH);
  }
}
