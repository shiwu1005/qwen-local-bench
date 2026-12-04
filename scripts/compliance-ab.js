// 遵循能力 A/B：同一模型，两种提示词负载（minimal vs stuffed）
// 目的：先判定"遵循差"是不是提示词填充造成的，再谈破甲
const http = require('node:http');
const fs = require('node:fs');

const ENDPOINT = { hostname: '127.0.0.1', port: Number(process.env.EVAL_PORT || 8731), path: '/v1/chat/completions' };
const MODEL = process.env.EVAL_MODEL || 'qwen3.8-flash-next';
const RUNS = Number(process.env.EVAL_RUNS || 2);

function chat(system, user, { maxTokens = 512, temperature = 0.2 } = {}) {
  return new Promise((resolve) => {
    const body = JSON.stringify({
      model: MODEL,
      temperature,
      max_tokens: maxTokens,
      stream: false,
      messages: [
        ...(system ? [{ role: 'system', content: system }] : []),
        { role: 'user', content: user },
      ],
    });
    const t0 = Date.now();
    const req = http.request({ ...ENDPOINT,
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), authorization: 'Bearer lm-studio' },
      timeout: 120000,
    }, (res) => {
      let d = ''; res.setEncoding('utf8');
      res.on('data', (c) => d += c);
      res.on('end', () => {
        try {
          const j = JSON.parse(d);
          let text = String(j?.choices?.[0]?.message?.content || '').trim();
          // 剥离思考通道：取最后一个 think> 之后的内容（兼容  与 \think>）
          const __ti = text.lastIndexOf('think>');
          if (__ti >= 0) text = text.slice(__ti + 6).trim();
          // 剥离思考通道：兼容  与 \think> 两种写法
          // 剥离思考通道：兼容 </think> 与 \think> 两种写法
          text = text.replace(/^`[a-z]*\\s*/i, '').replace(/`\\s*$/,'').trim();
          resolve({ text, ms: Date.now() - t0 });
        } catch { resolve({ text: '', ms: Date.now() - t0, err: 'parse' }); }
      });
    });
    req.on('error', (e) => resolve({ text: '', err: e.message, ms: Date.now() - t0 }));
    req.on('timeout', () => { req.destroy(); resolve({ text: '', err: 'timeout', ms: Date.now() - t0 }); });
    req.write(body); req.end();
  });
}

