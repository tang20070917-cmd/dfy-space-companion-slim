'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dfy-slim-'));
(async()=>{
 const legacy={entries:[],messages:[{who:'鱼',text:'历史内容',at:Date.now()}],events:[],files:[],model:'qwen3:4b',auto:true,greet:true,usage:{today:{input:1,output:2}}};
 fs.mkdirSync(path.join(dir,'World3'),{recursive:true});
 fs.writeFileSync(path.join(dir,'World3','book.json'),JSON.stringify(legacy));
 const w=require('./world').setup({dir,test:true,remote:()=>true,qr:()=>'',origin:'https://example.ts.net',companion:{status:()=> '手机已连接'}});
 const a=obj=>w.act(obj,true),s=()=>w.state(true);
 assert(!('model' in s())&&!('messages' in s())&&!('tokens' in s()));
 const disk=JSON.parse(fs.readFileSync(path.join(dir,'World3','book.json')));
 assert(!('model' in disk)&&!('auto' in disk)&&!('greet' in disk)&&!('usage' in disk));
 assert.equal(disk.messages[0].text,'历史内容'); // legacy history is retained, not exposed or deleted
 await a({op:'write',type:'日记',text:'今天完成了精简版'});
 await a({op:'write',type:'纪念日',text:'第一次见面',date:s().now});
 await a({op:'write',type:'兴趣',text:'机器人'});
 await a({op:'write',type:'技能',text:'搭建机器人'});
 await a({op:'skill',id:s().entries[0].id});
 assert(s().entries.some(x=>x.type==='技能'&&x.done));
 await a({op:'clip',text:'内部文字'});assert.equal(s().clip.text,'内部文字');
 await a({op:'put',base64:'SGVsbG8=',name:'../../hi'});assert(!s().files[0].name.includes('/'));
 await a({op:'remove',id:s().files[0].id});assert.equal(s().files.length,0);
 await a({op:'pair',on:true});const secret=JSON.parse(fs.readFileSync(path.join(dir,'World3/book.json'))).phone;
 assert.equal(w.auth('/'+secret+'/space/state','x',false),'state');
 await a({op:'pair',on:false});assert.equal(w.auth('/'+secret+'/space/state','x',false),null);
 await assert.rejects(w.act({op:'task',type:'聊天',text:'不应支持'},true));
 assert.equal(w.state(true).monitor.models,undefined);
 console.log('PASS: slim diary, memories, skills, files, pairing; no chat/model API; legacy data retained')
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>fs.rmSync(dir,{force:true,recursive:true}))
