'use strict';
const dgram=require('node:dgram'),http=require('node:http'),crypto=require('node:crypto');
function packet(mac){
 const hex=mac.replace(/[:-]/g,'');
 if(!/^[a-fA-F0-9]{12}$/.test(hex))throw Error('需要有线网卡 MAC 地址');
 return Buffer.from('ff'.repeat(6)+hex.repeat(16),'hex')
}
function launch(mac){
 const buf=packet(mac),key=crypto.randomBytes(24).toString('hex');
 let last=0;
 const server=http.createServer((req,res)=>{
  res.setHeader('Content-Type','text/html;charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('Content-Security-Policy',"default-src 'none'; form-action 'self'; frame-ancestors 'none'");
  if(req.url!=='/'+key){res.writeHead(404);res.end();return}
  if(req.method==='GET'){res.end('<meta name=viewport content="width=device-width,initial-scale=1"><h2>大肥鱼 · 家庭网络唤醒</h2><form method=post><button>向已配置的电脑发送唤醒包</button></form>');return}
  if(req.method!=='POST'||Date.now()-last<30000){res.end('请间隔 30 秒再试');return}
  last=Date.now();
  const udp=dgram.createSocket('udp4');
  udp.once('error',()=>{res.end('网络错误');udp.close()});
  udp.bind(0,()=>{try{udp.setBroadcast(true);udp.send(buf,9,'255.255.255.255',err=>{res.end(err?'发送失败':'已发送，请在 Moonlight 确认电脑是否上线');udp.close()})}catch{udp.close();res.end('广播不可用')}})
 });
 server.listen(18769,'127.0.0.1',()=>console.log('仅在与目标电脑同一局域网的另一台常开设备上运行。\n在第二个终端运行 tailscale serve --https=8446 http://127.0.0.1:18769\n在它显示的私人 HTTPS 地址后追加以下路径，勿转发。重启本服务会换码。\n/'+key))
}
if(require.main===module)launch(process.argv[2]||'');
module.exports=packet;
