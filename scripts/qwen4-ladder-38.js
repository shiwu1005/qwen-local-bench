const http = require('node:http');
const fs = require('node:fs');
const PORT = 1248;
const MODEL = 'F:\\AI-Models\\qwen4-35b-a3b\\Qwen4-35B-A3B-UD-Q4_K_M-00001-of-00002.gguf';
const LOG = 'D:\\ashdsh\\data\\logs\\qwen4-limit-38standard.log';

function log(s) {
  const line = `[${new Date().toISOString().slice(11, 19)}] ${s}`;
  fs.appendFileSync(LOG, line + '\n', 'utf8');
  console.log(line);
}

function post(body, timeoutMs) {
  return new Promise((resolve) => {
    const b = JSON.stringify(body);
    const t0 = Date.now();
    const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', timeout: timeoutMs,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(b) } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => d += c);
      res.on('end', () => {
        const ms = Date.now() - t0;
        try { resolve({ ms, j: JSON.parse(d) }); } catch { resolve({ ms, raw: d.slice(0, 300) }); }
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
  const chunk = FILLER.repeat(200);
  while (body.length < nChars) body += chunk;
  const pos = Math.floor(body.length * needleAt);
  return body.slice(0, pos) + '\n' + NEEDLE + '\n' + body.slice(pos);
}

(async () => {
  log('=== Qwen4 attention ladder (Qwen3.8 standard) start ===');
  const cases = [4000, 20000, 60000, 160000, 200000, 320000, 480000];
  for (const chars of cases) {
    const text = build(chars, 0.5);
    const prompt = text + '\n\n问题：上面这段文字里出现的那一个编号是什么？只回答编号本身。';
    const r = await post({ model: MODEL, temperature: 0, max_tokens: 32, stream: false, messages: [{ role: 'user', content: prompt }] }, 3 * 3600 * 1000);
    if (r.err) { log(`${chars} chars 失败: ${r.err}`); continue; }
    const u = r.j?.usage || {};
    const ans = String(r.j?.choices?.[0]?.message?.content || '').trim();
    const hit = /XJ7-?4821/i.test(ans);
    log(`${chars} chars: prompt=${u.prompt_tokens} tok, ${Math.round(r.ms / 1000)}s, "${ans.slice(0, 24)}", ${hit ? 'HIT' : 'MISS'}`);
  }
  log('=== done ===');
})();