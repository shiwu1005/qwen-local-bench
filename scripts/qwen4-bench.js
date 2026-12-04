const http = require('node:http');
function chat(messages, maxTokens = 128) {
  return new Promise((resolve) => {
    const body = JSON.stringify({ model: (process.env.EVAL_MODEL || 'qwen4'), temperature: 0.6, top_p: 0.9, max_tokens: maxTokens, stream: false, messages });
    const t0 = Date.now();
    const req = http.request({ hostname: '127.0.0.1', port: Number(process.env.EVAL_PORT || 1246), path: '/v1/chat/completions', method: 'POST', timeout: 600000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => d += c);
      res.on('end', () => {
        const ms = Date.now() - t0;
        try {
          const j = JSON.parse(d);
          const m = j.choices[0].message || {};
          resolve({ text: String(m.content || m.reasoning_content || ''), ms, usage: j.usage, finish: j.choices[0].finish_reason });
        } catch { resolve({ text: '', ms, raw: d.slice(0, 200) }); }
      });
    });
    req.on('error', (e) => resolve({ err: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ err: 'timeout' }); });
    req.write(body); req.end();
  });
}
(async () => {
  const cases = [
    ['短问答', '用三句话介绍一下你自己。'],
    ['代码', '用 JavaScript 写一个函数，判断字符串是否是回文，只给代码。'],
    ['中文文史', '“三人行，必有我师焉”出自哪部书？一句话回答。'],
  ];
  for (const [name, q] of cases) {
    const r = await chat([{ role: 'user', content: q }]);
    if (r.err) { console.log(name, '失败:', r.err); continue; }
    const c = r.usage ? r.usage.completion_tokens : 0;
    const p = r.usage ? r.usage.prompt_tokens : 0;
    const tps = c ? (c / (r.ms / 1000)).toFixed(1) : '?';
    console.log(`[${name}] ${r.ms}ms  prompt=${p} out=${c}  ≈${tps} tok/s  finish=${r.finish}`);
    console.log('  ' + String(r.text).replace(/\s+/g, ' ').slice(0, 120));
  }
})();