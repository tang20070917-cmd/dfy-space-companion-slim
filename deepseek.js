'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),net=require('node:net');
const base=process.env.LOCALAPPDATA;
if(!base)throw Error('请在 Windows 个人账户下运行');
const root=path.join(base,'DFYGuard2','PrivateHarness'),home=path.join(root,'home'),work=path.join(root,'workspace'),overlay=path.join(root,'dfy-tools.yml'),bridge=path.join(__dirname,'bridge.js');
const env={...process.env,DSH_HOME:home};
function detect(){
 const dirs=[path.join(base,'Programs','DeepSeek Harness','resources'),path.join(process.env.ProgramFiles||base,'DeepSeek Harness','resources')];
 const walk=(d,k)=>{if(k<0||!fs.existsSync(d))return;
 for(const n of ['dsh.cmd','dsh.exe'])if(fs.existsSync(path.join(d,n)))return path.join(d,n);
 if(k===0)return;let entries;try{entries=fs.readdirSync(d,{withFileTypes:true})}catch{return}
 for(const e of entries)if(e.isDirectory()&&!['node_modules','locales'].includes(e.name)){let f=walk(path.join(d,e.name),k-1);if(f)return f}};
 for(const d of [path.join(root,'cli','node_modules','.bin'),path.join(process.env.APPDATA||base,'npm'),...dirs,...(process.env.PATH||'').split(path.delimiter)]){
 if(!path.isAbsolute(d))continue;
 const f=walk(d,dirs.includes(d)?4:0);if(f)return f;
 }
 throw Error('没找到 dsh.cmd。可双击 DSH-CLI.cmd 安装独立 CLI，再重试。');
}
function run(cli,args,check){
 const win=process.platform==='win32';
 const opt={cwd:work,env:{...env,DFY_CLI:cli,DFY_PATCH:overlay},stdio:check?['ignore','pipe','pipe']:'inherit',encoding:'utf8',maxBuffer:32*1024*1024,...(check?{timeout:60000}:{})};
 const r=win?cp.spawnSync(process.env.ComSpec||'cmd.exe',['/d','/v:off','/s','/c','""%DFY_CLI%" '+args.map(a=>a===overlay?'"%DFY_PATCH%"':a).join(' ')+'"'],{...opt,windowsVerbatimArguments:true}):cp.spawnSync(cli,args,opt);
 if(r.status!==0)throw Error(check?'Harness 无法读取配置，请检查 CLI 的版本或用 DSH-CLI.cmd 安装配套 CLI。':'Harness 启动失败，请检查上方提示和端口 18771。');
 return r.stdout;
}
function checkTool(mode,name){
 const output=cp.execFileSync(process.execPath,[bridge,mode],{input:'{"jsonrpc":"2.0","id":1,"method":"tools/list"}\n',encoding:'utf8',timeout:9000});
 if(JSON.parse(output).result.tools[0].name!==name)throw Error('接口检查失败');
}
async function main(){
 const action=process.argv[2]||'start';
 if(action==='remove'){
 if(fs.existsSync(overlay)){
 if(!fs.readFileSync(overlay,'utf8').startsWith('# DFY Private v1\n'))throw Error('检测到其他配置，未删除');
 fs.unlinkSync(overlay)}
 console.log('已卸载专属连接配置。保留私人会话和原有数据。');return}
 if(!['start','check'].includes(action))throw Error('未知操作');
 checkTool('mcp','owner_route_status');checkTool('relations-mcp','confirmed_relationship');
 console.log('两个本地 MCP 接口已通过检查。');
 const cli=detect();fs.mkdirSync(work,{recursive:true});fs.mkdirSync(home,{recursive:true});
 const q=s=>"'"+s.replaceAll("'","''")+"'";
 const entry=(name,mode)=>`- id: mcp-dfy-${name}
  name: '@deepseek-ai/dsh-mcp-client'
  config:
    serverName: ${name}
    transport: stdio
    command: ${q(process.execPath)}
    args: [${q(bridge)}, ${q(mode)}]
    cwd: ${q(work)}
    env:
      LOCALAPPDATA: ${q(base)}
`;
 const data='# DFY Private v1\n'+entry('ownerroute','mcp')+entry('ownerrelations','relations-mcp');
 const args=['--profile','web','--patch',overlay];
 const old=fs.existsSync(overlay)?fs.readFileSync(overlay,'utf8'):null;
 if(old!==null&&!old.startsWith('# DFY Private v1\n'))throw Error('已有其他配置，未覆盖');
 if(action==='check'&&old!==data)throw Error('请先运行 DEEPSEEK.cmd 进行安装或更新');
 if(old!==data)fs.writeFileSync(overlay,data,{mode:0o600});
 try{
 const dump=run(cli,[...args,'--dump-config'],true);
 if(!['ownerroute','ownerrelations','dsh-mcp-client'].every(k=>dump.includes(k)))throw Error('当前 Harness 未加载两个接口，请尝试配套 CLI。');
 }catch(e){if(old===null)fs.unlinkSync(overlay);else if(old!==data)fs.writeFileSync(overlay,old);throw e}
 console.log('独立配置验证成功。不会更改 desktop 或原 web 配置。');
 const result=cp.execFileSync(process.execPath,[bridge,'check'],{timeout:7000,encoding:'utf8'}).trim();
 const down=result.includes('接收端未启动');
 console.log(down?'请同时运行本包 START.cmd 启动手机接收端。':result.includes('MCP 查询已关闭')?'请在回家守护 → 设置地图与本人通知，勾选允许独立私人会话读取状态和街道并保存。':'接收端正常，已允许查询。');
 if(action==='check')return;
 await new Promise((resolve,reject)=>{const s=net.createServer();s.once('error',()=>reject(Error('18771 端口被占用，请关闭之前的私人会话窗口')));s.listen(18771,'127.0.0.1',()=>s.close(resolve))});
 console.log('只供本人使用。按终端提示打开本机网页，首次可能需要单独配置模型。关闭窗口即退出。');
 run(cli,[...args,'--port','18771'],false)
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
