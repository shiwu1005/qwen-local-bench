const http=require('http');
const port=Number(process.argv[2]);
const body=JSON.stringify({model:'x',temperature:0.3,max_tokens:300,stream:false,messages:[{role:'user',content:'介绍一下苏州的园林，200字左右。'}]});
const req=http.request({hostname:'127.0.0.1',port,path:'/v1/chat/completions',method:'POST',timeout:600000,headers:{'content-type':'application/json','content-length':Buffer.byteLength(body)}},r=>{let d='';r.setEncoding('utf8');r.on('data',c=>d+=c);r.on('end',()=>{const j=JSON.parse(d);console.log('  timings:',JSON.stringify(j.timings))})});
req.on('error',e=>console.log('  错误',e.message));req.write(body);req.end();
