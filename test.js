'use strict';
const assert=require('node:assert/strict'),L=require('./logic'),fs=require('node:fs'),cp=require('node:child_process');
const m=L.minute,t=Date.parse('2026-05-05T22:00:00+08:00');
let s={cut:0,track:[],home:{lat:30,lon:110}},events=[];
function pos(time,lat=30){return {_type:'location',lat,lon:110,acc:8,tst:time/1000}}
function add(time,lat,now=time){const prev=s.last;L.point(s,pos(time,lat),now,x=>events.push(x));L.learn(s,prev,now)}
for(let d=0;d<3;d++)for(let i=0;i<=190;i+=5)add(t+(d*1440+i)*m)
assert.equal(L.candidate(s).nights,3);assert.equal(s.zone,'家中');
let u=t+3100*m;
add(u,30.01);add(u+m,30.01);assert.equal(s.zone,'在外');
add(u+2*m,30,u+10*m);assert.equal(s.zone,'在外');assert.equal(L.fresh(s,u+20*m),false);
const trip=()=>({start:u+m,due:u+10*m,channels:['QQ','微信'],n:0,next:0});
s.trip=trip();add(u+11*m);add(u+12*m);assert(!s.trip);assert.equal(events.filter(x=>x.includes('到家')).length,1);
s.trip=trip();let calls=[];for(let i=24;i<65;i++)L.tick(s,u+i*m,k=>calls.push(k));assert.deepEqual(calls,['QQ','微信','QQ']);
s.trip={...trip(),due:u+200*m};L.tick(s,u+42*m,k=>calls.push(k));assert.equal(calls.length,4);
s.paused=true;add(u+43*m);assert.equal(s.last.time,u+12*m);
new Function(fs.readFileSync(__dirname+'/index.html','utf8').split('<script>')[1].split('</script>')[0]);
const tmp=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'dfy-'));
const env={...process.env,LOCALAPPDATA:tmp},app=__dirname+'/bridge.js';
const child=cp.spawn(process.execPath,[app,'test-server'],{env,stdio:['ignore','pipe','inherit']});
(async()=>{
 try{
 const [line]=await require('node:events').once(child.stdout,'data',{signal:AbortSignal.timeout(7000)});
 const {page,base,mobile,port}=JSON.parse(line),url='http://127.0.0.1:'+port,phone=url+'/'+mobile+'/';
 const post=(a,b)=>fetch(a,{method:'POST',headers:{'X-DFY':'yes'},body:JSON.stringify(b)});
 for(let p of ['','gps.svg','phone.svg','state'])assert.equal((await fetch(page+p)).status,200,p);
 assert.equal((await fetch(url+'/bad/')).status,404);
 assert.equal((await post(url+new URL(base).pathname,pos(Math.floor(Date.now()/1000)*1000))).status,200);
 assert.equal((await (await fetch(page+'trail')).json()).length,1);
 assert.equal((await fetch(phone+'trail')).status,404);
 const act=async(a,b,code=200)=>assert.equal((await post(a+'do',b)).status,code,b.op);
 const pair=(await (await fetch(phone+'pair')).json()).link.split('#')[1];
 const ping=()=>fetch(url+'/companion',{method:'POST',headers:{Authorization:'Bearer '+pair},body:'{"kind":"ping"}'});
 assert.equal((await ping()).status,200);
 await act(phone,{op:'unpair'},400);
 await act(page,{op:'unpair'});
 assert.equal((await ping()).status,404);
 const status=async()=>await (await fetch(phone+'state')).json();
 await act(phone,{op:'home'},400);await act(page,{op:'home'});
 await act(page,{op:'cfg',qq:'123456',port:'3001',token:'dummy',mcp:true});
 await act(phone,{op:'arm',due:Date.now()+m});assert((await status()).trip);
 assert(!('base' in await status()));await act(phone,{op:'safe'});assert(!(await status()).trip);
 assert.equal(JSON.parse(cp.execFileSync(process.execPath,[app,'check'],{env})).accuracy,8);
 const batch={batch:'a'.repeat(36),battery:12,gps:true,net:'Wi-Fi',points:[{t:Date.now()-90000000,lat:20,lon:99,acc:4}]};
 const push=()=>post(url+new URL(base).pathname,batch);
 assert.equal((await (await push()).json()).ack,batch.batch);
 assert.equal((await push()).status,200);
 assert.equal((await (await fetch(page+'delayed')).json()).length,1);
 assert.equal((await (await fetch(page+'state')).json()).device.battery,12);
 assert.equal((await status()).device,undefined);assert.equal((await fetch(phone+'delayed')).status,404);
 assert.equal((await status()).accuracy,8);
 await act(phone,{op:'pause'});assert.equal((await push()).status,409);assert((await status()).paused);
 await act(page,{op:'erase'});assert(!(await status()).home);
 console.log('PASS: simulation, private HTTP, QR, status, check-in and erase');
 }finally{child.kill();fs.rmSync(tmp,{recursive:true,force:true,maxRetries:3})}
})().catch(e=>{console.error(e);process.exitCode=1});
for(const extra of [{batt:0,bs:1},{batt:3,bs:2},{batt:100,bs:3},{}]){
 const state={track:[],cut:0,trip:{start:t,due:t+360*m,n:0,next:0,channels:['QQ']}};
 L.point(state,{...pos(t),...extra},t,()=>{});
 assert(!/batt|"bs"|report/.test(JSON.stringify(state)));
 const alerts=[];
 for(const mins of [9,10,11,20,30,40]){
 L.tick(state,t+mins*m,(_,text)=>alerts.push([mins,text]));
 assert.equal(L.missing(state,t+mins*m),mins>=10);
 }
 assert.deepEqual(alerts.map(a=>a[0]),[10,20,30]);
 assert(alerts.every(a=>a[1].includes('定位已中断')&&!/电量|充电|信号/.test(a[1])));
}
console.log('PASS: identical timeout at 0%, charging, full and unknown')
{
const state={track:[],cut:0,trip:{start:t,due:t+100*m,n:0,next:0,channels:[]}};
L.point(state,pos(t),t,()=>{});
const notices=[];
L.tick(state,t+10*m-1,k=>notices.push(k));assert.equal(notices.length,0);
L.tick(state,t+10*m,k=>notices.push(k));assert.deepEqual(notices,['本机']);
L.point(state,pos(t+m),t+12*m,()=>{});assert.equal(state.track.length,2);assert(L.missing(state,t+12*m));
L.point(state,pos(t+12*m),t+12*m,()=>{});assert(!L.missing(state,t+12*m));
console.log('PASS: local-only, 599999/600000 ms, backlog, recovery')
}
const html=fs.readFileSync(__dirname+'/relations.html','utf8');
new Function(html.split('<script>')[1].split('</script>')[0]);
const functions=html.slice(html.indexOf('function csv('),html.indexOf('function importBox('));
const analyze=new Function('const day=86400000,today=()=>Math.floor((Date.now()+28800000)/day);'+html.slice(html.indexOf('const make='),html.indexOf('function demoSet'))+functions+';return analyze')();
const msgs=[0,1,2].map(n=>({platform:'QQ',contact_id:'sample',name:'示例',time:Date.now()-n*86400000,direction:'out',text:'妈，吃饭了吗'}));
const res=analyze([...msgs,...msgs]);
assert.equal(res.valid,3);assert.equal(res.skipped,3);assert(!JSON.stringify([...res.found.values()]).includes('吃饭'));
console.log('PASS: relationship parser, de-duplication and removal of source text')
;(async()=>{
 const C=require('./companion');
 const c=C.setup();
 assert.equal((await c.call({kind:'ping'})).status,'手机已连接；AI 分析未启用');
 assert.equal((await c.call({kind:'screen',image:'/9j/Ag=='})).status,'已连接；本精简版不包含 AI 画面分析');
 assert.equal((await c.call({kind:'album',image:'/9j/Ag=='})).say,undefined);
 await assert.rejects(()=>c.call({kind:'unknown'}));
 console.log('PASS: slim companion keeps pairing health and disables AI inference')
})().catch(e=>{console.error(e);process.exitCode=1})
