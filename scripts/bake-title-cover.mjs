/**
 * 将封面源图居中裁成 1080:1920，缩放到逻辑画布尺寸，输出 title-cover.JPG。
 * 用法：node scripts/bake-title-cover.mjs [源图路径]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const GAME_W = 1080;
const GAME_H = 1920;
const TARGET_ASPECT = GAME_W / GAME_H;

const defaultSrc = path.join(
  ROOT,
  '..',
  '.cursor',
  'projects',
  'e-cursor-heytower',
  'assets',
  'c__Users_Somebody_AppData_Roaming_Cursor_User_workspaceStorage_e17f37b7e0edff42055cd2ae4093cd4f_images_azaeroth_cover_v2d-ac219ff5-0a82-4c55-9a61-69f0a1999c83.png',
);

const srcPath = process.argv[2] ? path.resolve(process.argv[2]) : defaultSrc;
const outPath = path.join(ROOT, 'public', 'assets', 'title-cover.JPG');
const legacyPng = path.join(ROOT, 'public', 'assets', 'title-cover.png');

if (!fs.existsSync(srcPath)) {
  console.error('源图不存在:', srcPath);
  process.exit(1);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const meta = await sharp(srcPath).metadata();
const w = meta.width ?? 0;
const h = meta.height ?? 0;
if (!w || !h) {
  console.error('无法读取源图尺寸');
  process.exit(1);
}

const srcAspect = w / h;
let cropLeft;
let cropTop;
let cropW;
let cropH;
if (srcAspect > TARGET_ASPECT) {
  cropH = h;
  cropW = Math.round(h * TARGET_ASPECT);
  cropLeft = Math.round((w - cropW) / 2);
  cropTop = 0;
} else {
  cropW = w;
  cropH = Math.round(w / TARGET_ASPECT);
  cropLeft = 0;
  cropTop = Math.round((h - cropH) / 2);
}

await sharp(srcPath)
  .extract({ left: cropLeft, top: cropTop, width: cropW, height: cropH })
  .resize(GAME_W, GAME_H, { fit: 'fill' })
  .jpeg({ quality: 92 })
  .toFile(outPath);

if (fs.existsSync(legacyPng)) {
  fs.unlinkSync(legacyPng);
  console.log('已删除旧文件', legacyPng);
}

const outMeta = await sharp(outPath).metadata();
console.log('写入', outPath, `${outMeta.width}x${outMeta.height}`, '裁切', { cropLeft, cropTop, cropW, cropH });
