'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),cp=require('node:child_process');
const rand=()=>require('node:crypto').randomBytes(24).toString('hex');
const dir=path.join(process.env.LOCALAPPDATA||require('node:os').homedir(),'DFYGuard2'),file=path.join(dir,'session.json');
const yaml=()=>`- id: mcp-owner-route
  name: '@deepseek-ai/dsh-mcp-client'
  config:
    serverName: ownerroute
    transport: stdio
    command: '${process.execPath.replaceAll("'","''")}'
    args: ['${__filename.replaceAll("'","''")}','mcp']
`;
async function query(){
 try{const {port,read}=JSON.parse(fs.readFileSync(file));if(!Number.isInteger(port))throw Error();
 const r=await fetch('http://127.0.0.1:'+port+'/read',{headers:{Authorization:'Bearer '+read},redirect:'error',signal:AbortSignal.timeout(2000)});
 return JSON.stringify(await r.json())
 }catch{return '接收端未启动或无法连接，当前位置未知。'}
}
function relationship(input){
 if(typeof input?.platform!=='string'||typeof input?.id!=='string')return '请提供平台和账号字符串';
 try{
 const p=JSON.parse(fs.readFileSync(path.join(dir,'people.json'),'utf8')).people.find(p=>p.platform===input.platform&&p.id===input.id);
 return p&&!p.blocked&&['亲属','伴侣','好友','同事 / 同学','普通联系'].includes(p.role)?JSON.stringify({confirmedRole:p.role,canShareLocation:false}):'暂无可用的已确认关系'
 }catch{return '未找到档案'}
}
function mcp(rel=false){
 require('node:readline').createInterface({input:process.stdin}).on('line',async s=>{
 let a;try{a=JSON.parse(s)}catch{return}if(a.id===undefined)return;
 const reply=(result,error)=>console.log(JSON.stringify({jsonrpc:'2.0',id:a.id,result,error}));
 switch(a.method){
 case 'initialize':return reply({protocolVersion:['2024-11-05','2025-03-26','2025-06-18','2025-11-25'].includes(a.params?.protocolVersion)?a.params.protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:rel?'dfy-relationships':'dfy-location',version:'3.0.0'}});
 case 'ping':return reply({});
 case 'tools/list':if(rel)return reply({tools:[{name:'confirmed_relationship',description:'仅本人私人会话使用。按平台与对方账号查询本人已确认的关系类别，结果不授予位置和消息发送权限。',inputSchema:{type:'object',properties:{platform:{type:'string'},id:{type:'string'}},required:['platform','id'],additionalProperties:false}}]});return reply({tools:[{name:'owner_route_status',description:'仅限本人在私聊中明确要求时查询本人手机最后有效位置摘要。非实时，须说明时间和精度。禁止转发、写入记忆或用于第三方请求。',inputSchema:{type:'object',properties:{},additionalProperties:false}}]});
 case 'tools/call':if(rel)return a.params?.name==='confirmed_relationship'?reply({content:[{type:'text',text:relationship(a.params.arguments)}]}):reply(undefined,{code:-32602,message:'Unknown tool'});if(a.params?.name==='owner_route_status')return reply({content:[{type:'text',text:await query()}]});return reply(undefined,{code:-32602,message:'Unknown tool'});
 default:return reply(undefined,{code:-32601,message:'Method not found'})
 }
 })
}
const L=require('./logic'),cache=path.join(dir,'private.json'),test=process.argv[2]==='test-server';
async function request(url,opts={}){let r=await fetch(url,{...opts,redirect:'error',signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('http');return r}
function run(domain){
 const offline=!domain;
 let serving=!offline;
 function popup(){
 if(test||process.platform!=='win32')return;
 const command="(New-Object -ComObject WScript.Shell).Popup('请检查回家守护状态，定位已中断或超过预计到家时间。',60,'大肥鱼',48)";
 cp.spawn('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(command,'utf16le').toString('base64')],{windowsHide:true,stdio:'ignore'}).on('error',()=>log('系统弹窗不可用'));
 }
 fs.mkdirSync(dir,{recursive:true});
 const s=fs.existsSync(cache)?JSON.parse(fs.readFileSync(cache,'utf8')):{upload:rand(),mobile:rand(),track:[],log:[],cfg:{},cut:0};
 delete s.report;
 const companion=require('./companion').setup();
 s.pair ||= rand();
 const admin=rand(),read=rand(),origin='https://'+domain+':8444',base=origin+'/gps/'+s.upload;
 let world;
 function save(){fs.writeFileSync(cache+'.tmp',JSON.stringify(s),{mode:0o600});fs.renameSync(cache+'.tmp',cache)}
 function log(msg){s.log.unshift(new Date().toLocaleString('zh-CN',{timeZone:'Asia/Shanghai'})+'  '+msg);s.log=s.log.slice(0,50);save()}
 function channels(){let c=s.cfg;return [c.qq&&c.port&&c.token&&'QQ',c.wx&&'微信',c.dy&&c.dyToken&&'抖音'].filter(Boolean)}
 async function send(k,msg){
 const c=s.cfg;
 if(offline||k==="本机")return;
 try{
 if(!channels().includes(k)||test)throw Error();
 let url,payload,headers={'Content-Type':'application/json'};
 if(k==='QQ'){url='http://127.0.0.1:'+c.port+'/send_private_msg';headers.Authorization='Bearer '+c.token;payload={user_id:Number(c.qq),message:msg,auto_escape:true}}
 if(k==='微信'){url='https://www.pushplus.plus/send';payload={token:c.wx,title:'大肥鱼 · 个人提醒',content:msg,template:'txt'}}
 if(k==='抖音'){url='http://127.0.0.1:'+c.dy+'/notify-owner';headers.Authorization='Bearer '+c.dyToken;payload={text:msg,requestId:rand()}}
 const j=await (await request(url,{method:'POST',headers,body:JSON.stringify(payload)})).json();
 if(k==='QQ'?j.retcode!==0||j.status!=='ok'||!j.data?.message_id:k==='微信'?j.code!==200:j.sent!==true)throw Error();
 log(k+' 接口已受理，未验证本人收到')
 }catch{log(k+' 发送失败或结果未知，请检查渠道')}
 }
 function event(m){if(m==='离家'&&s.cfg.hours&&!s.trip){const t=Date.now();s.trip={start:t,due:t+Number(s.cfg.hours)*3600000,n:0,next:0,channels:channels()}}log(m);if(s.cfg.events&&channels().length)void send(channels()[0],'主人，'+m+'。')}
 function tick(){for(const [k,v] of Object.entries(s.delayed||{}))if(Date.now()-v.received>86400000)delete s.delayed[k];if(s.device&&Date.now()-s.device.time>86400000)delete s.device;L.prune(s,Date.now());L.tick(s,Date.now(),(k,msg)=>{log('守护提醒 '+s.trip.n+' / 3 · '+(offline?'仅本机':k));popup();void send(k,msg)});save()}

 async function amap(route,args){
 if(offline||test||!s.cfg.key)throw Error();
 const rsp=await request('https://restapi.amap.com/v3/'+route+'?'+new URLSearchParams({...args,key:s.cfg.key}));
 if(route==='staticmap'){if(!rsp.headers.get('content-type')?.startsWith('image/'))throw Error();return Buffer.from(await rsp.arrayBuffer())}
 let j=await rsp.json();if(j.status!=='1')throw Error();return j
 }
 let busy=false,revision=0,img=null;
 async function convert(points){
 const loc=points.map(a=>a.lon.toFixed(6)+','+a.lat.toFixed(6)).join('|');
 const r=(await amap('assistant/coordinate/convert',{coordsys:'gps',locations:loc})).locations.split(';');
 if(r.length!==points.length||r.some(x=>!/^[-.0-9]+,[-.0-9]+$/.test(x)))throw Error();return r
 }
 async function update(){
 if(offline||!s.cfg.key||busy||!L.fresh(s,Date.now())||Date.now()-(s.lookup||0)<60000)return;
 let a=s.last,v=revision;if(a.g&&a.address)return;busy=true;s.lookup=Date.now();
 try{
 const g=(await convert([a]))[0];
 const j=await amap('geocode/regeo',{location:g,radius:'150',extensions:'all'});
 if(v!==revision)return;
 a.g=g;const addr=j.regeocode.addressComponent;
 a.address=[addr.province,addr.city,addr.district,addr.township,addr.streetNumber?.street||j.regeocode.roads?.[0]?.name].filter(x=>typeof x==='string').join('')||'地址未知';
 s.mapError='';save()
 }catch{if(v===revision)s.mapError='高德解析失败，请检查网络、Key 与额度'}finally{busy=false}
 }
 setInterval(update,90000);
 async function map(kind){
 const guess=L.candidate(s),pts=kind==='guess'?(guess?[guess]:[]):s.track.filter(p=>Date.now()-p.time<86400000);
 if(!pts.length||s.paused||!s.cfg.key)throw Error();
 const tag=revision+kind+pts.length+JSON.stringify(pts.at(-1));if(img?.tag===tag)return img.buffer;
 const list=pts.filter((p,i)=>i%Math.ceil(pts.length/80)===0||i===pts.length-1),coords=[],v=revision;
 for(let i=0;i<list.length;i+=35)coords.push(...await convert(list.slice(i,i+35)));
 const args={size:'800*460',markers:'mid,0xDC552F,A:'+coords.at(-1)};
 let parts=[];list.forEach((p,i)=>{if(!i||p.time-list[i-1].time>Math.max(900000,86400000/Math.max(1,list.length)*3))parts.push([]);parts.at(-1).push(coords[i])});
 const paths=parts.filter(p=>p.length>1).map(p=>'5,0x007874,0.9,,:'+p.join(';')).join('|');
 if(paths)args.paths=paths;else{args.location=coords.at(-1);args.zoom='15'}
 const buffer=await amap('staticmap',args);if(v!==revision)throw Error();img={tag,buffer};return buffer
 }
 function status(){
 const fresh=L.fresh(s,Date.now());return {state:s.paused?'暂停':L.missing(s,Date.now())?'定位失联，当前位置未知':fresh?s.nowZone||'未设家':'无近期有效定位，当前位置未知',time:s.last?.time,accuracy:s.last?.acc,street:fresh?s.last.address||'街道未知':undefined,trip:s.trip?{due:s.trip.due,sentAttempts:s.trip.n}:null}
 }
 function qr(link){const QR=require('./QRCode'),q=new QR(0,1);q.addData(link);q.make();let n=q.getModuleCount(),d='';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))d+='M'+j+' '+i+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>'}
 function action(a,local){
 const now=Date.now();
 if(a.op==='safe'){s.trip=null;log('本人已报平安');return}
 if(a.op==='arm'){
 const due=Number(a.due);if(!s.home||s.paused||!(due>now&&due<=now+48*3600000))throw Error();
 s.trip={start:now,due,n:0,next:0,channels:channels()};log('已设本次预计到家时间');return
 }
 if(a.op==='pause'){s.paused=true;s.trip=null;revision++;img=null;log('暂停接收，提醒已取消');return}
 if(!local)throw Error();
 if(a.op==='unpair'){s.pair=rand();log('已更换陪伴连接码');return}
 if(a.op==='resume'&&s.paused){s.paused=false;s.cut=now;s.last=s.anchor=s.candidate=s.nowZone=s.zone=null;log('已恢复，等待新位置');return}
 if(a.op==='erase'){delete s.device;delete s.delayed;revision++;img=null;s.track=[];s.stays=[];s.home=s.last=s.trip=s.candidate=s.anchor=s.zone=s.nowZone=null;s.log=[];s.paused=true;s.cut=now;log('已清除本地位置并暂停');return}
 if(a.op==='home'||a.op==='guess'){
 const x=a.op==='home'?L.fresh(s,now)&&s.last:L.candidate(s);if(!x||s.paused)throw Error();
 s.trip=null;s.home={lat:x.lat,lon:x.lon};s.zone=s.nowZone=s.candidate=null;log('家庭区域已确认');return}
 if(a.op==='cfg'){
 let c={...s.cfg};for(let k of ['port','qq','token','key','wx','dy','dyToken','hours']){let x=String(a[k]||'').trim();if(x==='-')delete c[k];else if(x)c[k]=x}
 if(c.qq&&!/^[1-9][0-9]{4,11}$/.test(c.qq))throw Error();
 for(let k of ['port','dy'])if(c[k]&&(!/^\d+$/.test(c[k])||+c[k]<1024||+c[k]>65535))throw Error();
 if(c.hours&&!(+c.hours>=1&&+c.hours<=48))throw Error();
 c.events=!!a.events;c.mcp=!!a.mcp;
 if(s.cfg.key!==c.key){revision++;img=null;s.lookup=0;s.mapError='';for(let p of [...s.track,s.last].filter(Boolean)){delete p.g;delete p.address}}
 s.cfg=c;s.trip=null;log('设置已保存，原守护计时已取消');void update();return}
 if(a.op==='test'&&channels().includes(a.k)){void send(a.k,'主人，这是大肥鱼的本人通道测试，请确认手机收到。');return}
 throw Error()
 }
 world=require('./world').setup({dir,test,remote:()=>serving,qr,origin,companion});
 const handler=local=>async(req,res)=>{
 function out(code,x,type='application/json'){res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; img-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'"});res.end(type==='application/json'?JSON.stringify(x):x)}
 try{
 let route=req.url.split('?')[0];
 if(local&&req.headers.host!=='127.0.0.1:'+ui.address().port)return out(403,{});
 if(local&&route==='/read'&&req.headers.authorization==='Bearer '+read)return out(200,s.cfg.mcp?status():{state:'MCP 查询已关闭'});
 const worldOp=world.auth(route,admin,local);
 if(typeof worldOp==='string')return await world.serve(worldOp,local,req,res,out);
 const ai=!local&&!offline&&route==='/companion'&&req.headers.authorization==='Bearer '+s.pair;
 const post=req.method==='POST';let body='';
 if(post)for await(let b of req){body+=b.toString("latin1");if(body.length>(ai?760000:local&&route==='/'+admin+'/people'?8000000:65536))return out(413,{})}
 if(post)body=Buffer.from(body,'latin1').toString('utf8');
 if(ai&&post){const params=JSON.parse(body);if(params.kind==='health'){world.observe({kind:'ping'},{});return out(200,{status:'ok'})}if(test&&params.kind!=='ping')return out(403,{});const result=await companion.call(params);world.observe(params,result);return out(200,result)}
 if(!local&&offline)return out(403,{});
 if(!local&&post&&route==='/gps/'+s.upload){
 const p=JSON.parse(body||'{}'),prev=s.last;
 if(p.batch!==undefined){
  if(s.paused)return out(409,{});
  const now=Date.now();
  if(!/^[0-9a-f-]{36}$/.test(p.batch)||!Array.isArray(p.points)||p.points.length>80||
   !Number.isInteger(p.battery)||p.battery< -1||p.battery>100||
   !['移动网络','Wi-Fi','VPN','其他网络'].includes(p.net)||typeof p.gps!=='boolean')return out(400,{});
  const rows=p.points.map(({t,lat,lon,acc})=>{
   if(!Number.isSafeInteger(t)||t<=0||t>now+30000||![lat,lon,acc].every(Number.isFinite)||Math.abs(lat)>90||Math.abs(lon)>180||acc<0||acc>100)throw Error();
   return {time:t,lat,lon,acc}
  }).sort((a,b)=>b.time-a.time);
  s.device={time:now,battery:p.battery,net:p.net,gps:p.gps};
  for(const a of rows){
   if(a.time<=s.cut)continue;
   const row={_type:'location',...a,tst:a.time/1000};
   if(now-a.time>=86400000||(s.track.length>=3000&&a.time<s.track[0].time)){
    s.delayed??={};s.delayed[a.time]={...a,received:now};continue;
   }
   L.point(s,row,now,event);
  }
  if(prev!==s.last){L.learn(s,prev,now);void update()}
  save();return out(200,{ack:p.batch})
 }
 L.point(s,p,Date.now(),event);
 if(prev!==s.last){L.learn(s,prev,Date.now());void update()}save();return out(200,[])}
 const prefix='/'+(local?admin:s.mobile)+'/';if(!route.startsWith(prefix))return out(404,{});
 const op=route.slice(prefix.length);
 if(local&&op==='relations')return out(200,fs.readFileSync(path.join(__dirname,'relations.html')),'text/html; charset=utf-8');
 if(local&&op==='people'){
 const f=path.join(dir,'people.json');
 let doc=fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')):{rev:0,people:[]};
 if(!post)return out(200,doc);
 if(req.headers['x-dfy']!=='yes')return out(403,{});
 const {rev,people}=JSON.parse(body);
 if(doc.rev!==rev)return out(409,{});
 if(!Array.isArray(people)||!people.every(p=>p&&typeof p.key==='string'&&typeof p.name==='string'&&p.days&&typeof p.days==='object'))return out(400,{});
 fs.writeFileSync(f+'.tmp',JSON.stringify({rev:rev+1,people}),{mode:0o600});fs.renameSync(f+'.tmp',f);
 return out(200,{rev:rev+1})
 }
 if(!op)return out(200,fs.readFileSync(path.join(__dirname,'index.html')),'text/html; charset=utf-8');
 if(op==='do'&&post&&req.headers['x-dfy']==='yes'){action(JSON.parse(body),local);return out(200,{ok:true})}
 if(op==='pair'&&serving)return out(200,{link:origin+'/companion#'+s.pair});
 if(op==='state')return out(200,{...status(),local,paused:!!s.paused,home:!!s.home,channels:channels(),...(local?{device:s.device,delayed:Object.keys(s.delayed||{}).length,last:s.last&&[s.last.lat,s.last.lon],guess:L.candidate(s),log:s.log,companion:companion.status(),points:s.track.length,serving,offline,base:serving?base:"",hasKey:!!s.cfg.key,mapError:s.mapError,events:s.cfg.events,mcp:s.cfg.mcp,hours:s.cfg.hours,qq:s.cfg.qq,port:s.cfg.port}: {})});
 if(local&&op==='delayed')return out(200,s.paused?[]:Object.values(s.delayed||{}));
 if(local&&op==='trail')return out(200,s.paused?[]:s.track.filter(p=>Date.now()-p.time<86400000).map(p=>[p.lon,p.lat,p.time]));
 if(local&&serving&&['gps.svg','phone.svg'].includes(op))return out(200,qr(op==='gps.svg'?base:origin+'/'+s.mobile+'/'),'image/svg+xml');
 if(local&&['route','guess'].includes(op))return out(200,await map(op),'image/png');
 out(404,{})
 }catch{out(400,{ok:false})}
 };
 const ui=http.createServer(handler(true)),phone=http.createServer(handler(false));
 phone.listen(test||offline?0:18766,'127.0.0.1',()=>ui.listen(0,'127.0.0.1',()=>{
 tick();setInterval(tick,10000);
 const port=ui.address().port,page='http://127.0.0.1:'+port+'/'+admin+'/';
 fs.writeFileSync(file,JSON.stringify({port,read}),{mode:0o600});
 if(test)return console.log(JSON.stringify({port:phone.address().port,page,mobile:s.mobile,base}));
 fs.writeFileSync(path.join(__dirname,'DSH.yaml'),yaml());
 fs.writeFileSync(path.join(__dirname,'Relationships.yaml'),yaml().replace('mcp-owner-route','mcp-owner-relations').replace('ownerroute','ownerrelations').replace(",'mcp']",",'relations-mcp']"));
 console.log('仅本人使用，保持本窗口运行。电脑管理页 '+page+'space/');
 if(process.env.DFY_DESKTOP_SHELL!=='1')cp.spawn('explorer.exe',[page+'space/'],{stdio:'ignore'}).on('error',()=>{});
 if(offline){log("离线模式，仅本机计时和提醒");return}
 const child=cp.spawn('tailscale.exe',['serve','--https=8444','http://127.0.0.1:18766'],{stdio:'inherit'});
 function disconnected(){serving=false;log('手机接收服务已退出，电脑计时继续。请检查 Tailscale 并重启 START.cmd')}
 child.on('exit',disconnected);child.on('error',disconnected)
 }))
}
if(process.argv[2]==='relations-mcp')mcp(true);
else if(process.argv[2]==='mcp')mcp();
else if(process.argv[2]==='check')query().then(console.log);
else if(process.argv[2]==='offline')run('');
else if(test)run('test.ts.net');
else{const t=JSON.parse(cp.execFileSync('tailscale.exe',['status','--json'],{encoding:'utf8'})),d=t.Self?.DNSName?.replace(/\.$/,'');
 if(t.BackendState!=='Running'||!/^[-a-z0-9.]+\.ts\.net$/i.test(d||''))throw Error('请先登录 Tailscale 并开启 MagicDNS。');run(d)}
