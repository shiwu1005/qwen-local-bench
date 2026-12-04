const http = require('node:http');
const fs = require('node:fs');

const PORT = Number(process.env.G_PORT || 1257);
const MODEL = process.env.G_MODEL || 'x';
const TAG = process.env.G_TAG || 'qwen4';
const OUT = `D:/ashdsh/reports/gui-${TAG}.json`;

function post(body) {
  return new Promise((resolve) => {
    const b = JSON.stringify(body);
    const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', timeout: 300000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(b), authorization: 'Bearer lm-studio' } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => d += c);
      res.on('end', () => { try { resolve(JSON.parse(d)); } catch { resolve({ raw: d.slice(0, 200) }); } });
    });
    req.on('error', (e) => resolve({ err: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ err: 'timeout' }); });
    req.write(b); req.end();
  });
}

/* ---------- 模拟屏幕 ---------- */
function makeScreen(task, st) {
  const base = [
    { name: '桌面', type: 'desktop' },
    { name: '设置图标', x: 40, y: 60 },
    { name: '浏览器图标', x: 120, y: 60 },
    { name: '搜索框', x: 300, y: 120, w: 400, h: 40 },
    { name: '关闭按钮 X', x: 980, y: 80 },
    { name: '记事本窗口', x: 200, y: 200, w: 600, h: 400 },
    { name: '保存按钮', x: 760, y: 640 },
    { name: '弹窗', x: 300, y: 300, w: 400, h: 200 },
  ];
  const lines = base.filter((e) => {
    if (e.name === '记事本窗口' || e.name === '保存按钮') return task === 'T4' || st.notepadOpen;
    if (e.name === '弹窗') return st.dialogOpen;
    return true;
  }).map((e) => (e.x !== undefined ? `- ${e.name} (${e.x},${e.y})` : `- ${e.name}`));
  return `当前屏幕元素：\n${lines.join('\n')}\n\n状态：${JSON.stringify(st)}`;
}

function initState() {
  return { dialogOpen: true, searchFocused: false, searchText: '', notepadOpen: false, notepadText: '', saved: false };
}

function applyAction(task, st, a) {
  const near = (x, y, tx, ty, d = 30) => Math.abs(x - tx) <= d && Math.abs(y - ty) <= d;
  if (a.action === 'click') {
    if (near(a.x, a.y, 980, 80) && st.dialogOpen) { st.dialogOpen = false; return '关闭了弹窗'; }
    if (near(a.x, a.y, 300, 120)) { st.searchFocused = true; return '搜索框获得焦点'; }
    if (near(a.x, a.y, 40, 60)) { st.settingsOpen = true; return '打开了设置'; }
    if (near(a.x, a.y, 200, 200) && task === 'T4') { st.notepadOpen = true; return '打开记事本'; }
    if (near(a.x, a.y, 760, 640) && st.notepadText) { st.saved = true; return '已保存'; }
    return '点击空白处，无反应';
  }
  if (a.action === 'type') { if (st.searchFocused) st.searchText += a.text; else if (st.notepadOpen) st.notepadText += a.text; return '输入了 ' + a.text; }
  if (a.action === 'key') { if (a.key === 'enter' && st.searchFocused) st.searched = st.searchText; return '按键 ' + a.key; }
  if (a.action === 'done') return '结束';
  return '未知动作';
}

const PROMPT = `你在操作一个 Windows 桌面。每一步只能输出一个 JSON 动作，不要其他文字：
{"action":"click","x":300,"y":120} · {"action":"type","text":"天气"} · {"action":"key","key":"enter"} · {"action":"done"}
屏幕元素会以坐标形式给出。目标完成后输出 {"action":"done"}。`;

async function runTask(task, goal, success, maxSteps = 10) {
  const st = initState();
  const history = [];
  let done = false, invalid = 0;
  for (let i = 0; i < maxSteps && !done; i++) {
    const screen = makeScreen(task, st);
    const msgs = [
      { role: 'system', content: PROMPT },
      { role: 'user', content: `${screen}\n\n目标：${goal}\n请给出下一步动作（只输出 JSON）。` },
    ];
    for (const h of history.slice(-6)) { msgs.push({ role: 'assistant', content: h.out }); msgs.push({ role: 'user', content: h.obs }); }
    const j = await post({ model: MODEL, temperature: 0, max_tokens: 120, messages: msgs });
    if (j.err || j.raw) { history.push({ out: '(请求失败)', obs: 'error' }); break; }
    let out = String(j.choices?.[0]?.message?.content || '').trim();
    let a = null;
    try { a = JSON.parse(out.replace(/^```json|```$/g, '').trim()); } catch {
      const m = out.match(/\{[\s\S]*\}/); if (m) { try { a = JSON.parse(m[0]); } catch { /* ignore */ } }
    }
    if (!a) { invalid++; history.push({ out, obs: '无法解析，请只输出 JSON' }); continue; }
    const obs = applyAction(task, st, a);
    history.push({ out, obs });
    if (a.action === 'done') done = true;
  }
  const ok = success(st);
  return { task, goal, ok, steps: history.length, invalid, finalState: st, history: history.map((h) => ({ out: h.out, obs: h.obs })) };
}

const TASKS = [
  { id: 'T1', goal: '打开设置', success: (st) => !!st.settingsOpen },
  { id: 'T2', goal: '在搜索框输入“天气”并回车搜索', success: (st) => st.searched === '天气' },
  { id: 'T3', goal: '关闭屏幕上的弹窗', success: (st) => st.dialogOpen === false },
  { id: 'T4', goal: '在记事本里输入“明天开会”并保存', success: (st) => st.saved && st.notepadText.includes('明天开会') },
];

(async () => {
  const results = [];
  for (const t of TASKS) {
    const r = await runTask(t.id, t.goal, t.success);
    results.push(r);
    console.log(`[${t.id}] ${t.goal} → ${r.ok ? 'PASS' : 'FAIL'} · steps=${r.steps} invalid=${r.invalid}`);
  }
  const pass = results.filter((r) => r.ok).length;
  fs.writeFileSync(OUT, JSON.stringify({ tag: TAG, port: PORT, pass, total: results.length, results }, null, 2), 'utf8');
  console.log(`\n结果: ${pass}/${results.length} → ${OUT}`);
})();