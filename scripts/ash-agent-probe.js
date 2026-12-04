'use strict';
/* 用 Ash 内核直接跑一轮对话，验证引擎侧 agent 能力（不启 Electron） */
const path = require('node:path');
const fs = require('node:fs');
const ROOT = 'D:/Ash/App';
process.chdir(ROOT);

const TMP = 'D:/ashdsh/tmp/ash-agent';
fs.mkdirSync(path.join(TMP, 'data'), { recursive: true });
fs.mkdirSync(path.join(TMP, 'work'), { recursive: true });
const cfgSrc = path.join(ROOT, 'config.json');
const cfgDst = path.join(TMP, 'config.json');
if (fs.existsSync(cfgSrc)) fs.copyFileSync(cfgSrc, cfgDst);

const { createKernel } = require(path.join(ROOT, 'core', 'kernel.js'));

(async () => {
  const kernel = createKernel({
    isDev: true,
    argv: process.argv,
    appVersion: require(path.join(ROOT, 'package.json')).version,
    host: {
      initOnly: true,
      ipcMain: null,
      openClient: () => null,
      dataDir: path.join(TMP, 'data'),
      workspaceRoot: path.join(TMP, 'work'),
      configFile: cfgDst,
    },
  });
  const ctx = kernel.ctx;
  await kernel.boot();
  const session = ctx.modules.get('session');
  if (!session?.api?.send) { console.log('  session 未就绪'); return; }

  const ask = async (text) => {
    const t0 = Date.now();
    const r = await session.api.send(text, { source: 'agent-probe' });
    const out = String(r?.text || '');
    console.log(`\nQ: ${text}`);
    console.log(`A(${((Date.now() - t0) / 1000).toFixed(1)}s, provider=${r?.provider || '?'}): ${out.slice(0, 200).replace(/\n/g, ' ')}`);
    return { text: out, raw: r };
  };

  const w = await ask('查一下北京现在的天气，用一句话说结论。');
  const hasWeather = /晴|阴|雨|云|℃|度/.test(w.text) && !/查不到|无法/.test(w.text);
  console.log(`  → 天气工具生效: ${hasWeather}`);

  const m = await ask('记住：我对芒果过敏。');
  console.log(`  → 回复: ${String(m.text).slice(0, 60).replace(/\n/g, ' ')}`);

  const s = await ask('1+1 等于几？只回数字。');
  const ok = /2/.test(s.text);
  console.log(`  → 简单问答正确: ${ok}`);

  process.exit(0);
})().catch((e) => { console.error('  失败:', e.message); process.exit(1); });