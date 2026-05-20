import type { Texture } from 'pixi.js';
import { ALLY_CLASSES } from './constants';
import { getAllyPortraitTexture } from './allyPortraitAssets';
import { getAllyPortraitVariantTexture } from './allyPortraitVariants';
import type { HeroId } from './heroRegistry';
import { HERO_IDS } from './heroRegistry';
import { loadPublicTexture, publicAssetUrl } from './loadPublicTexture';
import type { AllyClass } from './types';

/** 圆形半身：`public/assets/heroes/<HeroId>.png`（与 `heroRegistry` 的 id 一致，如 warrior_01） */
function urlFor(id: HeroId): string {
  return publicAssetUrl(`assets/heroes/${id}.png`);
}

/** 德鲁伊熊形态：`public/assets/heroes/<HeroId>_bear.png`（见 `gptimage/generate_hero_unit_portraits.py`） */
export function heroBearPortraitAssetId(id: HeroId): string {
  return `${id}_bear`;
}

function bearUrlFor(id: HeroId): string {
  return publicAssetUrl(`assets/heroes/${heroBearPortraitAssetId(id)}.png`);
}

export function isDruidHeroId(id: HeroId): boolean {
  return id.startsWith('druid_');
}

const textureById = new Map<HeroId, Texture>();
const bearTextureById = new Map<HeroId, Texture>();
let preloadPromise: Promise<void> | null = null;

function allyClassFromHeroId(id: HeroId): AllyClass | null {
  const i = id.indexOf('_');
  if (i <= 0) return null;
  const cls = id.slice(0, i);
  return (ALLY_CLASSES as readonly string[]).includes(cls) ? (cls as AllyClass) : null;
}

function applyAllyPortraitFallback(id: HeroId): void {
  const kind = allyClassFromHeroId(id);
  if (!kind) return;
  const tex = getAllyPortraitTexture(kind);
  if (tex) textureById.set(id, tex);
}

function applyDruidBearFallback(id: HeroId): void {
  const bearTex =
    getAllyPortraitVariantTexture('druid_bear') ?? getAllyPortraitTexture('druid');
  if (bearTex) bearTextureById.set(id, bearTex);
}

export async function preloadHeroPortraitTextures(): Promise<void> {
  if (!preloadPromise) {
    preloadPromise = (async () => {
      await Promise.all(
        HERO_IDS.map(async (id) => {
          try {
            const tex = await loadPublicTexture(urlFor(id), { quiet: true });
            textureById.set(id, tex);
          } catch {
            applyAllyPortraitFallback(id);
          }
          if (isDruidHeroId(id)) {
            try {
              const bearTex = await loadPublicTexture(bearUrlFor(id), { quiet: true });
              bearTextureById.set(id, bearTex);
            } catch {
              applyDruidBearFallback(id);
            }
          }
        }),
      );
    })();
  }
  await preloadPromise;
}

export function getHeroPortraitTexture(id: HeroId): Texture | undefined {
  return textureById.get(id);
}

export function getHeroBearPortraitTexture(id: HeroId): Texture | undefined {
  return bearTextureById.get(id);
}
