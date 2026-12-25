'use strict';
const minute=60000;
function dist(a,b){
 const r=Math.PI/180;
 return 12742000*Math.asin(Math.min(1,Math.hypot(Math.sin((a.lat-b.lat)*r/2),Math.sqrt(Math.cos(a.lat*r)*Math.cos(b.lat*r))*Math.sin((a.lon-b.lon)*r/2))));
}
function valid(p,t){
 return p && p._type==='location' && [p.lat,p.lon,p.tst,p.acc].every(Number.isFinite)&&Math.abs(p.lat)<=90&&Math.abs(p.lon)<=180&&p.tst*1000<=t+30000&&p.tst*1000>t-24*60*minute&&p.acc>=0&&p.acc<=100;
}
function fresh(s,t){return !!s.last&&t-s.last.time<10*minute&&!s.paused}
function stop(s){s.trip=null}
function point(s,p,t,emit){
 if(!valid(p,t)||s.paused||p.tst*1000<=s.cut)return;
 const a={lat:p.lat,lon:p.lon,time:Math.floor(p.tst*1000),acc:Math.ceil(p.acc)};
 if(s.track.some(x=>x.time===a.time))return;
 s.track.push(a);s.track.sort((x,y)=>x.time-y.time);s.track=s.track.slice(-3000);
 if(t-a.time>5*minute||a.time<=(s.last?.time||0))return;
 s.last=a;
 if(s.home){
 const d=dist(a,s.home),z=d+a.acc<=200?'家中':d-a.acc>=350?'在外':'边界附近';
 if(z==='边界附近')s.candidate=null;
 else if(s.candidate?.z!==z||a.time-s.candidate.prev>10*minute)s.candidate={z,since:a.time,prev:a.time};
 else{
 s.candidate.prev=a.time;
 if(a.time-s.candidate.since>=minute){
 const changed=s.zone!==z&&s.zone;
 s.zone=z;
 if(s.trip&&z==='家中'&&s.candidate.since>=s.trip.start){stop(s);emit('已到家，结束本次守护')}
 else if(changed)emit(z==='家中'?'到家':'离家');
 }}
 s.nowZone=z===s.zone?z:'待确认';
 }
 if(!s.anchor||a.time-s.anchor.time>15*minute)s.anchor=a;
 else if(dist(s.anchor,a)>400+s.anchor.acc+a.acc){
 if(a.time-(s.moved||0)>30*minute){s.moved=a.time;emit('移动超过约400米')}
 s.anchor=a;
 }
}
function missing(s,t){return !!s.trip&&!s.paused&&t-Math.max(s.last?.time||0,s.trip.start)>=10*minute}
function tick(s,t,send){
 s.track=s.track.filter(p=>t-p.time<86400000);
 if(s.last&&t-s.last.time>=86400000)s.last=s.anchor=s.candidate=s.nowZone=s.zone=null;
 if(s.anchor&&t-s.anchor.time>15*minute)s.anchor=null;
 const g=s.trip;if(!g||s.paused)return;
 const stale=missing(s,t);
 const late=t>=g.due+15*minute;
 if(!late&&!stale){g.next=0;return}
 if(t<g.next||g.n>=3)return;
 const channel=g.channels[g.n%g.channels.length]||"本机";g.n++;g.next=t+10*minute;
 send(channel,'主人，'+(stale?'手机定位已中断至少10分钟。':'')+(late?'过了约定时间，还没确认你到家。':'')+'方便时点一下报平安，让我知道你安全。');
}
module.exports={missing,point,tick,fresh,stop,minute};
// Infer recurring stays using only short gaps between consecutive live fixes.
function day(t){return new Date(t+8*3600000).toISOString().slice(0,10)}
function hour(t){return new Date(t+8*3600000).getUTCHours()}
function prune(s,t){
 s.stays=(s.stays||[]).filter(c=>{for(let key in c.days)if(key<day(t-14*86400000))delete c.days[key];return Object.keys(c.days).length>0});
}
function learn(s,prev,t){
 const a=s.last;if(!a||a===prev||!prev||a.time-prev.time>10*minute||dist(a,prev)>130||a.acc>65||prev.acc>65)return;
 prune(s,t);
 let c=s.stays.find(c=>dist(c,a)<180);
 if(!c){c={lat:a.lat,lon:a.lon,days:{}};s.stays.push(c)}
 const key=day(a.time-12*3600000);
 const v=c.days[key]??={total:0,night:0};
 const delta=(a.time-prev.time)/minute;v.total+=delta;
 if(hour(a.time)>=22||hour(a.time)<7)v.night+=delta;
 s.stays=s.stays.slice(-400);
}
function candidate(s){
 return (s.stays||[]).map(c=>{let d=Object.values(c.days);
 const nights=d.filter(x=>x.night>=180).length,days=d.filter(x=>x.total>=240).length;
 return {lat:c.lat,lon:c.lon,nights,days,score:2*nights+days}}).filter(c=>c.nights>=3||c.days>=5).sort((a,b)=>b.score-a.score)[0];
}
Object.assign(module.exports,{learn,candidate,prune});
