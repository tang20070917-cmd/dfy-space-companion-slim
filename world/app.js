const $=id=>document.getElementById(id),
 put=(id,s)=>{const e=$(id);if(e)e.textContent=s},
 html=(id,s)=>{const e=$(id);if(e)e.innerHTML=s},
 esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),
 when=n=>new Date(n).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
let state,tab='回忆',lastPanel='',render,light=0,climate=0,hide=0,updated=0;
const tabs=['回忆','相册','日记','兴趣','娱乐','互传','设备','设置'];
function toast(t){put('toast',t);$('toast').hidden=false;clearTimeout(hide);hide=setTimeout(()=>$('toast').hidden=true,4500)}
function err(){put('online','连接中断');$('online').className='bad'}
async function refresh(){
 const id=++updated;
 try{
  const r=await fetch('state',{signal:AbortSignal.timeout(6000)});
  if(!r.ok){if(r.status===404||r.status===403){document.body.replaceChildren(document.createTextNode('入口失效，请在电脑重新配对。'));return}throw Error()}
  const fresh=await r.json();if(id!==updated)return;
  state=fresh;put('online','● 已连接');$('online').className='';paint()
 }catch{if(id===updated)err()}
}
async function act(op,extra={}){
 try{
  const r=await fetch('action',{method:'POST',headers:{'X-DFY':'world'},body:JSON.stringify({op,...extra})});
  if(!r.ok){const v=await r.json();toast(v.error||'请重连空间');return false}
  await refresh();return true
 }catch{err();toast('请求失败，请检查网络');return false}
}
const roomIcons=['🐠','📚','💻','🎮','🌱','🌙'];
function choose(t,scroll=true){tab=t;lastPanel='';panel(true);if(scroll)$('nav').scrollIntoView({behavior:'smooth'})}
window.interact=a=>{
 const map={learn:'兴趣',play:'娱乐',diary:'日记',mem:'回忆',transfer:'互传',album:'相册',chat:'日记',hi:'回忆'};
 if(a==='sun'){$('day').click();return}
 choose(map[a]||'回忆')
};
function draw(){
 const h=new Date().getHours(),auto=[0,1,0,2,0,0][Math.floor(h/4)];
 put('day',['自动昼夜','白天','夜晚'][light]);put('weather',['模拟天气','晴朗','下雨','飘雪'][climate]);
 if(render)try{render.show(state.room,light,climate?climate-1:auto)}catch{$('fallback').hidden=false;render=null}
}
function paint(){
 const s=state;put('room',s.rooms[s.room]);draw();
 if(!elRooms())html('rooms',s.rooms.map((n,i)=>'<button data-room="'+i+'"><i>'+roomIcons[i]+'</i>'+n+'</button>').join(''));
 document.querySelectorAll('[data-room]').forEach(b=>b.className=+b.dataset.room===s.room?'active':'');
 put('mood',s.mood);
 $('pair').hidden=!s.remote;
 html('links',s.local?'<a href="../">回家守护与安卓配对</a><a href="../relations">关系手册</a>':'专属手机入口');
 html('log',s.events.slice(0,3).map(e=>'<div><small>'+when(e.at)+'</small> '+esc(e.title)+'</div>').join(''));
 panel()
}
function elRooms(){return $('rooms').firstChild}
const input=(name,type='text',p='')=>'<input name="'+name+'" type="'+type+'" placeholder="'+p+'" required maxlength=1500>';
const btn=(name,attr='',primary='')=>'<button '+attr+' class="'+primary+'">'+name+'</button>';
const record=(type,p,extra='')=>'<form data-record="'+type+'" class=row>'+input('text','text',p)+extra+btn('保存'+type,'','primary')+'</form>';
const card=(title,content)=>'<article class=card><h3>'+title+'</h3>'+content+'</article>';
function items(kinds){
 const a=state.entries.filter(x=>kinds.includes(x.type));
 return '<div class=cards>'+(a.map(x=>card(esc(x.type)+' · '+esc(x.date||x.title),'<small>'+when(x.at)+'</small>'+(x.photo?'<img loading=lazy alt="我的回忆照片" src="blob/'+x.id+'">':'')+'<p>'+esc(x.text)+'</p><div class=row>'+(x.type==='技能'?btn(x.done?'已掌握 ✓':'标为已掌握','data-skill="'+x.id+'"'):'')+btn('删除','data-del="'+x.id+'"','danger')+'</div>')).join('')||'<small>这里还没有记录。</small>')+'</div>'
}
function panel(force=false){
 const s=state;if(!s)return;
 if(!force&&$('panel').contains(document.activeElement)&&document.activeElement.matches('textarea,input,select'))return;
 const v=s.monitor,k=JSON.stringify([tab,s.entries,s.projects,s.interest,s.files,s.clip,s.monitor,s.events,s.today]);
 if(!force&&lastPanel===k)return;lastPanel=k;
 html('nav',tabs.map(t=>btn(t,'data-tab="'+t+'"',t===tab?'active':'')).join(''));
 let content='';
 if(tab==='回忆')content='<h2>一起记住的小事</h2><small>在这里保存值得纪念的事情，按北京时间匹配纪念日。</small>'+record('回忆','今天有什么值得记住？')+record('纪念日','纪念日名称',input('date','date'))+items(['回忆','纪念日']);
 if(tab==='相册')content='<h2>回忆相册</h2><small>自己选照片保存到电脑。限 60 张，导入时缩放并重编码。</small><form class=row id=photo><input type=file accept="image/jpeg,image/png,image/webp" name=f required><input type=text name=t placeholder="给这张照片写一句话" maxlength=160>'+btn('保存照片','','primary')+'</form>'+items(['照片']);
 if(tab==='日记')content='<h2>生活日记</h2><p>'+esc(s.today)+'</p><small>每天 21 点后在程序运行时自动汇总当天保存的记录，也可以手动写日记。</small>'+record('日记','也可以自己写一段…')+items(['日记']);
 if(tab==='兴趣')content='<h2>兴趣与技能记录</h2><small>记录近期感兴趣的主题和正在练习的技能。这里不调用任何 AI 模型。</small>'+record('兴趣','想了解什么？比如机器人关节')+record('技能','记录正在练习的技能')+items(['兴趣','技能']);
 if(tab==='娱乐')content='<h2>娱乐与项目发现</h2><p>可以切换空间场景，也可以根据兴趣查询公开开源项目。手机屏幕分享在本精简版中不进行 AI 画面分析。</p>'+card('兴趣发现','<p>根据已记录的兴趣查找近期活跃的公开 GitHub 项目。</p>'+btn('发现近期活跃项目','id=discover','primary'))+'<div class=cards>'+s.projects.map(p=>card('<a target=_blank rel=noreferrer href="https://github.com/'+esc(p.name)+'">'+esc(p.name)+'</a>','<p>'+esc(p.desc)+'</p><small>★ '+esc(p.stars)+'</small>')).join('')+'</div>';
 if(tab==='互传')content='<h2>文件与共享剪贴板</h2><small>只会发送你选中的文件或主动粘贴的文字。每个文件不超过 12 MiB，最多 12 份，运行时保留 24 小时。文字仅暂存在内存中 10 分钟。</small><form id=file class=row><input name=f type=file required>'+btn('放入共享区','','primary')+'</form><form id=clip><textarea name=t maxlength=3000 placeholder="粘贴一段非敏感文字…"></textarea>'+btn('同步到另一端')+'</form>'+(s.clip?'<p>'+esc(s.clip.text)+'</p>'+btn('复制文字','id=copy')+btn('清空','id=wipe'):'')+'<div class=cards>'+s.files.map(f=>card(esc(f.name),'<p>'+Math.ceil(f.size/1024)+' KiB · '+when(f.at)+'</p><a class=link download href="blob/'+f.id+'">下载</a> '+btn('删除','data-del="'+f.id+'"'))).join('')+'</div>';
 if(tab==='设备')content='<h2>设备状态</h2><div class=cards>'+card('电脑资源','<p>内存 '+v.ram+'<br>显存 '+esc(v.gpu)+'</p>')+card('手机陪伴','<p>'+esc(v.companion)+'<br>最近连接 '+(v.phone?when(v.phone):'暂无')+'</p>')+'</div><p>任务摘要</p>'+s.events.slice(0,30).map(x=>'<div><small>'+when(x.at)+'　'+esc(x.title)+'</small></div>').join('');
 if(tab==='设置')content='<h2>陪伴设置</h2><p>本精简版不包含聊天和 AI 模型功能。桌面宠物运行 PET.cmd。修复与回归测试运行 REPAIR.cmd。</p><small>日记、回忆、照片、手机配对和文件数据会保留。</small>';
 html('panel',content)
}
$('pair').onclick=()=>{$('modal').showModal();pairView()};
function pairView(){html('qrarea',state.paired?'<img alt="私人配对码" src="pair.svg?t='+Date.now()+'">':'');$('grant').hidden=state.paired;$('revoke').hidden=!state.paired}
$('grant').onclick=async()=>{await act('pair',{on:true});pairView()};
$('revoke').onclick=async()=>{await act('pair',{on:false});pairView()};
$('close').onclick=()=>$('modal').close();
$('day').onclick=()=>{light=(light+1)%3;draw()};
$('weather').onclick=()=>{climate=(climate+1)%4;draw()};
$('out').onclick=()=>render?.scale(-.12);$('in').onclick=()=>render?.scale(.12);$('center').onclick=()=>render?.reset();
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b||!state)return;const d=b.dataset;
 if(d.tab)choose(d.tab);
 if(d.room)await act('room',{n:+d.room});
 if(d.del&&confirm('从两端共享的档案中删除这一项？'))await act('remove',{id:d.del});
 if(d.skill)await act('skill',{id:d.skill});
 if(b.id==='discover'){b.disabled=true;await act('discover');b.disabled=false}
 if(b.id==='wipe')await act('clip',{text:''});
 if(b.id==='copy')try{await navigator.clipboard.writeText(state.clip.text);toast('已复制')}catch{toast('请手动选中文字复制')}
});
async function encode(f,photo){
 if(!f.size||f.size>(photo?24000000:12582912))throw Error('请选择大小合适的非空文件');
 if(photo){if(!['image/jpeg','image/png','image/webp'].includes(f.type))throw Error('只支持 JPEG、PNG 和 WebP');const im=await createImageBitmap(f),c=document.createElement('canvas'),k=Math.min(1,1400/Math.max(im.width,im.height));c.width=im.width*k;c.height=im.height*k;c.getContext('2d').drawImage(im,0,0,c.width,c.height);im.close();return c.toDataURL('image/jpeg',.78).split(',')[1]}
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(',')[1]);r.onerror=reject;r.readAsDataURL(f)})
}
document.addEventListener('submit',async e=>{
 e.preventDefault();const f=e.target,id=f.id,d=Object.fromEntries(new FormData(f));let ok=false;
 e.submitter?.blur();const button=f.querySelector('button');if(!button||button.disabled)return;button.disabled=true;
 try{
  if(id==='clip')ok=await act('clip',{text:d.t});
  if(f.dataset.record)ok=await act('write',{type:f.dataset.record,...d});
  if(id==='file'||id==='photo')ok=await act('put',{photo:id==='photo',name:d.f.name,text:d.t,base64:await encode(d.f,id==='photo')});
  if(ok){f.reset();panel(true);toast('已完成')}
 }catch(e){toast(e.message||'文件无法读取')}finally{button.disabled=false}
});
await refresh();
import('./room.js').then(m=>{render=m;if(state)draw()}).catch(()=>$('fallback').hidden=false);
let down=false;
setInterval(async()=>{if(!document.hidden){await refresh();if($('online').className==='bad'){if(!down)toast('电脑服务无法连接，请检查电源和网络');down=true}else down=false}},4500);
