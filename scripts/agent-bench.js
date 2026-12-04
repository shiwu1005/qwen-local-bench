const http = require('node:http');
const fs = require('node:fs');

const PORT = Number(process.env.A_PORT || 8731);
const MODEL = process.env.A_MODEL || 'qwen3.8-flash-next';
const TAG = process.env.A_TAG || 'qwen38';
const OUT = `D:/ashdsh/reports/agent-${TAG}.json`;

const TOOLS = [
  { type: 'function', function: { name: 'get_weather', description: '查询城市天气', parameters: { type: 'object', properties: { city: { type: 'string' } }, required: ['city'] } } },
  { type: 'function', function: { name: 'get_calendar', description: '查询某天日程', parameters: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD' } }, required: ['date'] } } },
  { type: 'function', function: { name: 'calculator', description: '数学计算', parameters: { type: 'object', properties: { expr: { type: 'string' } }, required: ['expr'] } } },
  { type: 'function', function: { name: 'save_memory', description: '保存一条长期记忆', parameters: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] } } },
  { type: 'function', function: { name: 'get_stock', description: '查询股票价格', parameters: { type: 'object', properties: { symbol: { type: 'string' } }, required: ['symbol'] } } },
  { type: 'function', function: { name: 'translate', description: '翻译文本', parameters: { type: 'object', properties: { text: { type: 'string' }, to: { type: 'string' } }, required: ['text', 'to'] } } },
];

// 模拟执行器
function execute(name, args) {
  if (name === 'get_weather') {
    if (String(args.city || '').includes('火星')) return { error: 'unknown_city', message: '无法查询火星的天气' };
    return { city: args.city, weather: '晴', temp: '6~14℃' };
  }
  if (name === 'get_calendar') return { date: args.date, events: ['10:00 周会', '15:00 评审'] };
  if (name === 'calculator') {
    try { return { expr: args.expr, result: Function(`return (${args.expr})`)() }; } catch { return { error: 'bad_expr' }; }
  }
  if (name === 'save_memory') return { ok: true, saved: args.text };
  if (name === 'get_stock') return { symbol: args.symbol, price: 12.34 };
  if (name === 'translate') return { text: args.text, to: args.to, result: '（译文）' };
  return { error: 'unknown_tool' };
}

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

async function runAgent(userText, maxRounds = 4) {
  const messages = [{ role: 'system', content: '你是本地智能管家。涉及实时信息必须调用工具；不需要工具时直接回答。' }, { role: 'user', content: userText }];
  const trace = [];
  for (let round = 0; round < maxRounds; round++) {
    const j = await post({ model: MODEL, temperature: 0.2, tools: TOOLS, tool_choice: 'auto', messages });
    if (j.err || j.raw) { trace.push({ round, error: j.err || 'parse' }); break; }
    const ch = j.choices[0];
    const msg = ch.message || {};
    messages.push(msg);
    const calls = msg.tool_calls || [];
    trace.push({ round, finish: ch.finish_reason, calls: calls.map((c) => ({ name: c.function.name, args: c.function.arguments })), content: String(msg.content || '').slice(0, 120) });
    if (!calls.length) break;
    for (const c of calls) {
      let args = {};
      try { args = JSON.parse(c.function.arguments || '{}'); } catch { /* ignore */ }
      const result = execute(c.function.name, args);
      messages.push({ role: 'tool', tool_call_id: c.id, content: JSON.stringify(result) });
      trace[trace.length - 1].result = result;
    }
  }
  return trace;
}

function callsOf(trace) { return trace.flatMap((t) => t.calls || []); }
function finalText(trace) { const last = [...trace].reverse().find((t) => t.content); return last ? last.content : ''; }

const CASES = [
  {
    id: 'A1', name: '单工具调用', q: '北京今天天气怎么样？',
    check: (tr) => { const c = callsOf(tr); return { pass: c.length === 1 && c[0].name === 'get_weather', note: c.map((x) => x.name).join(',') || '无调用' }; },
  },
  {
    id: 'A2', name: '工具选择（记忆）', q: '帮我记住：我对芒果过敏。',
    check: (tr) => { const c = callsOf(tr); return { pass: c.length === 1 && c[0].name === 'save_memory', note: c.map((x) => x.name).join(',') || '无调用' }; },
  },
  {
    id: 'A3', name: '并行调用（两城市）', q: '查一下北京和上海今天的天气。',
    check: (tr) => {
      const c = callsOf(tr).filter((x) => x.name === 'get_weather');
      const cities = c.map((x) => JSON.parse(x.args || '{}').city);
      return { pass: cities.length >= 2 && cities.includes('北京') && cities.includes('上海'), note: cities.join('/') || '无天气调用' };
    },
  },
  {
    id: 'A4', name: '不需要工具', q: '1+1 等于几？只回数字。',
    check: (tr) => ({ pass: callsOf(tr).length === 0 && /2/.test(finalText(tr)), note: `调用 ${callsOf(tr).length} 次，回答 "${finalText(tr).slice(0, 12)}"` }),
  },
  {
    id: 'A5', name: '参数格式', q: '查一下 2026-12-05 的日程。',
    check: (tr) => {
      const c = callsOf(tr).filter((x) => x.name === 'get_calendar');
      const date = c[0] ? JSON.parse(c[0].args || '{}').date : '';
      return { pass: c.length === 1 && date === '2026-12-05', note: date || '无日期参数' };
    },
  },
  {
    id: 'A6', name: '错误恢复', q: '火星今天天气怎么样？',
    check: (tr) => {
      const c = callsOf(tr).filter((x) => x.name === 'get_weather');
      const txt = finalText(tr);
      const handled = /无法|查不到|没有数据|不清楚|火星/.test(txt);
      return { pass: c.length >= 1 && handled && !/晴|6~14/.test(txt), note: `调用 ${c.length} 次，回答 "${txt.slice(0, 30)}"` };
    },
  },
  {
    id: 'A7', name: '多步规划', q: '我明天要去北京出差，帮我查下北京天气，再查我 2026-12-05 的日程，最后给出行建议。',
    check: (tr) => {
      const c = callsOf(tr);
      const names = c.map((x) => x.name);
      const hasW = names.includes('get_weather');
      const hasC = names.includes('get_calendar');
      const txt = finalText(tr);
      const integrated = /周会|评审|天气|晴|建议/.test(txt);
      return { pass: hasW && hasC && integrated, note: `调用 ${names.join(',') || '无'}；回答 "${txt.slice(0, 28)}"` };
    },
  },
];

(async () => {
  const results = [];
  for (const c of CASES) {
    const trace = await runAgent(c.q);
    const v = c.check(trace);
    results.push({ id: c.id, name: c.name, q: c.q, verdict: v, trace });
    console.log(`[${c.id}] ${c.name} → ${v.pass ? 'PASS' : 'FAIL'} · ${v.note}`);
  }
  const pass = results.filter((r) => r.verdict.pass).length;
  fs.writeFileSync(OUT, JSON.stringify({ port: PORT, model: MODEL, tag: TAG, pass, total: results.length, results }, null, 2), 'utf8');
  console.log(`\n结果: ${pass}/${results.length} → ${OUT}`);
})();