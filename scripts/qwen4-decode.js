const http = require('node:http');
const PORT = Number(process.env.EVAL_PORT || 1247);
const MODEL = process.env.EVAL_MODEL || 'qwen4';
function chat(prompt, maxTokens) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ model: MODEL, temperature: 0.3, max_tokens: maxTokens, stream: false, messages: [{ role: 'user', content: prompt }] });
    const t0 = Date.now();
    let first = 0;
    const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', timeout: 600000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => { if (!first) first = Date.now(); d += c; });
      res.on('end', () => {
        const ms = Date.now() - t0;
        try {
          const j = JSON.parse(d);
          resolve({ ms, first, usage: j.usage, text: String(j.choices[0].message?.content || '') });
        } catch { resolve({ ms, err: 'parse' }); }
      });
    });
    req.on('error', (e) => resolve({ err: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ err: 'timeout' }); });
    req.write(body); req.end();
  });
}
(async () => {
  const r = await chat('详细介绍一下杭州这座城市，包括历史、文化、美食、景点，不少于 300 字。', 400);
  if (r.err) { console.log('失败', r.err); return; }
  const out = r.usage?.completion_tokens || 0;
  const pre = r.usage?.prompt_tokens || 0;
  console.log(`  总耗时 ${r.ms}ms  首字节 ${r.first - (r.ms - (r.ms))}ms  prompt=${pre} out=${out}`);
  console.log(`  解码速度 ≈ ${(out / (r.ms / 1000)).toFixed(1)} tok/s（含 prefill，输出 ${out} token）`);
  console.log('  开头: ' + String(r.text).replace(/\s+/g, ' ').slice(0, 80));
})();