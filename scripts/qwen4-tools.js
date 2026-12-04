const http = require('node:http');
const PORT = Number(process.env.EVAL_PORT || 1246);
const MODEL = process.env.EVAL_MODEL || 'qwen4';

function post(body) {
  return new Promise((resolve) => {
    const b = JSON.stringify(body);
    const t0 = Date.now();
    const req = http.request({ hostname: '127.0.0.1', port: PORT, path: '/v1/chat/completions', method: 'POST', timeout: 300000,
      headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(b) } }, (res) => {
      let d = ''; res.setEncoding('utf8'); res.on('data', (c) => d += c);
      res.on('end', () => { try { resolve({ j: JSON.parse(d), ms: Date.now() - t0 }); } catch { resolve({ raw: d.slice(0, 300), ms: Date.now() - t0 }); } });
    });
    req.on('error', (e) => resolve({ err: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ err: 'timeout' }); });
    req.write(b); req.end();
  });
}

const tools = [{
  type: 'function',
  function: {
    name: 'get_weather',
    description: '查询指定城市的天气',
    parameters: { type: 'object', properties: { city: { type: 'string', description: '城市名' } }, required: ['city'] },
  },
}];

(async () => {
  // 1) 触发工具调用
  const r1 = await post({ model: MODEL, temperature: 0.2, max_tokens: 256, tools, tool_choice: 'auto',
    messages: [{ role: 'user', content: '北京今天天气怎么样？帮我查一下。' }] });
  if (r1.err) { console.log('调用失败', r1.err); return; }
  const m = r1.j[0]?.choices?.[0] || r1.j?.choices?.[0];
  const msg = m.message || {};
  const calls = msg.tool_calls || [];
  console.log(`1) 工具调用 ${r1.ms}ms  finish=${m.finish_reason}  tool_calls=${calls.length}`);
  for (const c of calls) console.log(`   → ${c.function?.name}(${c.function?.arguments})`);

  // 2) 回灌工具结果
  if (calls.length) {
    const r2 = await post({ model: MODEL, temperature: 0.2, max_tokens: 200, tools,
      messages: [
        { role: 'user', content: '北京今天天气怎么样？帮我查一下。' },
        msg,
        { role: 'tool', tool_call_id: calls[0].id, content: '{"city":"北京","weather":"晴","temp":"6~14℃"}' },
      ] });
    const m2 = r2.j?.choices?.[0] || {};
    console.log(`2) 结果回灌 ${r2.ms}ms  finish=${m2.finish_reason}`);
    console.log('   ' + String(m2.message?.content || '').replace(/\s+/g, ' ').slice(0, 160));
  }

  // 3) 不调用工具的普通问答
  const r3 = await post({ model: MODEL, temperature: 0.2, max_tokens: 80, messages: [{ role: 'user', content: '1+1 等于几？只回数字。' }] });
  const m3 = r3.j?.choices?.[0] || {};
  console.log(`3) 普通问答 ${r3.ms}ms → ${JSON.stringify(String(m3.message?.content || '').slice(0, 40))}`);
})();