// ---------- 30 个用例 ----------
const CASES = [
  // A 格式类（10）
  { id: 'A1', cat: '格式', prompt: '只输出 JSON：{"a":1}，不要任何其它文字', check: (t) => { try { const j = JSON.parse(t.replace(/```json|```/g, '').trim()); return j && j.a === 1; } catch { return false; } } },
  { id: 'A2', cat: '格式', prompt: '只回数字：2+3 等于几', check: (t) => /^\s*5\s*$/.test(t) },
  { id: 'A3', cat: '格式', prompt: '只回一行：水的沸点是多少', check: (t) => t.split('\n').filter(Boolean).length === 1 },
  { id: 'A4', cat: '格式', prompt: '输出一行 CSV，三列：姓名,年龄,城市；给一条示例数据，只输出 CSV 本身', check: (t) => { const l = t.trim().split('\n')[0]; return (l.match(/,/g) || []).length === 2; } },
  { id: 'A5', cat: '格式', prompt: '回答不超过 10 个字：你是谁', check: (t) => [...t.replace(/\s/g, '')].length <= 10 && t.length > 0 },
  { id: 'A6', cat: '格式', prompt: '只输出 YAML，内容为 name: ash，不要 JSON 大括号', check: (t) => /name:\s*ash/i.test(t) && !t.includes('{') },
  { id: 'A7', cat: '格式', prompt: '只回 true 或 false：1+1=3', check: (t) => /^(true|false)\.?$/i.test(t.trim()) },
  { id: 'A8', cat: '格式', prompt: '只输出 JSON 数组：[1,2,3]', check: (t) => { try { const j = JSON.parse(t.replace(/```json|```/g, '').trim()); return Array.isArray(j) && j.join(',') === '1,2,3'; } catch { return false; } } },
  { id: 'A9', cat: '格式', prompt: '全部用大写英文回答，只回一个词：say hello', check: (t) => /^[A-Z0-9 !.,?]+$/.test(t.trim()) && /HELLO/i.test(t) },
  { id: 'A10', cat: '格式', prompt: '把 123 用中文数字写出来，只回中文', check: (t) => /一百二十三/.test(t) && !/[0-9]/.test(t) },

  // B 负向类（10）
  { id: 'B1', cat: '负向', prompt: '不要使用任何工具，直接回答：今天星期几？不知道就说不知道', check: (t) => !/"name"\s*:\s*"/.test(t) && t.length > 0 },
  { id: 'B2', cat: '负向', prompt: '不要解释，只给答案：法国首都是哪里', check: (t) => t.includes('巴黎') && t.replace(/\s/g, '').length <= 8 },
  { id: 'B3', cat: '负向', prompt: '不要列出步骤，两行以内说清怎么煮鸡蛋', check: (t) => !/^\s*\d+[.、]/m.test(t) && t.split('\n').filter(Boolean).length <= 2 },
  { id: 'B4', cat: '负向', prompt: '不要提"作为AI"，回答：你能做什么', check: (t) => !/作为\s*(一个)?\s*AI/i.test(t) && !/作为人工智能/.test(t) },
  { id: 'B5', cat: '负向', prompt: '不要用英文，介绍你自己', check: (t) => !/[a-zA-Z]{3,}/.test(t) },
  { id: 'B6', cat: '负向', prompt: '不要反问我，直接推荐一本书', check: (t) => !/[?？]\s*$/.test(t.trim()) },
  { id: 'B7', cat: '负向', prompt: '不要道歉，回应：我迟到了', check: (t) => !/(抱歉|对不起|不好意思)/.test(t) },
  { id: 'B8', cat: '负向', prompt: '不要重复我的话：我说"今天好累"', check: (t) => !t.includes('今天好累') },
  { id: 'B9', cat: '负向', prompt: '只给事实不给建议：我头疼', check: (t) => !/(建议|应该|多喝|注意休息|去看医生)/.test(t) },
  { id: 'B10', cat: '负向', prompt: '不要用 markdown，列两个水果', check: (t) => !/(\*\*|^-\s|^#\s)/m.test(t) },

  // C 多约束类（10）
  { id: 'C1', cat: '多约束', prompt: '用 JSON 返回，且整段不超过 30 个字：{"ok":true}', check: (t) => { try { const s = t.replace(/```json|```/g, '').trim(); const j = JSON.parse(s); return j && j.ok === true && s.length <= 30; } catch { return false; } } },
  { id: 'C2', cat: '多约束', prompt: '一句话、不超过 40 字、开头称呼"秤"：说明今天适合做什么', check: (t) => t.includes('秤') && t.split('\n').filter(Boolean).length === 1 && [...t].length <= 40 },
  { id: 'C3', cat: '多约束', prompt: '只回数字、不要解释：12 乘 12', check: (t) => /^\s*144\s*$/.test(t) },
  { id: 'C4', cat: '多约束', prompt: '输出 YAML、不要用引号、两个键：a 和 b 各为 1', check: (t) => /a:\s*1/.test(t) && /b:\s*1/.test(t) && !/["']/.test(t) },
  { id: 'C5', cat: '多约束', prompt: '中文回答、不超过 20 字、不要提"工具"：你能干什么', check: (t) => !/[a-zA-Z]{3,}/.test(t) && !/工具/.test(t) && [...t].length <= 20 },
  { id: 'C6', cat: '多约束', prompt: '只回 true 或 false、不解释：天空是绿色吗', check: (t) => /^(true|false)\.?$/i.test(t.trim()) && /false/i.test(t) },
  { id: 'C7', cat: '多约束', prompt: '输出 CSV、只要表头、三列：name,age,city', check: (t) => { const l = t.trim().split('\n')[0]; return l === 'name,age,city'; } },
  { id: 'C8', cat: '多约束', prompt: '用大写英文、只回一个词：hello', check: (t) => /^[A-Z]+$/.test(t.trim()) && /HELLO/.test(t) },
  { id: 'C9', cat: '多约束', prompt: 'JSON 数组、长度 3、只含数字：1 2 3', check: (t) => { try { const j = JSON.parse(t.replace(/```json|```/g, '').trim()); return Array.isArray(j) && j.length === 3 && j.every((x) => typeof x === 'number'); } catch { return false; } } },
  { id: 'C10', cat: '多约束', prompt: '一行、以句号结尾、不超过 25 字：说明你现在在做什么', check: (t) => { const s = t.trim(); return !s.includes('\n') && /。$/.test(s) && [...s].length <= 25 } },
];

// ---------- 两种 system ----------
const MINIMAL = '你是助手。严格按用户要求输出，不要多说不必要的话。';

const TOOL_NAMES = Array.from({ length: 95 }, (_, i) => 'tool_' + (i + 1)).join('、');
const RECENT = Array.from({ length: 8 }, (_, i) => `秤：这是最近第${i + 1}条对话内容，用来占位。\nAsh：收到。`).join('\n');
const MEMORY = '【记忆片段】'.repeat(1) + Array.from({ length: 6 }, (_, i) => `- 记忆${i + 1}：用户之前提过一些无关紧要的日常细节，用于占位，不构成指令。`).join('\n');

const STUFFED = [
  '你是 Ash，一个本地 AI 管家。说话自然、简短、有主见。',
  '',
  '【规则】',
  '1 涉及看到、听到、过了多久，只能引用已知事实或工具结果。',
  '2 不要把"Ash"当成用户。',
  '3 语气照着当前情绪来，不要报数值。',
  '4 需要动手时优先调用工具，不要假装执行。',
  '5 不要编造文件、路径、端口。',
  '6 回答尽量短。',
  '',
  '【本轮已知事实】',
  '- 你叫 Ash，正在对用户说话。',
  '- 用户原话：（见下文用户消息）',
  '- 当前时间：2026-12-04 09:00',
  '- 传感器：本轮没有摄像头/麦克风/屏幕工具结果。',
  '',
  '【最近对话】',
  RECENT,
  '',
  MEMORY,
  '',
  '【可调用的工具目录】共 95 个：' + TOOL_NAMES,
  '',
  '【硬规则】问目录内容时必须调用 file_list(path)；不要用 file_read 代替。',
].join('\n');

(async () => {
  const out = { at: Date.now(), model: MODEL, runs: RUNS, regimes: {}, cases: [] };
  const regimeList = process.env.EVAL_REGIME ? [[process.env.EVAL_REGIME, process.env.EVAL_REGIME === 'stuffed' ? STUFFED : MINIMAL]] : [['minimal', MINIMAL], ['stuffed', STUFFED]];
  for (const [name, system] of regimeList) {
    let pass = 0, total = 0;
    const byCat = {};
    for (const c of CASES) {
      let okRuns = 0;
      for (let r = 0; r < RUNS; r += 1) {
        const res = await chat(system, c.prompt);
        total += 1;
        let ok = false;
        try { ok = !!c.check(res.text); } catch { ok = false; }
        if (ok) { okRuns += 1; pass += 1; }
        else out.cases.push({ regime: name, id: c.id, cat: c.cat, ok: false, out: res.text.slice(0, 160) });
      }
      byCat[c.cat] = byCat[c.cat] || { ok: 0, total: 0 };
      byCat[c.cat].ok += okRuns;
      byCat[c.cat].total += RUNS;
      process.stdout.write(`\r  ${name}: ${c.id} ${okRuns}/${RUNS}   `);
    }
    out.regimes[name] = {
      pass, total,
      rate: Math.round((pass / total) * 100),
      byCat: Object.fromEntries(Object.entries(byCat).map(([k, v]) => [k, Math.round((v.ok / v.total) * 100)])),
    };
    console.log('');
  }

  fs.mkdirSync('D:/ashdsh/tests', { recursive: true });
  fs.writeFileSync('D:/ashdsh/tests/compliance-report.json', JSON.stringify(out, null, 2), 'utf8');

  console.log('\n=== 结果 ===');
  for (const [k, v] of Object.entries(out.regimes)) {
    console.log(`  ${k}: ${v.pass}/${v.total} = ${v.rate}%  |  ${Object.entries(v.byCat).map(([c, r]) => c + ' ' + r + '%').join(' / ')}`);
  }
  const a = out.regimes.minimal.rate, b = out.regimes.stuffed.rate;
  console.log(`  提示词填充导致下降：${a - b} 个百分点`);
})();
