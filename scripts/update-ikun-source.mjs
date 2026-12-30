#!/usr/bin/env node
/**
 * Fetches the latest ikun LX Music source script and wraps it as an ES module
 * for Cloudflare Pages Functions (functions/_lib/ikun-v6.js).
 *
 * Usage:
 *   node scripts/update-ikun-source.mjs
 *   IKUN_SCRIPT_URL="..." node scripts/update-ikun-source.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const TARGET_FILE = path.join(ROOT, 'functions/_lib/ikun-v6.js');
const DEFAULT_URL =
  'https://c.wwwweb.top/script/lxmusic?key=IKM-P29100001-dvH2e0WUwGU169aI-6o';
const SCRIPT_URL = process.env.IKUN_SCRIPT_URL || DEFAULT_URL;

function extractHeaderMeta(raw) {
  const readTag = (tag) => {
    const m = raw.match(new RegExp(`^\\s*\\*\\s*@${tag}\\s+(.+)$`, 'm'));
    return m ? m[1].trim() : '';
  };
  const verMatch = raw.match(/const\s+SCRIPT_VERSION\s*=\s*["']([^"']+)["']/);
  const md5Match = raw.match(/const\s+SCRIPT_MD5\s*=\s*["']([^"']+)["']/);
  return {
    name: readTag('name') || 'ikun音源',
    description: readTag('description') || '',
    version: readTag('version') || (verMatch ? verMatch[1] : 'v6'),
    author: readTag('author') || 'ikunshare',
    homepage: readTag('homepage') || '',
    md5: md5Match ? md5Match[1] : '',
  };
}

function readExistingMd5() {
  if (!fs.existsSync(TARGET_FILE)) return { md5: '', version: '' };
  const existing = fs.readFileSync(TARGET_FILE, 'utf8');
  const md5Match = existing.match(/const\s+SCRIPT_MD5\s*=\s*["']([^"']+)["']/);
  const verMatch = existing.match(/const\s+SCRIPT_VERSION\s*=\s*["']([^"']+)["']/);
  return {
    md5: md5Match ? md5Match[1] : '',
    version: verMatch ? verMatch[1] : '',
  };
}

async function main() {
  const res = await fetch(SCRIPT_URL, {
    headers: {
      'User-Agent': 'lx-music-desktop/2.12.0',
      Accept: '*/*',
    },
  });
  if (!res.ok) {
    throw new Error(`拉取音源脚本失败: HTTP ${res.status}`);
  }
  const raw = (await res.text()).replace(/\r\n/g, '\n').trim();
  if (
    raw.length < 2000 ||
    !raw.includes('API_URL') ||
    !raw.includes('SCRIPT_MD5') ||
    !raw.includes('MUSIC_QUALITY')
  ) {
    throw new Error('拉取到的内容不是有效的 ikun 音源脚本');
  }

  const meta = extractHeaderMeta(raw);
  const prev = readExistingMd5();

  const metaObj = {
    name: meta.name,
    description: meta.description,
    version: meta.version,
    author: meta.author,
    homepage: meta.homepage,
  };

  const wrapped =
    `// Auto-wrapped ikun LX Music source for Cloudflare Pages Functions\n` +
    `// Updated at: ${new Date().toISOString()}\n` +
    `export const IKUN_RAW_SCRIPT_META = ${JSON.stringify(metaObj, null, 2)};\n` +
    `export function runIkunV6Script() {\n` +
    `${raw}\n` +
    `}\n`;

  const tmpFile = path.join(path.dirname(TARGET_FILE), '.ikun-v6.check.mjs');
  fs.writeFileSync(tmpFile, wrapped, 'utf8');
  try {
    execFileSync(process.execPath, ['--check', tmpFile], { stdio: 'pipe' });
  } catch (err) {
    fs.unlinkSync(tmpFile);
    throw new Error(`包装后的脚本语法校验失败: ${err.message}`);
  }

  if (prev.md5 && meta.md5 && prev.md5 === meta.md5 && prev.version === meta.version) {
    fs.unlinkSync(tmpFile);
    console.log(`UNCHANGED: version=${meta.version} md5=${meta.md5}`);
    return;
  }

  fs.renameSync(tmpFile, TARGET_FILE);
  console.log(
    `UPDATED: ${prev.version || 'none'}(${prev.md5 || 'none'}) -> ${meta.version}(${meta.md5})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
