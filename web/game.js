import * as THREE from 'three';

const $ = id => document.getElementById(id);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ebbd0);
scene.fog = new THREE.FogExp2(0x9ebbd0, 0.00135);
const camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 1200);
const lowPower = matchMedia('(pointer:coarse)').matches
  || (navigator.hardwareConcurrency || 8) <= 4
  || (navigator.deviceMemory || 8) <= 4;
const renderer = new THREE.WebGLRenderer({antialias:!lowPower, powerPreference:'high-performance'});
renderer.domElement.className = 'webgl';
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower ? 1.1 : 1.55));
renderer.shadowMap.enabled = !lowPower;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xdce8f2, 0x3b4934, 2.05); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffedcf, 3.25);
sun.position.set(-170,260,120); sun.castShadow = !lowPower;
sun.shadow.mapSize.set(lowPower ? 512 : 1024,lowPower ? 512 : 1024);
sun.shadow.camera.left=-180; sun.shadow.camera.right=180; sun.shadow.camera.top=180; sun.shadow.camera.bottom=-180;
sun.shadow.bias=-0.0002; scene.add(sun);
const fill = new THREE.DirectionalLight(0x9db9ca,0.65); fill.position.set(120,80,-150); scene.add(fill);

const WORLD=440, HALF=WORLD/2;
const clock=new THREE.Clock();
const raycaster=new THREE.Raycaster();
const keys={};
let player, operatorTemplate;
let yaw=0, pitch=-0.18, aim=false, firing=false, reloading=false;
let health=100, ammo=30, reserve=120, elapsed=0, zoneRadius=180, zoneElapsed=0;
let gameOver=false, lastShot=0, reloadUntil=0, toastTimer=0;
const bots=[], pickups=[], buildings=[], obstacles=[];
const treeTrunks=[], treeCanopies=Array.from({length:lowPower?5:9},()=>[]), rockInstances=[];
const clockEl=$('clock'), minimap=$('minimap'), mapCtx=minimap.getContext('2d');
const rng=(a,b)=>a+Math.random()*(b-a);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const mat=(color,rough=0.88,metal=0)=>new THREE.MeshStandardMaterial({color,roughness:rough,metalness:metal});
const mats={
 grass:mat(0x53694b), grass2:mat(0x667653), dirt:mat(0x786d54), asphalt:mat(0x343a3b),
 concrete:mat(0x898a7f), plaster:mat(0xb9b09a), roof:mat(0x4b4e49), dark:mat(0x202725,0.7),
 glass:new THREE.MeshPhysicalMaterial({color:0x8faeae,roughness:0.18,metalness:0.22,transparent:true,opacity:0.72}),
 wood:mat(0x584633), foliage:mat(0x294b35), pine:mat(0x244438), rock:mat(0x686e6a), yellow:mat(0xb69a58,0.55,0.35)
};
function noise(x,z){return (Math.sin(x*.033)*Math.cos(z*.027)+Math.sin((x+z)*.071)*.34+Math.cos(z*.11-x*.05)*.16);}
function heightAt(x,z){return Math.max(-2, noise(x,z)*5.5 + Math.sin(x*.012)*1.7);}
function makeTerrain(){
 const n=180, positions=[],colors=[],indices=[],normals=[];
 for(let iz=0;iz<=n;iz++)for(let ix=0;ix<=n;ix++){
  const x=(ix/n-.5)*WORLD,z=(iz/n-.5)*WORLD;
  const edge=Math.max(Math.abs(x),Math.abs(z))/(HALF);
  const h=heightAt(x,z)-Math.max(0,edge-.72)*24;
  positions.push(x,h,z);
  const c=new THREE.Color().setHSL(.255+noise(x*1.8,z*1.8)*.025,.34+Math.max(0,noise(x,z))*.06,.34+noise(x*1.2,z*1.2)*.055);
  colors.push(c.r,c.g,c.b);
  if(ix<n&&iz<n){const a=iz*(n+1)+ix,b=a+1,c0=a+n+1,d=c0+1;indices.push(a,c0,b,b,c0,d);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});const terrain=new THREE.Mesh(g,m);terrain.receiveShadow=true;scene.add(terrain);
 const water=new THREE.Mesh(new THREE.PlaneGeometry(1200,1200),new THREE.MeshStandardMaterial({color:0x456e79,roughness:.28,metalness:.18}));water.rotation.x=-Math.PI/2;water.position.y=-8;scene.add(water);
}
function makeRoad(points,width=5){
 const verts=[],idx=[];
 for(let i=0;i<points.length;i++){
  const p=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(points.length-1,i+1)];
  const d=new THREE.Vector2(next.x-prev.x,next.z-prev.z).normalize(),n=new THREE.Vector2(-d.y,d.x);
  const h=heightAt(p.x,p.z)+.08;
  verts.push(p.x+n.x*width/2,h,p.z+n.y*width/2,p.x-n.x*width/2,h,p.z-n.y*width/2);
  if(i<points.length-1){const a=i*2,b=a+1,c=a+2,d0=a+3;idx.push(a,c,b,b,c,d0);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
 const road=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0x454b49,roughness:1,side:THREE.DoubleSide}));road.receiveShadow=true;scene.add(road);
}
function box(parent,w,h,d,material,x,y,z){
 const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
function buildHouse(x,z,scale=1){
 const group=new THREE.Group();group.position.set(x,heightAt(x,z),z);group.rotation.y=rng(0,Math.PI*2);group.scale.setScalar(scale);scene.add(group);
 const w=rng(9,13),d=rng(8,12),h=rng(4.5,6.2);
 box(group,w,h,d,mats.plaster,0,h/2,0);
 // pitched roof, fascia, ridge and overhangs
 const roof=new THREE.Mesh(new THREE.ConeGeometry(w*.79,2.8,4),mats.roof);roof.rotation.y=Math.PI/4;roof.position.y=h+1.0;roof.scale.z=d/w;roof.castShadow=true;group.add(roof);
 if(lowPower){
  box(group,1.35,2.7,.16,mats.wood,0,1.35,d/2+.1);
  for(const xx of [-w*.27,w*.27])box(group,1.55,1.55,.12,mats.glass,xx,2.65,d/2+.07);
  box(group,.8,2.4,.8,mats.concrete,w*.28,h+1.3,-d*.22);
  buildings.push({x,z,r:Math.max(w,d)*.62});
  return;
 }
 box(group,w+.45,.22,.22,mats.wood,0,h-.05,d/2+.12);
 box(group,w+.45,.22,.22,mats.wood,0,h-.05,-d/2-.12);
 // facade windows and frames
 for(const side of [-1,1]){
  for(const xx of [-w*.27,w*.27]){
   box(group,1.55,1.55,.12,mats.glass,xx,2.65,side*(d/2+.07));
   box(group,1.78,.12,.16,mats.wood,xx,3.43,side*(d/2+.13));
   box(group,.12,1.75,.16,mats.wood,xx-0.83,2.65,side*(d/2+.13));
   box(group,.12,1.75,.16,mats.wood,xx+0.83,2.65,side*(d/2+.13));
  }
 }
 box(group,1.35,2.7,.16,mats.wood,0,1.35,d/2+.1);
 // chimney and porch
 const chimney=box(group,1.0,2.4,1.0,mats.concrete,w*.28,h+1.5,-d*.22);chimney.rotation.y=.15;
 box(group,w*.36,.18,2.2,mats.wood,0,.22,d/2+1.05);
 box(group,.18,2.8,.18,mats.wood,-w*.18,1.35,d/2+1.65);
 box(group,.18,2.8,.18,mats.wood,w*.18,1.35,d/2+1.65);
 buildings.push({x,z,r:Math.max(w,d)*.62});
}
function makeTree(x,z,s=1){
 const rotation=rng(0,Math.PI*2);
 treeTrunks.push({x,z,s,rotation});
 const colors=[0x294c35,0x345a3b,0x3d6340,0x25452f];
 for(let i=0;i<treeCanopies.length;i++){
  const y=3.4+i*.39,rad=(2.05-i*.105)*rng(.86,1.12);
  treeCanopies[i].push({x:x+rng(-.38,.38)*s,y:heightAt(x,z)+y*s,z:z+rng(-.38,.38)*s,sx:rad*s*rng(.82,1.05),sy:rad*s*rng(.72,1.08),sz:rad*s*rng(.82,1.05),color:colors[i%colors.length]});
 }
 obstacles.push({x,z,r:.9*s});
}
function makeRock(x,z,s=1){
 rockInstances.push({x,y:heightAt(x,z)+.4*s,z,s,rx:rng(0,.3),ry:rng(0,6),rz:rng(0,.3)});
 obstacles.push({x,z,r:1.3*s});
}
function buildNaturalInstances(){
 const dummy=new THREE.Object3D();
 const trunkMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.22,.38,4.5,lowPower?6:10),mats.wood,treeTrunks.length);
 treeTrunks.forEach((tree,i)=>{
  dummy.position.set(tree.x,heightAt(tree.x,tree.z)+2.25*tree.s,tree.z);
  dummy.rotation.set(0,tree.rotation,0);dummy.scale.setScalar(tree.s);dummy.updateMatrix();
  trunkMesh.setMatrixAt(i,dummy.matrix);
 });
 trunkMesh.instanceMatrix.needsUpdate=true;
 trunkMesh.castShadow=!lowPower;trunkMesh.receiveShadow=!lowPower;
 scene.add(trunkMesh);
 for(const layer of treeCanopies){
  const crowns=new THREE.InstancedMesh(new THREE.SphereGeometry(1,lowPower?8:14,lowPower?6:10),mat(0xffffff,1),layer.length);
  layer.forEach((leaf,i)=>{
   dummy.position.set(leaf.x,leaf.y,leaf.z);dummy.rotation.set(0,0,0);dummy.scale.set(leaf.sx,leaf.sy,leaf.sz);dummy.updateMatrix();
   crowns.setMatrixAt(i,dummy.matrix);crowns.setColorAt(i,new THREE.Color(leaf.color));
  });
  crowns.instanceMatrix.needsUpdate=true;
  if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;
  crowns.castShadow=!lowPower;crowns.receiveShadow=!lowPower;
  scene.add(crowns);
 }
 if(rockInstances.length){
  const rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.4,1),mats.rock,rockInstances.length);
  rockInstances.forEach((rock,i)=>{
   dummy.position.set(rock.x,rock.y,rock.z);dummy.rotation.set(rock.rx,rock.ry,rock.rz);
   dummy.scale.set(1.4*rock.s,.8*rock.s,1.05*rock.s);dummy.updateMatrix();rocks.setMatrixAt(i,dummy.matrix);
  });
  rocks.instanceMatrix.needsUpdate=true;
  rocks.castShadow=!lowPower;rocks.receiveShadow=!lowPower;
  scene.add(rocks);
 }
}
function makeIsland(){
 makeTerrain();
 const road1=[];for(let i=0;i<=22;i++){const t=i/22;road1.push({x:-180+t*360,z:Math.sin(t*5)*18-12});}
 makeRoad(road1,6);
 const road2=[];for(let i=0;i<=18;i++){const t=i/18;road2.push({x:Math.sin(t*4)*22,z:-175+t*350});}
 makeRoad(road2,5);
 const towns=[[-115,-95],[-20,-115],[112,-90],[-130,75],[12,105],[125,80]];
 for(const [cx,cz] of towns){
  for(let i=0;i<5;i++){const x=cx+rng(-19,19),z=cz+rng(-17,17);buildHouse(x,z,rng(.82,1.05));}
 }
 for(let i=0;i<190;i++){
  let x=rng(-205,205),z=rng(-205,205);
  if(buildings.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+5))continue;
  if(Math.random()<.82)makeTree(x,z,rng(.65,1.22));else makeRock(x,z,rng(.7,1.35));
 }
 buildNaturalInstances();
 // utility poles along the main road
 for(let i=0;i<13;i++){
  const x=-165+i*27,z=-12+Math.sin(i*.24)*18,y=heightAt(x,z);
  const pole=new THREE.Group();pole.position.set(x,y,z);scene.add(pole);
  const stem=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,7,8),mats.wood);stem.position.y=3.5;pole.add(stem);
  box(pole,3.4,.14,.16,mats.dark,0,6.6,0);
 }
}
function makePlayerModel(){
 // Layered gear and an articulated silhouette keep the operator distinct from a primitive mannequin.
 const root=new THREE.Group();
 const fabric=mat(0x303b35), fabric2=mat(0x465044), armor=mat(0x202a27,.62,.18), web=mat(0x171d1b,.8), skin=mat(0xb28d70), boot=mat(0x171c1a), lens=new THREE.MeshStandardMaterial({color:0x182d2b,metalness:.35,roughness:.22});
 function ell(parent,x,y,z,sx,sy,sz,m){const o=new THREE.Mesh(new THREE.SphereGeometry(1,18,14),m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
 function limb(parent,a,b,r1,r2,m){const mid=new THREE.Vector3(...a).add(new THREE.Vector3(...b)).multiplyScalar(.5),dir=new THREE.Vector3(...b).sub(new THREE.Vector3(...a));const o=ell(parent,mid.x,mid.y,mid.z,r1,dir.length()*.57,r2,m);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return o;}
 // torso, plate carrier, collar and neck
 ell(root,0,1.18,0,.43,.57,.25,fabric);ell(root,0,1.22,-.045,.39,.42,.27,armor);
 ell(root,0,1.53,-.01,.29,.12,.24,fabric2);
 for(const x of [-.24,.24]){ell(root,x,1.23,-.27,.13,.18,.07,web);ell(root,x,1.02,-.28,.12,.11,.07,fabric2);}
 // shoulders, arms, elbow pads, gloves
 for(const side of [-1,1]){ell(root,side*.43,1.48,0,.2,.2,.2,armor);limb(root,[side*.46,1.43,0],[side*.57,1.02,-.12],.13,.14,fabric);ell(root,side*.57,1.02,-.12,.14,.14,.14,armor);limb(root,[side*.57,1.0,-.12],[side*.38,.78,-.34],.105,.11,fabric2);ell(root,side*.38,.77,-.34,.12,.12,.12,web);}
 // belt, pouches, articulated legs and boots
 ell(root,0,.72,0,.38,.12,.24,web);
 for(const side of [-1,1]){ell(root,side*.2,.68,0,.2,.25,.2,fabric);limb(root,[side*.2,.62,0],[side*.22,.28,-.015],.15,.16,fabric);ell(root,side*.22,.28,-.015,.16,.16,.16,fabric2);limb(root,[side*.22,.26,-.015],[side*.22,.12,-.1],.12,.13,boot);ell(root,side*.22,.1,-.18,.15,.1,.27,boot);ell(root,side*.36,.77,-.12,.1,.13,.1,web);}
 // head, balaclava, helmet, goggles and headset
 ell(root,0,1.83,0,.22,.27,.2,skin);ell(root,0,1.8,-.12,.2,.22,.1,fabric);
 ell(root,0,2.02,0,.26,.19,.24,fabric2);ell(root,0,1.99,-.13,.2,.07,.12,armor);
 ell(root,0,1.87,-.205,.17,.055,.035,lens);
 for(const x of [-.24,.24])ell(root,x,1.82,0,.055,.09,.08,armor);
 // radio, backpack and straps
 ell(root,0,1.2,.28,.3,.43,.17,web);ell(root,.3,1.35,.12,.09,.22,.09,fabric2);
 const rifle=new THREE.Group();rifle.position.set(.38,1.16,-.34);rifle.rotation.x=.08;
 const receiver=new THREE.Mesh(new THREE.BoxGeometry(.13,.13,.58),armor);rifle.add(receiver);
 const barrel=new THREE.Mesh(new THREE.BoxGeometry(.045,.045,.38),web);barrel.position.z=-.45;rifle.add(barrel);
 const stock=new THREE.Mesh(new THREE.BoxGeometry(.12,.13,.25),fabric2);stock.position.z=.38;rifle.add(stock);
 const mag=new THREE.Mesh(new THREE.BoxGeometry(.09,.23,.12),web);mag.position.set(0,-.16,-.06);rifle.add(mag);root.add(rifle);
 return root;
}
function setupActor(isPlayer=false){
 const root=new THREE.Group();root.position.y=heightAt(root.position.x,root.position.z);scene.add(root);
 if(!operatorTemplate)operatorTemplate=makePlayerModel();
 const visual=operatorTemplate.clone(true);visual.scale.setScalar(.98);visual.position.y=0;root.add(visual);
 visual.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 return {root,visual,isPlayer,health:100,alive:true,fire:0,walkPhase:0,ammo:30,strafe:Math.random()<.5?-1:1};
}
function addWeapon(actor){
 const gun=new THREE.Group();gun.position.set(.34,1.25,-.26);actor.root.add(gun);
 const receiver=new THREE.Mesh(new THREE.BoxGeometry(.16,.18,.62),mat(0x252b29,.52,.65));gun.add(receiver);
 const barrel=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,.48,10),mat(0x111615,.38,.8));barrel.rotation.x=Math.PI/2;barrel.position.z=-.48;gun.add(barrel);
 const stock=new THREE.Mesh(new THREE.BoxGeometry(.14,.15,.3),mat(0x343b37));stock.position.z=.42;gun.add(stock);
 const mag=new THREE.Mesh(new THREE.BoxGeometry(.1,.32,.16),mat(0x202522));mag.position.set(0,-.2,-.03);gun.add(mag);
 actor.gun=gun;
}
function actorAt(x,z,isPlayer=false){
 const actor=setupActor(isPlayer);actor.root.position.set(x,heightAt(x,z),z);addWeapon(actor);return actor;
}
function isBlocked(x,z,padding=.65){
 for(const b of buildings)if(Math.hypot(x-b.x,z-b.z)<b.r+padding)return true;
 for(const o of obstacles)if(Math.hypot(x-o.x,z-o.z)<o.r+padding)return true;
 return false;
}
function clearShot(from,to){
 const dx=to.x-from.x,dz=to.z-from.z,lengthSq=dx*dx+dz*dz;
 if(lengthSq<.01)return true;
 for(const group of [buildings,obstacles])for(const obstacle of group){
  const t=clamp(((obstacle.x-from.x)*dx+(obstacle.z-from.z)*dz)/lengthSq,0,1);
  if(t>.03&&t<.97&&Math.hypot(from.x+dx*t-obstacle.x,from.z+dz*t-obstacle.z)<obstacle.r*.9)return false;
 }
 return true;
}
function moveActor(actor,dx,dz){
 const x=clamp(actor.root.position.x+dx,-HALF+8,HALF-8);
 const z=clamp(actor.root.position.z+dz,-HALF+8,HALF-8);
 if(!isBlocked(x,actor.root.position.z))actor.root.position.x=x;
 if(!isBlocked(actor.root.position.x,z))actor.root.position.z=z;
 actor.root.position.y=heightAt(actor.root.position.x,actor.root.position.z);
}
function findSpawn(minRadius,maxRadius){
 for(let i=0;i<80;i++){
  const angle=rng(0,Math.PI*2),radius=rng(minRadius,maxRadius);
  const x=Math.cos(angle)*radius,z=Math.sin(angle)*radius;
  if(!isBlocked(x,z,1.4)&&Math.hypot(x-player.root.position.x,z-player.root.position.z)>22
   &&bots.every(bot=>Math.hypot(x-bot.root.position.x,z-bot.root.position.z)>14))return {x,z};
 }
 return {x:rng(-120,120),z:rng(-120,120)};
}
function spawn(){
 player=actorAt(8,0,true);camera.position.set(8,3,6);
 for(let i=0;i<12;i++){
  const point=findSpawn(55,155);
  const bot=actorAt(point.x,point.z,false);bot.root.rotation.y=rng(0,Math.PI*2);bots.push(bot);
 }
 for(let i=0;i<42;i++){
  const a=rng(0,Math.PI*2),r=rng(15,190),x=Math.cos(a)*r,z=Math.sin(a)*r;
  const type=Math.random()<.68?'ammo':'med';
  const group=new THREE.Group();group.position.set(x,heightAt(x,z)+.45,z);
  const base=new THREE.Mesh(new THREE.CylinderGeometry(.45,.5,.35,12),mat(type==='ammo'?0xc6a15a:0x4e9a6a,.45,.2));base.castShadow=true;group.add(base);
  const cross=new THREE.Mesh(new THREE.BoxGeometry(.12,.52,.12),mat(0xe8e6d7));if(type==='med'){cross.position.y=.2;group.add(cross);}
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.58,.035,6,24),mats.yellow);ring.rotation.x=Math.PI/2;ring.position.y=-.2;group.add(ring);
  scene.add(group);pickups.push({group,type,x,z,active:true});
 }
}
function createZone(){
 const ring=new THREE.Mesh(new THREE.TorusGeometry(1,.003,8,220),new THREE.MeshBasicMaterial({color:0x7bd7e2,transparent:true,opacity:.82}));
 ring.rotation.x=Math.PI/2;ring.scale.setScalar(zoneRadius);ring.position.y=heightAt(0,0)+.45;scene.add(ring);return ring;
}
const zoneRing=createZone();
function showToast(text){const el=$('toast');el.textContent=text;el.style.opacity='1';toastTimer=2.0;}
function updateHUD(){
 $('health-fill').style.width=health+'%';$('health-text').textContent=Math.ceil(health);
 $('ammo').textContent=String(ammo).padStart(2,'0');$('reserve').textContent=String(reserve).padStart(3,'0');
 $('alive').textContent='ALIVE  '+(1+bots.filter(b=>b.alive).length);
 const closeDelay=35,closeDuration=205;
 $('phase').textContent=zoneElapsed<closeDelay
  ?'SAFE ZONE  '+Math.ceil(closeDelay-zoneElapsed)+'s'
  :zoneElapsed<closeDelay+closeDuration?'ZONE CLOSING':'FINAL CIRCLE';
 const m=Math.floor(elapsed/60),s=Math.floor(elapsed%60);clockEl.textContent=String(m).padStart(2,'0')+':'+String(s).padStart(2,'0');
}
function minimapDraw(){
 const c=mapCtx,w=180,h=180;c.clearRect(0,0,w,h);c.fillStyle='#304b42';c.fillRect(0,0,w,h);
 c.strokeStyle='#6e806b';c.lineWidth=1;
 for(let i=0;i<7;i++){c.beginPath();c.moveTo(0,i*30);c.lineTo(w,i*30);c.stroke();c.beginPath();c.moveTo(i*30,0);c.lineTo(i*30,h);c.stroke();}
 const scale=w/WORLD;
 c.strokeStyle='#a9b9a7';c.lineWidth=2;for(const b of buildings){c.strokeRect(w/2+b.x*scale-2,h/2+b.z*scale-2,4,4);}
 c.beginPath();c.arc(w/2,h/2,zoneRadius*scale,0,Math.PI*2);c.strokeStyle='#8bd9e3';c.lineWidth=1.5;c.stroke();
 for(const b of bots)if(b.alive){c.fillStyle='#e18c72';c.fillRect(w/2+b.root.position.x*scale-2,h/2+b.root.position.z*scale-2,4,4);}
 c.fillStyle='#f5dc91';c.beginPath();c.arc(w/2+player.root.position.x*scale,h/2+player.root.position.z*scale,3.5,0,Math.PI*2);c.fill();
}
function endGame(win){
 gameOver=true;document.exitPointerLock?.();
 $('end-title').textContent=win?'CHICKEN DINNER':'ELIMINATED';
 $('end-copy').textContent=win?'You are the last survivor.':'You made it '+Math.floor(elapsed/60)+' minutes into the match.';
 $('end-screen').classList.remove('hidden');
}
function damageActor(actor,amount){
 if(!actor.alive)return;actor.health-=amount;
 if(actor.isPlayer){health=actor.health;if(health<=0){health=0;actor.alive=false;endGame(false);}}
 else if(actor.health<=0){actor.alive=false;scene.remove(actor.root);showToast('ENEMY ELIMINATED');}
}
function shoot(){
 if(!player?.alive||gameOver||reloading)return;
 const now=performance.now();if(now-lastShot<115)return;
 if(ammo<=0){reload();return;}lastShot=now;ammo--;updateHUD();
 const origin=camera.getWorldPosition(new THREE.Vector3());
 const dir=camera.getWorldDirection(new THREE.Vector3());
 raycaster.set(origin,dir);raycaster.far=220;
 const targets=bots.filter(b=>b.alive).map(b=>b.root);
 const hits=raycaster.intersectObjects(targets,true);
 if(hits.length&&clearShot(origin,hits[0].point)){let obj=hits[0].object;while(obj.parent&&!targets.includes(obj))obj=obj.parent;const bot=bots.find(b=>b.root===obj);if(bot){damageActor(bot,34);$('hitmarker').classList.add('show');setTimeout(()=>$('hitmarker').classList.remove('show'),90);}}
 const flash=new THREE.PointLight(0xffc77d,2.4,5);flash.position.copy(player.root.position).add(new THREE.Vector3(0,1.45,0)).add(dir.clone().multiplyScalar(.8));scene.add(flash);setTimeout(()=>scene.remove(flash),45);
}
function reload(){if(reloading||ammo===30||reserve<=0)return;reloading=true;reloadUntil=performance.now()+1450;showToast('RELOADING');}
function finishReload(){const need=30-ammo,take=Math.min(need,reserve);ammo+=take;reserve-=take;reloading=false;updateHUD();}
function collect(){
 let best=null,dist=2.9;for(const p of pickups)if(p.active){const d=Math.hypot(player.root.position.x-p.x,player.root.position.z-p.z);if(d<dist){best=p;dist=d;}}
 if(!best){showToast('NO SUPPLIES NEARBY');return;}
 best.active=false;scene.remove(best.group);
 if(best.type==='ammo'){reserve+=45;showToast('45 ROUNDS COLLECTED');}else{health=Math.min(100,health+35);player.health=health;showToast('MED KIT USED');}
 updateHUD();
}
function updatePlayer(dt){
 if(!player.alive)return;
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw));
 const right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw));
 let move=new THREE.Vector3();
 if(keys.KeyW||touchMove.y<-.1)move.add(forward.clone().multiplyScalar(Math.max(keys.KeyW?1:0,-touchMove.y)));
 if(keys.KeyS||touchMove.y>.1)move.add(forward.clone().multiplyScalar(-Math.max(keys.KeyS?1:0,touchMove.y)));
 if(keys.KeyD||touchMove.x>.1)move.add(right.clone().multiplyScalar(Math.max(keys.KeyD?1:0,touchMove.x)));
 if(keys.KeyA||touchMove.x<-.1)move.add(right.clone().multiplyScalar(-Math.max(keys.KeyA?1:0,-touchMove.x)));
 if(move.lengthSq()>0){move.normalize();const speed=(keys.ShiftLeft?8.6:5.6)*dt;moveActor(player,move.x*speed,move.z*speed);player.root.rotation.y=Math.atan2(-move.x,-move.z);player.walkPhase+=dt*9;}
 const target=new THREE.Vector3(player.root.position.x,player.root.position.y+1.5,player.root.position.z);
 const distance=aim?3.0:5.4;
 const shoulder=new THREE.Vector3(Math.cos(yaw)*.8,aim?1.35:1.9,Math.sin(yaw)*.8);
 const offset=new THREE.Vector3(Math.sin(yaw)*distance,Math.sin(pitch)*distance+1.15,Math.cos(yaw)*distance);
 const desired=target.clone().add(shoulder).add(offset);
 camera.position.lerp(desired,1-Math.pow(.0008,dt));camera.lookAt(target.clone().add(new THREE.Vector3(0,.15,0)));
}
function updateBots(dt){
 const actors=[player,...bots].filter(actor=>actor.alive);
 for(const bot of bots){if(!bot.alive)continue;bot.fire-=dt;
  let target=null,distance=Infinity;
  for(const candidate of actors){
   if(candidate===bot||!candidate.alive)continue;
   const d=Math.hypot(candidate.root.position.x-bot.root.position.x,candidate.root.position.z-bot.root.position.z);
   if(d<distance){target=candidate;distance=d;}
  }
  if(!target||distance>82)continue;
  const b=bot.root.position,p=target.root.position,dx=p.x-b.x,dz=p.z-b.z;
  bot.root.rotation.y=Math.atan2(-dx,-dz);
  if(distance>17){
   const speed=3.15*dt;
   moveActor(bot,dx/distance*speed,dz/distance*speed);
  }else if(distance>8){
   const direction=bot.strafe*2.0*dt;
   moveActor(bot,dz/distance*direction,-dx/distance*direction);
   if(Math.random()<.015)bot.strafe*=-1;
  }
  if(distance<34&&bot.fire<=0&&clearShot(b,p)){
   bot.fire=rng(.8,1.25);
   const hitChance=target.isPlayer ? .25 : .4;
   if(Math.random()<hitChance){damageActor(target,target.isPlayer?7:13);if(target.isPlayer)showToast('UNDER FIRE');}
  }
 }
 if(bots.filter(b=>b.alive).length===0&&player.alive)endGame(true);
}
function updateZone(dt){
 zoneElapsed+=dt;const p=clamp((zoneElapsed-35)/205,0,1);zoneRadius=180-(180-18)*p;
 zoneRing.scale.setScalar(zoneRadius);
 zoneRing.position.y=heightAt(0,0)+.45;
 if(zoneElapsed>=35)for(const a of [player,...bots])if(a.alive){const d=Math.hypot(a.root.position.x,a.root.position.z);if(d>zoneRadius)damageActor(a,5*dt);}
}
function updateCameraAim(){camera.fov=aim?48:68;camera.updateProjectionMatrix();}
let touchMove={x:0,y:0},stickActive=false,stickOrigin={x:0,y:0},lookActive=false,lookLast={x:0,y:0};
function bindTouch(){
 const look=$('look-zone');
 look.addEventListener('pointerdown',e=>{lookActive=true;look.setPointerCapture(e.pointerId);lookLast={x:e.clientX,y:e.clientY};});
 look.addEventListener('pointermove',e=>{if(!lookActive)return;const dx=e.clientX-lookLast.x,dy=e.clientY-lookLast.y;lookLast={x:e.clientX,y:e.clientY};yaw-=dx*.006;pitch=clamp(pitch-dy*.004,-.72,.55);});
 const stick=$('stick'),knob=$('stick-knob');
 stick.addEventListener('pointerdown',e=>{stickActive=true;stick.setPointerCapture(e.pointerId);stickOrigin={x:e.clientX,y:e.clientY};});
 stick.addEventListener('pointermove',e=>{if(!stickActive)return;const dx=e.clientX-stickOrigin.x,dy=e.clientY-stickOrigin.y;const len=Math.hypot(dx,dy),k=Math.min(42,len),a=Math.atan2(dy,dx);touchMove={x:Math.cos(a)*k/42,y:Math.sin(a)*k/42};knob.style.transform=`translate(${touchMove.x*38}px,${touchMove.y*38}px)`;});
 const stop=()=>{stickActive=false;touchMove={x:0,y:0};knob.style.transform='';};stick.addEventListener('pointerup',stop);stick.addEventListener('pointercancel',stop);
 $('touch-fire').addEventListener('pointerdown',e=>{e.currentTarget.setPointerCapture(e.pointerId);firing=true;});$('touch-fire').addEventListener('pointerup',()=>firing=false);$('touch-fire').addEventListener('pointercancel',()=>firing=false);
 $('touch-aim').addEventListener('pointerdown',e=>{e.currentTarget.setPointerCapture(e.pointerId);aim=true;updateCameraAim();});$('touch-aim').addEventListener('pointerup',()=>{aim=false;updateCameraAim();});$('touch-aim').addEventListener('pointercancel',()=>{aim=false;updateCameraAim();});
 $('touch-reload').addEventListener('click',reload);$('touch-loot').addEventListener('click',collect);
 const endLook=()=>lookActive=false;look.addEventListener('pointerup',endLook);look.addEventListener('pointercancel',endLook);
 $('fullscreen').addEventListener('click',async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen();}catch(e){showToast('FULLSCREEN NOT AVAILABLE');}});
}
function events(){
 addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='KeyR')reload();if(e.code==='KeyE')collect();if(e.code==='Space')e.preventDefault();});
 addEventListener('keyup',e=>keys[e.code]=false);
 renderer.domElement.addEventListener('click',()=>{if(!matchMedia('(pointer:coarse)').matches&&!gameOver)renderer.domElement.requestPointerLock?.();});
 addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement){yaw-=e.movementX*.0022;pitch=clamp(pitch-e.movementY*.0018,-.65,.48);}});
 addEventListener('mousedown',e=>{if(e.button===0)firing=true;if(e.button===2){aim=true;updateCameraAim();}});
 addEventListener('mouseup',e=>{if(e.button===0)firing=false;if(e.button===2){aim=false;updateCameraAim();}});
 addEventListener('contextmenu',e=>e.preventDefault());
 $('restart').addEventListener('click',()=>location.reload());
 bindTouch();
}
function loop(){
 requestAnimationFrame(loop);const dt=Math.min(clock.getDelta(),.04);
 if(!gameOver){elapsed+=dt;updatePlayer(dt);updateBots(dt);updateZone(dt);
  if(firing)shoot();if(reloading&&performance.now()>=reloadUntil)finishReload();
  if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').style.opacity='0';}
  updateHUD();if(Math.floor(elapsed*2)%2===0)minimapDraw();
 }
 renderer.render(scene,camera);
}
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
function start(){
 let stage='creating terrain';
 try{
  makeIsland();
  stage='spawning match';
  spawn();
  stage='binding controls';
  events();
  $('game').classList.add('ready');
  setTimeout(()=>{$('loading').classList.add('done');},450);
  updateHUD();minimapDraw();loop();
 }catch(err){
  console.error('Last Survivor init failed at '+stage,err);
  $('loading').querySelector('.load-sub').textContent='ERROR: '+stage+' — '+(err?.message||String(err));
  $('loading').classList.add('error');
 }
}
start();
