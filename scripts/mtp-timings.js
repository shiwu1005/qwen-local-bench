const http=require('http');
const port=Number(process.argv[2]);
const body=JSON.stringify({model:'x',temperature:0.3,max_tokens:400,stream:false,response_format:undefined,messages:[{role:'user',content:'详细介绍一下杭州这座城市，包括历史、文化、美食、景点，不少于 300 字。'}]});
const t0=Date.now();
const req=http.request({hostname:'127.0.0.1',port,path:'/v1/chat/completions',method:'POST',timeout:600000,headers:{'content-type':'application/json','content-length':Buffer.byteLength(body)}},r=>{let d='';r.setEncoding('utf8');r.on('data',c=>d+=c);r.on('end',()=>{const j=JSON.parse(d);const t=j.timings||{};console.log(`  port ${port}: 端到端 ${((j.usage.completion_tokens/((Date.now()-t0)/1000))).toFixed(1)} tok/s | decode ${t.predicted_per_second?t.predicted_per_second.toFixed(1):'?'} tok/s | prefill ${t.prompt_per_second?t.prompt_per_second.toFixed(0):'?'} tok/s | n_pred=${t.predicted_n}`)});});
req.on('error',e=>console.log('  错误',e.message));req.write(body);req.end();
