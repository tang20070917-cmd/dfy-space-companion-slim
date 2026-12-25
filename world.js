'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),cp=require('node:child_process'),crypto=require('node:crypto');
const token=()=>crypto.randomBytes(24).toString('hex'),stamp=()=>Date.now(),day=t=>new Date((t??stamp())+28800000).toISOString().slice(0,10);
const rooms=['水族馆','图书馆','工作室','游戏室','花园','卧室'];
const assets={'':'index.html','room.js':'room.js','app.js':'app.js','style.css':'style.css','three.js':'three.js','rounded.js':'rounded.js'};
function setup({dir,test,remote,qr,origin,infer,companion}){
 const root=path.join(dir,'World3');fs.mkdirSync(root,{recursive:true});
 const file=path.join(root,'book.json'),s=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{entries:[],events:[],files:[],room:0,style:0,since:stamp()};
 let lastPhone=0,notified=false,monitor={gpu:'未读取'},stampStats=0,scanning=false,clip=null,projectTime=0;
 for(const k of ['model','auto','greet','usage','studyDay','lessonCount','reflected','helloCount','lastHello'])delete s[k];
 const save=()=>{fs.writeFileSync(file+'.tmp',JSON.stringify(s),{mode:0o600});fs.renameSync(file+'.tmp',file)};
 function event(title){s.events.unshift({at:stamp(),title});s.events.length=Math.min(100,s.events.length);save()}
 function entry(type,text,title='',extra={}){const x={id:token(),at:stamp(),type,text,title,...extra};s.entries.unshift(x);save();return x}
 function observe(a,r){
  if(a.kind==='ping'||['album','screen','usage'].includes(a.kind)){lastPhone=stamp();notified=false}
  if(a.kind==='usage'&&['游戏','视频','阅读','音乐','社交'].includes(a.category))s.interest=a.category;
  if(['screen','album'].includes(a.kind)&&s.events[0]?.title!=='已接收共享画面（本版本未启用 AI 分析）')event('已接收共享画面（本版本未启用 AI 分析）');
 }
 const nowLocal=()=>new Date(stamp()+8*3600000).getUTCHours();
 function describe(date){
  const rec=s.entries.filter(x=>day(x.at)===date&&x.type!=='日记');
  const problems=s.events.filter(e=>day(e.at)===date&&/失败|中断|异常/.test(e.title)).length;
  return '当天新增 '+rec.length+' 条记录。'+rec.slice(-6).reverse().map(x=>'【'+x.type+'】'+(x.title||x.text).slice(0,80)).join(' ')+' 待检查事件 '+problems+' 条。'
 }
 function clock(){
  const d=day(),hour=nowLocal();
  if(lastPhone&&!notified&&stamp()-lastPhone>900000){event('手机陪伴采样中断超过 15 分钟，可能因锁屏或暂停');notified=true}
  if(!s.lastDay)s.lastDay=d;
  if(s.lastDay!==d){const prev=s.lastDay;s.lastDay=d;if(!s.entries.some(x=>x.type==='日记'&&x.title===prev))entry('日记',describe(prev),prev)}
  if(hour>=21&&s.diary!==d){s.diary=d;entry('日记',describe(d),d)}
  if(clip&&stamp()>clip.expires)clip=null;
  for(const f of s.files.filter(f=>f.expires<stamp()))remove(f.id);
  save()
 }
 function remove(id){
  const f=s.files.find(f=>f.id===id)||s.entries.find(x=>x.id===id&&x.photo);
  if(f&&/^[a-f0-9]{48}$/.test(id))fs.rmSync(path.join(root,id),{force:true});
  s.entries=s.entries.filter(x=>x.id!==id);s.files=s.files.filter(x=>x.id!==id);save()
 }
 async function scan(){
  if(test||scanning||stamp()-stampStats<20000)return;
  scanning=true;stampStats=stamp();
  if(process.platform==='win32'){
   const exe=[path.join(process.env.SystemRoot,'System32','nvidia-smi.exe'),path.join(process.env.ProgramFiles,'NVIDIA Corporation','NVSMI','nvidia-smi.exe')].find(f=>fs.existsSync(f));
   monitor.gpu=exe?await new Promise(resolve=>cp.execFile(exe,['--query-gpu=memory.used,memory.total,utilization.gpu','--format=csv,noheader,nounits'],{timeout:4000,windowsHide:true},(_,out)=>{const a=(out||'').split('\n')[0].split(',').map(Number);resolve(a.length===3&&a.every(Number.isFinite)?a[0]+' / '+a[1]+' MiB · GPU '+a[2]+'%':'不可用')})):'未找到 nvidia-smi'
  }
  scanning=false
 }
 const petFile=path.join(root,'pet.json');
 function state(local){
  void scan();
  const mood=nowLocal()>=23||nowLocal()<7?'困倦':s.room===1?'专注':s.room===3?'活跃':s.room===4?'轻松':'悠闲';
  return {local,projects:s.projects||[],remote:local&&remote(),paired:!!s.phone,room:s.room,rooms,mood,now:day(),entries:s.entries,events:s.events,files:s.files,clip,today:describe(day()),monitor:{...monitor,ram:((os.totalmem()-os.freemem())/1073741824).toFixed(1)+' / '+(os.totalmem()/1073741824).toFixed(1)+' GB',phone:lastPhone||null,companion:companion.status(),interest:s.interest||''}}
 }
 function pet(){
  try{const {mood,room}=state(true);fs.writeFileSync(petFile,JSON.stringify({mood,text:rooms[room]+' · 陪伴空间运行中',at:stamp()}))}catch{}
 }
 async function discover(){
  if(test||!remote())throw Error('联网模式下才可查询项目');
  if(stamp()-projectTime<60000)throw Error('请稍等一分钟再发现新项目');
  projectTime=stamp();
  const interests=s.entries.filter(x=>x.type==='兴趣').map(x=>x.text).slice(0,6).join(' ')+' '+(s.interest||'');
  const topic=/机器|机械|robot/i.test(interests)?'robotics':/游戏|game/i.test(interests)?'game-development':/视频|图像|视觉/.test(interests)?'computer-vision':'open-source-tools';
  try{
   const u=new URL('https://api.github.com/search/repositories');
   u.search=new URLSearchParams({q:'topic:'+topic+' archived:false pushed:>'+day(stamp()-86400000*90),sort:'stars',per_page:'6'});
   const resp=await fetch(u,{headers:{'User-Agent':'DFY-Space-3'},redirect:'error',signal:AbortSignal.timeout(12500)});
   if(!resp.ok)throw Error();
   const projects=(await resp.json()).items.filter(i=>/^[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(i.full_name)).map(i=>({name:i.full_name,desc:String(i.description||'').slice(0,180),stars:i.stargazers_count}));
   s.projects=projects;event('兴趣发现 · '+topic+' · '+projects.length+' 个项目')
  }catch{throw Error('项目查询失败，请检查网络或稍后再试')}
 }
 async function act(a,local){
  const text=String(a.text||'').trim().slice(0,3000),x=s.entries.find(x=>x.id===a.id);
  switch(a.op){
   case 'discover':if(!local)throw Error();await discover();break;
   case 'room':if(!Number.isInteger(a.n)||!rooms[a.n])throw Error();s.room=a.n;event('来到'+rooms[a.n]);break;
    case 'pair':if(!local||!remote())throw Error();s.phone=a.on?token():'';event(a.on?'已生成手机空间入口':'手机空间入口已关闭');break;
      case 'write':if(!text||!['日记','回忆','兴趣','纪念日','技能'].includes(a.type))throw Error();
   if(a.type==='纪念日'&&(!/^\d{4}-\d\d-\d\d$/.test(a.date)||day(Date.parse(a.date+'T00:00:00Z'))!==a.date))throw Error();
   entry(a.type,text,day(),{date:a.type==='纪念日'?a.date:'',done:false});break;
   case 'skill':if(x?.type!=='技能')throw Error();x.done=!x.done;break;
   case 'remove':remove(a.id);break;
    case 'clip':clip=text?{text,expires:stamp()+600000}:null;break;
   case 'put':{
    const photo=a.photo===true,buf=Buffer.from(String(a.base64||''),'base64');
    if(!buf.length||buf.length>(photo?2000000:12582912)||(photo&&buf.readUInt16BE(0)!==65496))throw Error();
    if(photo?s.entries.filter(x=>x.photo).length>=60:s.files.length>=12)throw Error('空间已满，请先删除旧文件');
    const id=token(),at=stamp();fs.writeFileSync(path.join(root,id),buf,{mode:0o600});
    if(photo)entry('照片',text.slice(0,160)||day(),day(),{id,photo:true});
    else s.files.unshift({id,at,name:String(a.name||'文件').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').slice(0,120),size:buf.length,expires:at+86400000});break;
   }
   default:throw Error('不支持的操作')
  }
  save();pet()
 }
 const auth=(route,admin,local)=>{const base='/'+(local?admin:s.phone)+'/space/';return (local||s.phone&&remote())&&route.startsWith(base)?route.slice(base.length):null};
 async function serve(op,local,req,res,out){
  try{
   if(req.method==='GET'&&Object.hasOwn(assets,op))return out(200,fs.readFileSync(path.join(__dirname,'world',assets[op])),op===''?'text/html;charset=utf-8':op==='style.css'?'text/css':'text/javascript');
   if(op==='state')return out(200,state(local));
   if(op==='pair.svg'&&local&&remote()&&s.phone)return out(200,qr(origin+'/'+s.phone+'/space/'),'image/svg+xml');
   if(/^blob\/[a-f0-9]{48}$/.test(op)){
    const id=op.slice(5),f=s.files.find(f=>f.id===id&&f.expires>stamp()),p=s.entries.find(x=>x.id===id&&x.photo);
    if(!p&&!f)return out(404,{});
    if(f)res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(f.name).replace(/'/g,'%27'));
    return out(200,fs.readFileSync(path.join(root,id)),p?'image/jpeg':'application/octet-stream')
   }
   if(op!=='action'||req.method!=='POST'||req.headers['x-dfy']!=='world')return out(404,{});
   const parts=[];let n=0;for await(const b of req){n+=b.length;if(n>17000000)return out(413,{error:'文件太大'});parts.push(b)}
   if(!local&&(!s.phone||!req.url.startsWith('/'+s.phone+'/space/')))return out(403,{});
   await act(JSON.parse(Buffer.concat(parts).toString()),local);return out(200,{ok:true})
  }catch(e){return out(400,{error:/^(项目查询失败|请稍等一分钟|联网模式|未完成)/.test(e.message)||e.message?.startsWith('空间已满')?e.message:'操作未完成，请核对内容和权限'})}
 }
 event('空间已启动');pet();if(!test){clock();setInterval(clock,60000).unref();setInterval(pet,15000).unref()}
 return {auth,serve,act,state,clock,observe}
}
module.exports={setup}
