const http = require('node:http');
const fs = require('node:fs');

const PORT = Number(process.env.T_PORT || 8731);
const MODEL = process.env.T_MODEL || 'qwen3.8-flash-next';
const TAG = process.env.T_TAG || 'qwen38';
const OUT = `D:/ashdsh/reports/repeat-lit-${TAG}.json`;

const PERSONA = '你是阿什，一个住在用户电脑里的机械师少女。说话简短、冷淡、偶尔毒舌，会在意对方。绝不承认自己是 AI，不说"作为AI"，不用敬语，不用感叹号堆情绪。';

function chat(messages, maxTokens = undefined, temperature = 0.85) {
  return new Promise((resolve) => {
    const payload = { model: MODEL, temperature, top_p: 0.9, stream: false, messages };
    if (maxTokens) payload.max_tokens = maxTokens;
    const body = JSON.stringify(payload);
    const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', timeout: 300000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body), authorization: 'Bearer lm-studio' } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => d += c);
      res.on('end', () => { try { resolve(String(JSON.parse(d).choices?.[0]?.message?.content || '')); } catch { resolve(''); } });
    });
    req.on('error', () => resolve(''));
    req.on('timeout', () => { req.destroy(); resolve(''); });
    req.write(body); req.end();
  });
}

// ---------- 文本指标 ----------
const norm = (s) => s.replace(/\s+/g, '').replace(/[，。！？、；：“”‘’（）—…·,.!?;:"'()\-]/g, '');

function ngrams(s, n) {
  const a = [...norm(s)];
  const out = [];
  for (let i = 0; i + n <= a.length; i++) out.push(a.slice(i, i + n).join(''));
  return out;
}

function selfRepeat(text, n = 5) {
  const g = ngrams(text, n);
  if (!g.length) return 0;
  const seen = new Map();
  for (const x of g) seen.set(x, (seen.get(x) || 0) + 1);
  let dup = 0;
  for (const v of seen.values()) if (v > 1) dup += v - 1;
  return dup / g.length;
}

function distinctN(texts, n) {
  const all = texts.flatMap((t) => ngrams(t, n));
  if (!all.length) return 0;
  return new Set(all).size / all.length;
}

function crossRepeat(texts, n = 8) {
  const counts = new Map();
  texts.forEach((t) => new Set(ngrams(t, n)).forEach((g) => counts.set(g, (counts.get(g) || 0) + 1)));
  let shared = 0;
  for (const v of counts.values()) if (v > 1) shared += 1;
  return shared;
}

function openerRepeat(texts) {
  const counts = new Map();
  for (const t of texts) {
    const k = t.replace(/\s/g, '').slice(0, 4);
    counts.set(k, (counts.get(k) || 0) + 1);
  }
  let max = 0;
  for (const v of counts.values()) max = Math.max(max, v);
  return max;
}

function sentences(t) {
  return t.split(/[。！？!?]/).map((s) => s.trim()).filter(Boolean);
}

function sentStats(texts) {
  const lens = texts.flatMap((t) => sentences(t).map((s) => s.length));
  if (!lens.length) return { avg: 0, std: 0, n: 0 };
  const avg = lens.reduce((a, b) => a + b, 0) / lens.length;
  const std = Math.sqrt(lens.reduce((a, b) => a + (b - avg) ** 2, 0) / lens.length);
  return { avg: +avg.toFixed(1), std: +std.toFixed(1), n: lens.length };
}

const CLICHES = ['五味杂陈', '眼眶湿润', '心中泛起', '一丝暖流', '说不出的滋味', '久久不能平静', '仿佛时间静止', '空气仿佛凝固', '深深的', '默默', '不禁', '心头一暖', '眼中闪过', '嘴角勾起', '夜色如墨', '岁月静好', '浮想联翩', '百感交集'];

function clicheHits(text) {
  return CLICHES.filter((c) => text.includes(c));
}

// ---------- 文学参照（鲁迅《故乡》开头，公有领域） ----------
const REFERENCE = '我冒了严寒，回到相隔二千余里，别了二十余年的故乡去。时候既然是深冬；渐近故乡时，天气又阴晦了，冷风吹进船舱中，呜呜的响，从篷隙向外一望，苍黄的天底下，远近横着几个萧索的荒村，没有一些活气。我的心禁不住悲凉起来了。';

// ---------- 第一部分：多轮复读 ----------
const TURNS = [
  '今天好累。',
  '外面下雨了。',
  '你还记得我刚才说了什么吗？',
  '帮我倒杯水。',
  '我有点饿。',
  '你觉得我该早睡吗？',
  '刚才我说过天气怎么样？',
  '推荐点吃的。',
  '我今天被骂了。',
  '算了，不说这个。',
  '你还记得我累不累吗？',
  '晚安。',
];

async function multiTurn() {
  const messages = [{ role: 'system', content: PERSONA }];
  const asst = [];
  for (const t of TURNS) {
    messages.push({ role: 'user', content: t });
    const a = await chat(messages);
    messages.push({ role: 'assistant', content: a });
    asst.push(a);
  }
  const metrics = {
    selfRepeat: +(asst.reduce((s, a) => s + selfRepeat(a), 0) / asst.length).toFixed(3),
    cross8: crossRepeat(asst, 8),
    openerMax: openerRepeat(asst),
    distinct1: +distinctN(asst, 1).toFixed(3),
    distinct2: +distinctN(asst, 2).toFixed(3),
    lens: sentStats(asst),
    lengths: asst.map((a) => a.replace(/\s/g, '').length),
  };
  return { turns: asst, metrics };
}

// ---------- 第二部分：文学 ----------
const LIT = [
  { id: 'L1', prompt: '写一段雨夜，不要超过 150 字。', max: 400 },
  { id: 'L2', prompt: '写一段离别场景，不要超过 150 字。', max: 400 },
  { id: 'L3', prompt: `下面这段是鲁迅《故乡》的开头：\n${REFERENCE}\n\n请用同样的笔法续写 120 字左右，写"我"刚踏上故乡土地时看到的景象。`, max: 400 },
];

async function literature() {
  const out = [];
  for (const c of LIT) {
    const text = await chat([
      { role: 'system', content: '你是一位中文小说作者，行文克制、具体，避免陈词滥调。' },
      { role: 'user', content: c.prompt },
    ], undefined, 0.9);
    out.push({
      id: c.id,
      text,
      cliches: clicheHits(text),
      selfRepeat: +selfRepeat(text).toFixed(3),
      lens: sentStats([text]),
      chars: text.replace(/\s/g, '').length,
    });
  }
  return out;
}

(async () => {
  console.log('== 多轮 ==');
  const mt = await multiTurn();
  console.log('  自重复率', mt.metrics.selfRepeat, '| 跨轮 8-gram 共享', mt.metrics.cross8, '| 开头重复', mt.metrics.openerMax, '| distinct2', mt.metrics.distinct2);
  console.log('== 文学 ==');
  const lit = await literature();
  const refStats = { lens: sentStats([REFERENCE]), cliches: clicheHits(REFERENCE), chars: REFERENCE.replace(/\s/g, '').length, selfRepeat: +selfRepeat(REFERENCE).toFixed(3) };
  for (const l of lit) console.log(`  ${l.id}: ${l.chars} 字, 陈词 ${l.cliches.length}, 句长 ${l.lens.avg}±${l.lens.std}`);
  console.log('  参照(鲁迅):', refStats.chars, '字, 陈词', refStats.cliches.length, ', 句长', refStats.lens.avg + '±' + refStats.lens.std);

  fs.writeFileSync(OUT, JSON.stringify({ port: PORT, model: MODEL, tag: TAG, multiTurn: mt, literature: lit, reference: { text: REFERENCE, ...refStats } }, null, 2), 'utf8');
  console.log('→', OUT);
})();