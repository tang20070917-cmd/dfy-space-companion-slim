'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process');
const dir=path.join(process.env.LOCALAPPDATA||require('os').homedir(),'DFYGuard2');
fs.mkdirSync(dir,{recursive:true});
const log=path.join(dir,'launch.log');
function info(msg){console.log(msg);try{fs.appendFileSync(log,new Date().toISOString()+' '+msg+'\n')}catch{}}
function canConnect(){
 try{
 const f=JSON.parse(fs.readFileSync(path.join(dir,'session.json'),'utf8'));
 if(!Number.isInteger(f.port)||f.port<1024||f.port>65535||!/^[a-f0-9]{48}$/.test(f.read))return false;
 return fetch('http://127.0.0.1:'+f.port+'/read',{redirect:'error',signal:AbortSignal.timeout(2000),headers:{authorization:'Bearer '+f.read}}).then(x=>x.ok).catch(()=>false)
 }catch{return false}
}
(async()=>{
 info('大肥鱼 3.3 · Node '+process.version);
 if(await canConnect()){info('已有接收窗口，请先关闭旧窗口再启动。');return}
 const ts=cp.spawnSync('tailscale.exe',['status','--json'],{encoding:'utf8',windowsHide:true,timeout:7000});
 let online=false;
 try{const t=JSON.parse(ts.stdout);online=t.BackendState==='Running'&&/^[-a-z0-9.]+\.ts\.net\.?$/i.test(t.Self?.DNSName||'')}catch{}
 if(!online)info('暂用本机模式。配对手机请从开始菜单打开“大肥鱼 → 安装联网组件”，登录 Tailscale 后，关闭本窗口再启动。');
 else info('Tailscale 已就绪，正在启动接收器。');
 const app=cp.spawnSync(process.execPath,[path.join(__dirname,'bridge.js'),...(online?[]:['offline'])],{stdio:'inherit'});
 if(app.status!==0){info('启动异常，退出码 '+app.status+'。请查看上方错误。截图请遮住地址和二维码。');process.exitCode=1}
})().catch(e=>{info('无法启动 '+(e.code||'unknown'));process.exitCode=1})
