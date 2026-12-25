'use strict';
const http=require('node:http'),net=require('node:net'),path=require('node:path'),fs=require('node:fs'),cp=require('node:child_process'),crypto=require('node:crypto');
const assets=require('./packages.json'),QR=require('./QRCode');
const cli=path.join(process.env.ProgramFiles||'C:\\Program Files','Tailscale','tailscale.exe');
const android='https://tailscale.com/download/android';
const exec=(args,timeout=5000)=>new Promise(resolve=>cp.execFile(cli,args,{windowsHide:true,timeout,maxBuffer:4194304},(err,stdout)=>resolve(stdout||'')));
const ip4=p=>p?.TailscaleIPs?.find(ip=>net.isIPv4(ip)&&/^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip));
function inspect(raw){
 let t;try{t=JSON.parse(raw)}catch{return {note:'无法读取 Tailscale，请检查安装位置或重新打开客户端',peers:[]}}
 const ip=ip4(t.Self);
 if(t.BackendState!=='Running'||!ip)return {note:'请在电脑开启并登录 Tailscale',peers:[]};
 return {ip,note:'电脑已连接 Tailscale',peers:Object.values(t.Peer||{}).filter(p=>p.OS?.toLowerCase()==='android'&&ip4(p)).map(p=>({ip:ip4(p),name:(p.HostName||'Android').slice(0,48),online:!!p.Online}))}
}
async function network(){return fs.existsSync(cli)?inspect(await exec(['status','--json'])):{peers:[],note:'未在标准安装目录找到 Tailscale'};}
function parsePing(raw){
 const lines=raw.split(/\r?\n/).filter(x=>/pong from/i.test(x)),last=lines.at(-1)||'';
 const time=(last.match(/\bin ([.\d]+(?:ms|s|µs))\s*$/)||[])[1]||'';
 if(/via DERP\(|via (?:peer-)?relay/i.test(last))return {kind:'relay',msg:'当前经过中继，先不要串流。切换手机网络或家庭网络后重测。'};
 if(/ via (?:\d{1,3}(?:\.\d{1,3}){3}|\[[a-f\d:]+\]):\d+/i.test(last))return {kind:'direct',msg:'已直连 '+time+'。接下来请在 Moonlight 打开 Desktop，实际画面和操作以手机为准。'};
 return {kind:'unknown',msg:'尚未确认直连。检查手机 Tailscale 是否在线，或稍后再试。'}
}
function port(n){return new Promise(resolve=>{
 const socket=net.connect(n,'127.0.0.1');const finish=ok=>{socket.destroy();resolve(ok)};
 socket.setTimeout(900);socket.on('error',()=>finish(false));socket.once('timeout',()=>finish(false));socket.once('connect',()=>finish(true))
})}
function qr(url){
 const q=new QR(0,1);q.addData(url);q.make();let n=q.getModuleCount(),d='';
 for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(q.isDark(i,j))d+='M'+j+' '+i+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+(n+8)+' '+(n+8)+'"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="'+d+'"/></svg>'
}
function verify(data,a){return data.length===a.size&&crypto.createHash('sha256').update(data).digest('hex')===a.sha}
async function download(a){
 const data=await fs.promises.readFile(path.join(__dirname,a.path));
 if(!verify(data,a))throw Error();return data;
}
function launch(service={}){
 const token=crypto.randomBytes(24).toString('hex'),prefix='/'+token+'/';
 let pinging=false,loading=false;
 const app=http.createServer(async(req,res)=>{
  const send=(code,value,type='application/json')=>{
   res.writeHead(code,{'Content-Type':type,'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
   res.end(type==='application/json'?JSON.stringify(value):value)
  };
  try{
   if(req.headers.host!=='127.0.0.1:'+app.address().port||!req.url.startsWith(prefix))return send(404,{});
   let op=req.url.slice(prefix.length);
   if(req.method==='GET'){
    if(!op)return send(200,fs.readFileSync(path.join(__dirname,'index.html')),'text/html;charset=utf-8');
    if(op==='status'){
     const [ts,admin,stream]=await Promise.all([(service.network||network)(),(service.port||port)(47990),(service.port||port)(47989)]);
     return send(200,{...ts,admin,stream})
    }
    if(op==='android.svg'||op==='moon.svg')return send(200,qr(op==='android.svg'?android:assets['moonlight-android'].url),'image/svg+xml');
   }
   if(req.method==='POST'&&req.headers['x-dfy']==='desktop'){
    let body='';for await(let x of req){body+=x;if(body.length>64)return send(413,{})}
    if(op==='check'){
     if(pinging)return send(409,{});
     const info=await (service.network||network)();
     if(!net.isIPv4(body)||!info.peers.some(p=>p.ip===body))return send(403,{});
     pinging=true;
     try{return send(200,parsePing(await (service.exec||exec)(['ping','--c=5','--timeout=2s',body],13000)))}finally{pinging=false}
    }
    if(op==='sunshine'||op==='moonlight'){
     if(loading)return send(409,{});
     loading=true;try{
      const a=assets[op==='sunshine'?'Sunshine':'moonlight-android'];
      const content=await (service.download||download)(a);
      if(!verify(content,a))throw Error();
      res.setHeader('Content-Disposition','attachment; filename="'+a.name+'"');return send(200,content,'application/octet-stream');
     }finally{loading=false}
    }
   }
   send(404,{});
  }catch{send(502,{})}
 });
 app.listen(0,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+app.address().port+prefix;
  if(service.onReady)return service.onReady(url,app);
  console.log('大肥鱼 · 远程桌面助手\n仅在本机打开此地址，勿转发\n'+url+'\n关闭窗口仅停止向导，不会关闭 Sunshine 或 Tailscale。');
  if(process.platform==='win32')cp.spawn(path.join(process.env.SystemRoot,'explorer.exe'),[url],{stdio:'ignore'}).on('error',()=>{});
 });
 return app;
}
if(require.main===module)launch();
module.exports={launch,inspect,parsePing,verify};
