const http = require('node:http');
const PORT = 1248;
const MODEL = 'F:\\AI-Models\\qwen4-35b-a3b\\Qwen4-35B-A3B-UD-Q4_K_M-00001-of-00002.gguf';

function post(body) {
  return new Promise((resolve) => {
    const b = JSON.stringify(body);
    const t0 = Date.now();
    const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', timeout: 1800000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(b) } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => d += c);
      res.on('end', () => {
        const ms = Date.now() - t0;
        try { const j = JSON.parse(d); resolve({ ms, j }); } catch { resolve({ ms, raw: d.slice(0, 300) }); }
      });
    });
    req.on('error', (e) => resolve({ err: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ err: 'timeout' }); });
    req.write(b); req.end();
  });
}

const NEEDLE = '注意，这里记录一个编号：XJ7-4821。请记住这个编号。';
const FILLER = '在档案室里，管理员逐页翻看着旧资料，页面上大多是无关紧要的记录和编号，内容重复而枯燥。';

function build(nChars, needleAt) {
  let body = '';
  while (body.length < nChars) body += FILLER;
  const pos = Math.floor(body.length * needleAt);
  return body.slice(0, pos) + '\n' + NEEDLE + '\n' + body.slice(pos);
}

(async () => {
  for (const target of [100000, 300000]) {
    const text = build(target, 0.5);
    const prompt = text + '\n\n问题：上面这段文字里出现的那一个编号是什么？只回答编号本身。';
    const r = await post({ model: MODEL, temperature: 0, max_tokens: 40, stream: false, messages: [{ role: 'user', content: prompt }] });
    if (r.err) { console.log(`  目标 ${Math.round(target / 1000)}k 字符 → 失败: ${r.err}`); continue; }
    const u = r.j?.usage || {};
    const ans = String(r.j?.choices?.[0]?.message?.content || '').trim();
    console.log(`  输入约 ${Math.round(target / 1000)}k 字符 / prompt ${u.prompt_tokens} tok → ${Math.round(r.ms / 1000)}s`);
    console.log(`    回答: ${ans.slice(0, 30)}  ${/XJ7-?4821/i.test(ans) ? '✅ 命中' : '❌ 未命中'}`);
  }
})();