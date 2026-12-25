'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),D=require('./desktop'),assets=require('./packages.json');
const data=D.inspect(JSON.stringify({BackendState:'Running',Self:{TailscaleIPs:['100.78.21.36']},Peer:{a:{OS:'android',HostName:'我的手机',TailscaleIPs:['100.88.11.22'],Online:true},b:{OS:'windows',TailscaleIPs:['100.89.11.23']}}}));
assert.equal(data.ip,'100.78.21.36');assert.equal(data.peers.length,1);assert(!D.inspect('bad').ip);
assert.equal(D.parsePing('pong from x via DERP(tok) in 20ms').kind,'relay');
assert.equal(D.parsePing('timeout').kind,'unknown');
assert.equal(D.parsePing('pong from x via [2001:db8::1]:12345 in 12ms').kind,'direct');
assert(!D.verify(Buffer.from('bad'),assets.Sunshine));
const mock={network:async()=>data,exec:async()=> 'pong from x via DERP(tok) in 30ms\npong from x via 192.0.2.1:4567 in 21ms',port:async()=>true,download:async a=>process.env.TEST_ASSETS?fs.readFileSync(require('node:path').join(process.env.TEST_ASSETS,a.name)):Buffer.alloc(5)};
if(process.argv[2]==='ui')D.launch({...mock,onReady:url=>console.log(url)});
else D.launch({...mock,onReady:async(url,server)=>{
 try{
 const post=(uri,body)=>fetch(url+uri,{method:'POST',body,headers:{'X-DFY':'desktop'}});
 assert.equal((await fetch(url)).status,200);
 assert.equal((await fetch(new URL(url).origin)).status,404);
 assert.equal((await (await fetch(url+'status')).json()).ip,data.ip);
 for(const u of ['moon.svg','android.svg'])assert.match(await (await fetch(url+u)).text(),/<svg/);
 assert.equal((await post('check','100.78.21.36')).status,403);
 assert.equal((await post('check','8.8.8.8')).status,403);
 assert.equal((await (await post('check','100.88.11.22')).json()).kind,'direct');
 assert.equal((await fetch(url+'check',{method:'POST'})).status,404);
 for(const u of ['sunshine','moonlight']){
 const r=await post(u,'');assert.equal(r.status,process.env.TEST_ASSETS?200:502);
 if(process.env.TEST_ASSETS)assert(D.verify(Buffer.from(await r.arrayBuffer()),assets[u==='sunshine'?'Sunshine':'moonlight-android']));
 }
 console.log('PASS: network parsing, device restriction, port checks (mock), QR, downloads, access controls')
 }finally{server.close()}
}});
