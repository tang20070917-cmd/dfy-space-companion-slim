import * as T from './three.js';
import {RoundedBoxGeometry} from './rounded.js';
const canvas=document.querySelector('#scene');
let renderer,frame,roomId=-1,scene,camera,props=[],bob,tail,arms,pet,weather,mode=0,theta=.54,tilt=.47,zoom=1,lighting=-1,weatherId=-1;
const shapes=new Map(),mats=new Map(),v=(x,y,z)=>new T.Vector3(x,y,z);
const geom=(key,create)=>{if(!shapes.has(key))shapes.set(key,create());return shapes.get(key)};
const material=(c,glow=0)=>{const key=c+':'+glow;if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color:c,roughness:.73,emissive:c,emissiveIntensity:glow}));return mats.get(key)};
function group(p,x=0,y=0,z=0){const m=new T.Group();m.position.set(x,y,z);p.add(m);return m}
function mesh(p,g,c,x,y,z,glow=0){const m=new T.Mesh(g,material(c,glow));m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m}
function box(p,c,x,y,z,w,h,d,r=.04,glow=0){
 const m=mesh(p,geom([w,h,d,r].join(),()=>r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d)),c,x,y,z,glow);return m
}
function ball(p,c,x,y,z,w,h=w,d=w,glow=0){const m=mesh(p,geom('sphere',()=>new T.SphereGeometry(1,24,16)),c,x,y,z,glow);m.scale.set(w,h,d);return m}
function cyl(p,c,x,y,z,r,h,r2=r,glow=0){return mesh(p,geom('c'+[r,h,r2],()=>new T.CylinderGeometry(r,r2,h,32)),c,x,y,z,glow)}
function action(obj,a){obj.userData.act=a;props.push(obj);return obj}
const white=0xfff5d9,teal=0x1a6179,pink=0xf88390,gold=0xffb952,wood=0xbb754f,mint=0x57cea0,ink=0x192e57,blue=0x459bee;
function pot(parent,x,y,z,s=1){
 const p=action(group(parent,x,y,z),'mem');p.scale.setScalar(s);
 cyl(p,0xffbb88,0,.27,0,.36,.56,.26);cyl(p,0xffddbb,0,.54,0,.39,.11);cyl(p,wood,0,.6,0,.31,.02);
 for(let i=0;i<9;i++){const g=group(p);g.rotation.y=i*2.4;let m=ball(g,[0x2a966f,0x67bf73,0x4fd29b][i%3],.18,.89+i*.045,0,.16,.4,.11);m.rotation.z=-1.05+i*.12}
}
function shelf(p,x,z,n=4){
 const a=action(group(p,x,0,z),'learn');
 box(a,wood,0,1.55,-.36,2.6,3.1,.12);
 for(let i of [-1,1])box(a,0xe5a86e,i*1.28,1.55,0,.13,3.12,.75);
 for(let j=0;j<=n;j++){
  const y=j*.75+.1;
  box(a,0xffce88,0,y,0,2.65,.12,.84);
  if(j<n)for(let i=0;i<10;i++){
   let h=.36+.06*((i*7+j)%5),col=[0x6bbad0,0xf98875,0xfee69f,0x7678bb,0x61b99b][(i+j*3)%5];
   box(a,col,-1.06+i*.226,y+.06+h/2,.04,.19,h,.46,.016);
   if(i%3===1)box(a,white,-1.06+i*.226,y+.16,.278,.155,.032,.01,0)
  }
 }
 pot(a,-.65,3.16,0,.53)
}
function coral(p,x,z,s,c){
 const a=action(group(p,x,0,z),'album');a.scale.setScalar(s);
 for(let i=0;i<6;i++){const b=group(a,0,.08,0);b.rotation.y=i*2.1;const h=.32+.09*i;
 ball(b,c,.2,h,0,.112,h,.128).rotation.z=-.66+i*.08;
 ball(b,c,.4,h*.92,0,.09,h*.54,.08).rotation.z=-1.09}
}
function lamp(p,x,z){
 const a=action(group(p,x,0,z),'sun');cyl(a,teal,0,.06,0,.34,.12);cyl(a,0xbc7553,0,1.09,0,.047,2.1);
 cyl(a,0xffbf60,0,2.22,0,.33,.6,.54,.55);ball(a,white,0,1.94,0,.23,.14,.23,1);const l=new T.PointLight(0xffbf69,3.5,3.3);l.position.y=1.91;a.add(l)
}
function desk(p,x,z,game=false){
 const a=action(group(p,x,0,z),game?'play':'diary');
 for(let i of [-1,1])for(let j of [-1,1])box(a,teal,i*1.48,.51,j*.51,.14,1.02,.14);
 box(a,0xf0ba82,0,1.07,0,3.56,.2,1.52,.09);
 box(a,ink,0,1.34,-.38,.31,.42,.18);box(a,ink,0,2.09,-.38,2.18,1.3,.15,.09);
 box(a,game?0x935cfa:0x3aaebe,0,2.09,-.292,2,.99,.03,.04,.36);
 for(let i=0;i<4;i++)box(a,[white,gold,mint,white][i],-.71+i*.13,2.36-i*.17,-.265,.4+i*.23,.052,.02,.01,.6);
 box(a,ink,0,1.21,.31,1.34,.09,.4);
 for(let i=0;i<10;i++)box(a,i%3?white:pink,-.57+i*.125,1.27,.29,.086,.055,.25,.014);
 cyl(a,pink,1.28,1.36,.2,.16,.38);cyl(a,wood,1.28,1.56,.2,.13,.01);pot(a,-1.38,1.18,-.14,.51);
 const stool=group(a,-.07,0,1.38);cyl(stool,ink,0,.35,0,.1,.7);cyl(stool,teal,0,.06,0,.42,.11);box(stool,game?0xaa76fc:0x5babc0,0,.75,0,1.02,.23,.9,.11);box(stool,game?0x7556ba:teal,0,1.22,.4,1,.95,.22,.1)
}
function bed(p,x,z){
 const a=action(group(p,x,0,z),'diary');
 box(a,wood,0,.32,0,2.8,.56,4,.14);box(a,wood,0,.96,-1.91,2.92,1.82,.26,.1);
 box(a,white,0,.75,0,2.74,.4,3.94,.18);
 box(a,0x9883d9,0,1.03,.68,2.84,.34,2.74,.15);
 for(let i of [-1,1])box(a,0xffc8ba,i*.64,1.09,-1.23,1.16,.27,.8,.12);
 for(let i=0;i<6;i++)box(a,0xd5caff,-1.08+i*.43,1.206,.7,.07,.02,2.3);
 ball(a,gold,.6,1.4,1.16,.28)
}
function fish(p,x,y,z,c,s=1){
 const a=action(group(p,x,y,z),'play');a.scale.setScalar(s);
 ball(a,c,0,0,0,.35,.18,.105);ball(a,white,-.19,.04,.088,.045);ball(a,ink,-.2,.04,.117,.025);
 for(let i of [-1,1])ball(a,c,.34,.072*i,0,.15,.068,.08).rotation.z=i*.65;
}
function buddy(p){
 pet=action(group(p),'mem');pet.rotation.y=.15;
 const c=0x479ee8;
 ball(pet,c,0,0,0,1.12,.84,.87);
 ball(pet,0xd6f9ff,-.04,-.325,0,1.01,.56,.81);
 tail=group(pet,1,0,0);
 ball(tail,c,.18,.09,0,.49,.31,.33).rotation.z=.4;
 for(let i of [-1,1])ball(tail,c,.64,.32+i*.19,0,.39,.16,.19).rotation.z=.35+i*.72;
 arms=[];for(let i of [-1,1]){
  let x=-.27+i*.46;let m=ball(pet,ink,x,.04,i<0?.666:.862,.088,.132,.074);m.rotation.y=i<0?-.5:.1;
  ball(pet,white,x-.018,.088,i<0?.737:.931,.029);
  ball(pet,pink,x+.102*i,-.116,i<0?.55:.825,.113,.064,.057);
  if(i===1)arms.push(ball(pet,c,.7,-.29,.66,.37,.15,.26))
 }
 const smile=new T.CatmullRomCurve3([v(-.42,-.021,.818),v(-.32,-.096,.839),v(-.215,-.016,.859)]);
 mesh(pet,geom('smile',()=>new T.TubeGeometry(smile,9,.024,8,false)),ink,0,0,0);
 for(let i=0;i<3;i++)ball(pet,0xbff8ff,.43+i*.139,.39-i*.05,.626-i*.035,.043+i*.012);
 for(const i of [-1,1])ball(pet,0xa5f3ff,-.18+i*.14,1.06,0,.095,.23,.088,.22).rotation.z=-i*.69;
 ball(pet,0xedffff,.14,1.37,0,.082,.104,.083,.45);
}
function skyNight(){return mode===0?(new Date().getHours()<7||new Date().getHours()>=19):mode===2}
function init(id){
 roomId=id;lighting=skyNight();scene=new T.Scene();props=[];camera=new T.OrthographicCamera(-6,6,4,-4,.1,80);
 const p=group(scene);const colors=[0x6fcfc6,0xdaa874,0x86bdd1,0x8680da,0x8dc773,0xce9ddd],trim=colors[id],garden=id===4;
 box(p,lighting?0x33335b:0x476697,0,-.37,0,8.38,.66,6.38,.26);
 box(p,trim,0,-.08,0,8.28,.24,6.25,.12);
 for(let i=0;i<14;i++)box(p,garden?(i%2?0x90c775:0x92ce75):id===0?(i%2?0x94d7d3:0x9cddd8):(i%2?0xffcf9f:0xf8c491),-3.71+i*.57,.046,0,.561,.09,6.03,.025);
 const wall=lighting?0x7180ae:[0x87dce0,0xffd1a4,0xb5d5eb,0xc9b9ff,0xabe4ae,0xe5cef3][id];
 if(!garden){
  box(p,wall,.01,2,-3,8.2,4,.22);box(p,wall,-4,2,0,.22,4,6.14);
  box(p,white,0,4.03,-3,8.26,.14,.29);box(p,white,-4,4.03,0,.29,.14,6.27);
  box(p,trim,-4,2,3,.27,4,.17);box(p,trim,4.05,2,-3,.18,4,.3);
  box(p,trim,0,.28,-2.84,8,.3,.14);box(p,trim,-3.84,.28,0,.14,.31,6);
  const a=action(group(p,id===0?.03:1,2.35,-2.78),'album'),w=id===0?7.24:4.1;
  box(a,white,0,0,0,w+.24,2.57,.18,.1);
  box(a,lighting?0x202465:id===0?0x148db5:0x66c8ed,0,0,.1,w,2.3,.06,.06,.23);
  if(id===0){
   for(let i=0;i<13;i++){const x=-3.28+i*.54;ball(a,0x45c0b1,x,-1.04,.13,.44,.14+Math.sin(i)*.12,.1)}
   for(let i=0;i<7;i++)fish(a,-2.98+i*.94,Math.sin(i*7)*.52+.18,.25,[0xfca34e,0xff829e,0x91effa][i%3],.67+i%3*.18);
   for(let i=0;i<22;i++)ball(a,0xa3f1fc,Math.sin(i*1.24)*3.3,Math.cos(i*3.87)*.96,.23,.026+.011*(i%4),undefined,undefined,.23)
  }else{
   ball(a,lighting?white:gold,1,.46,.2,.36,.36,.06,.87);
   for(let i=0;i<7;i++)ball(a,0x678fc2,-1.75+i*.53,-.97,.17,.34,.23+i%3*.13,.05);
   box(a,white,0,0,.28,.09,2.39,.08);box(a,white,0,0,.28,w,.09,.08)
  }
  for(let i=0;i<2;i++){
   const frame=action(group(p,-3.82,2.59-i*.3,.44+i*1.49),'mem');frame.rotation.y=Math.PI/2;
   box(frame,wood,0,0,0,1.18,1.38,.1);box(frame,white,0,0,.06,1.04,1.24,.044);
   ball(frame,i?pink:gold,.04,.07,.12,.37,.37,.065);ball(frame,i?mint:blue,-.16,-.19,.18,.25,.2,.055)
  }
 }else{
  for(let i=0;i<15;i++)box(p,white,-3.7+i*.52,.6,-2.8,.29,1.18,.13,.06);
  box(p,wood,0,.6,-2.85,7.92,.17,.12);
  for(let i=0;i<4;i++){let x=-3+i*1.95;const a=action(group(p,x,0,-2),'learn');cyl(a,wood,0,1.2,0,.15,2.4);for(let j=0;j<4;j++)ball(a,[0x64bc75,0x42aa87,0xf9a8af,0x9ed263][i],Math.sin(j*4)*.5,2.25+j*.3,.05,.76,.79,.7)}
  for(let i=0;i<15;i++){let a=group(p,Math.cos(i*1.1)*3.22,.11,Math.sin(i*1.1)*1.86+.44);cyl(a,teal,0,.26,0,.025,.43);ball(a,i%2?gold:pink,0,.51,0,.13)}
 }
 cyl(p,id===0?teal:0xcf8a74,.46,.135,.6,1.93,.062).scale.z=.71;
 cyl(p,id===0?0x59bec6:0xffdfb3,.46,.17,.6,1.77,.045).scale.z=.71;
 for(let i=0;i<18;i++)ball(p,white,.46+1.6*Math.cos(i*.349),.198,.6+1.07*Math.sin(i*.349),.061,.016,.061);
 if(id===0){
  for(let i=0;i<12;i++){let x=i<6?-3.3+i*.51:1.02+(i-6)*.49;
   coral(p,x,-1.54+Math.cos(i)*.41,.54+(i%4)*.23,[0xf8879e,0xffb449,0x42bc92][i%3])}
  for(let i=0;i<7;i++)ball(p,i%2?0x83b7c7:0x7298b2,-3.48+i*.26,.21,1.76+Math.sin(i)*.36,.35,.24,.32);
  coral(p,-3.15,1.59,1.04,pink);coral(p,-2.55,1.62,.75,gold);
  const chest=action(group(p,2.92,.12,1.66),'transfer');chest.rotation.y=-.32;
  box(chest,wood,0,.41,0,1.5,.83,1.02,.13);box(chest,gold,0,.53,0,1.55,.12,1.05);
  for(let x of [-.53,.53])box(chest,gold,x,.45,0,.1,.87,1.04);
  box(chest,white,0,.47,.547,.25,.25,.06);box(chest,ink,0,.47,.585,.08,.12,.012)
 }else if(id===1){shelf(p,-2.36,-2.3);shelf(p,1,-2.25);lamp(p,3.2,1.6);pot(p,-3,1.8)}
 else if(id===2||id===3){desk(p,-.68,-1.97,id===3);lamp(p,-3.12,1.68);pot(p,2.88,1.3);if(id===3){const unit=action(group(p,2.75,0,-1.77),'play');box(unit,ink,0,1.22,0,1.5,2.44,1.12);box(unit,0xb366ef,0,1.76,.59,1.29,.85,.05,.03,.54);for(let i of [-1,1])ball(unit,i===1?gold:pink,i*.34,1.09,.64,.13)}}
 else if(id===5){bed(p,-2.16,-.51);lamp(p,2.8,-1.42);pot(p,3.05,1.92)}
 else {pot(p,-2.8,1.31);pot(p,2.8,-.24)}
 buddy(p);bob=id===5?1.08:.22;
 scene.add(new T.HemisphereLight(lighting?0xadc9ff:0xfff8eb,0xe1ceff,lighting?1.18:1.88));
 const light=new T.DirectionalLight(lighting?0xadcaff:0xffeed5,lighting?1.19:2.12);
 light.position.set(4,9,6);light.castShadow=true;Object.assign(light.shadow.camera,{left:-7,right:7,top:7,bottom:-7});light.shadow.mapSize.set(1024,1024);light.shadow.bias=-.0005;light.shadow.normalBias=.023;scene.add(light);
 const l=new T.PointLight(lighting?0xffa05c:0x5fcfff,lighting?14:4,7);l.position.set(-2,3,1);scene.add(l);
 weather=group(scene);
 for(let i=0;i<52;i++){let r=weatherId===1?.018:.048;ball(weather,weatherId===1?0x80d8ff:0xffffff,Math.sin(i*15)*5.34,(i*.83)%7,Math.sin(i*3.8)*3.6,r,weatherId===1?.15:r,r,.46).castShadow=false}
 document.querySelector('#stage').classList.toggle('night',lighting);
}
let jumping=-10000,drag=null,down=null,changed=false;
function draw(t){
 frame=requestAnimationFrame(draw);
 if(document.hidden||!scene||t-(draw.last||0)<(matchMedia('(prefers-reduced-motion: reduce)').matches?250:42))return;
 draw.last=t;
 const W=canvas.clientWidth,H=canvas.clientHeight;if(!W||!H)return;
 if(W!==draw.w||H!==draw.h){renderer.setSize(W,H,false);draw.w=W;draw.h=H}
 const a=W/H,k=Math.max(4.34,5.63/a)/zoom;
 Object.assign(camera,{top:k,bottom:-k,left:-k*a,right:k*a});
 camera.position.set(17*Math.sin(theta),1.52+17*Math.tan(tilt),17*Math.cos(theta));camera.lookAt(0,1.52,0);camera.updateProjectionMatrix();
 const x=t/1000,hop=Math.max(0,1-(t-jumping)/1050);
 pet.position.set(bob+.34*Math.sin(.7*x),1.69+Math.sin(x*1.65)*.16+Math.sin(hop*Math.PI)*.9,.76+.23*Math.cos(.75*x));
 pet.rotation.y=.18+.17*Math.sin(x*.81);pet.rotation.z=.06*Math.cos(x*1.7)+.17*Math.sin(hop*6);
 tail.rotation.z=.22*Math.sin(3.4*x);arms[0].rotation.z=-.27+.23*Math.cos(2.5*x);
 weather.visible=weatherId>0;if(weather.visible)weather.children.forEach((m,i)=>{m.position.y=6-((i*1.14+x*(weatherId===1?4:.8))%7)});
 renderer.render(scene,camera)
}
export function show(id,light,climate){
 if(!renderer){
 renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(1.7,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY,theta,tilt];canvas.setPointerCapture(e.pointerId);changed=false};
 canvas.onpointermove=e=>{if(!drag)return;let dx=e.clientX-drag[0],dy=e.clientY-drag[1];if(Math.abs(dx)+Math.abs(dy)>6)changed=true;theta=Math.max(-.06,Math.min(1.1,drag[2]-dx*.005));tilt=Math.max(.22,Math.min(.88,drag[3]+dy*.004))};
 canvas.onpointercancel=()=>drag=null;
 canvas.onpointerup=e=>{drag=null;if(changed)return;const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);let o=ray.intersectObjects(props,true)[0]?.object;while(o&&!o.userData.act)o=o.parent;if(o){jumping=performance.now();window.interact(o.userData.act)}};
 frame=requestAnimationFrame(draw)
 }
 mode=light;
 if(id!==roomId||lighting!==skyNight()||climate!==weatherId){
 scene?.traverse(o=>{if(o.shadow)o.shadow.dispose()});weatherId=climate;init(id)}
}
export function reset(){theta=.54;tilt=.47;zoom=1}
export function scale(n){zoom=Math.min(1.5,Math.max(.76,zoom+n))}
