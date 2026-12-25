'use strict';
// Slim edition intentionally contains no local or cloud model integration.
// Phone pairing and connection health remain available; AI screen analysis is disabled.
function setup(){
 let state='等待手机连接',last=0;
 async function call(data){
  if(data.kind==='ping'){state='手机已连接；AI 分析未启用';return {status:state}}
  if(!['screen','album','usage'].includes(data.kind))throw Error('不支持的手机事件');
  last=Date.now();
  if(data.kind==='usage')state='手机应用概况已接收';
  else state='已连接；本精简版不包含 AI 画面分析';
  return {status:state};
 }
 return {call,status:()=>state,lastSeen:()=>last};
}
module.exports={setup};
