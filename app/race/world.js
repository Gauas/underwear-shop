import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { data, halfRoad, position, samples } from './driving.mjs';

const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.82,...extra});
const glow=(color)=>new T.MeshBasicMaterial({color});
const V=(x,y,z)=>new T.Vector3(x,y,z);
function surface(widthA,widthB,height,m,choose=()=>true){
  const p=[],ids=[];
  for(let i=0;i<=samples;i++){
    const a=data[i%samples];
    for(const w of [widthA,widthB])p.push(a.x+w*a.nx,height,a.z+w*a.nz);
    if(i<samples && choose(i)){const k=2*i;ids.push(k,k+1,k+2,k+1,k+3,k+2);}
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ids);g.computeVertexNormals();
  return new T.Mesh(g,m);
}
function mesh(parent,g,m,x,y,z){const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;}
function box(parent,m,w,h,d,x,y,z){return mesh(parent,new T.BoxGeometry(w,h,d),m,x,y,z);}
function instanced(scene,g,m,items){
  if(!items.length)return;
  const batch=new T.InstancedMesh(g,m,items.length), o=new T.Object3D();
  items.forEach(([x,y,z,ry,sx,sy,sz],i)=>{o.position.set(x,y,z);o.rotation.set(0,ry??0,0);o.scale.set(sx??1,sy??1,sz??1);o.updateMatrix();batch.setMatrixAt(i,o.matrix);});
  scene.add(batch);
}
function seed(n){return ()=>((n=(Math.imul(n,1664525)+1013904223)|0)>>>0)/4294967296;}
function carShadow(){
  const canvas=document.createElement('canvas');canvas.width=64;canvas.height=64;
  const ctx=canvas.getContext('2d'),g=ctx.createRadialGradient(32,32,1,32,32,31);
  g.addColorStop(0,'rgba(0,0,0,.67)');g.addColorStop(.52,'rgba(0,0,0,.52)');g.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);
  const o=new T.Mesh(new T.PlaneGeometry(5.1,7.4),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  o.rotation.x=-Math.PI/2;o.position.y=.048;return o;
}
function gantry(scene,index,name){
  const p=position(index),arch=new T.Group();scene.add(arch);arch.position.set(p.x,0,p.z);arch.rotation.y=p.heading;
  const steel=std('#243b4a',{metalness:.34}), bright=glow(index===0?'#ffbc55':'#64e8ef');
  for(const x of [-9.8,9.8]) {
    box(arch,steel,.9,6.35,1.0,x,3.17,0);
    box(arch,bright,.08,4.8,.1,x,3.3,.55);
  }
  box(arch,steel,20.4,1.2,1.2,0,6.28,0);box(arch,bright,20.4,.055,.075,0,5.74,.65);
  const sign=document.createElement('canvas');sign.width=768;sign.height=96;
  const ctx=sign.getContext('2d');ctx.fillStyle=index===0?'#fbbb59':'#62e9f5';ctx.fillRect(0,0,768,96);
  ctx.fillStyle='#0d1923';ctx.font='bold 58px monospace';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,384,50);
  const tex=new T.CanvasTexture(sign);tex.colorSpace=T.SRGBColorSpace;
  mesh(arch,new T.PlaneGeometry(12,.98),new T.MeshBasicMaterial({map:tex}),0,6.29,.62);
  if(index===0){
    const patternA=glow('#c3d0cd'),patternB=glow('#182836');
    for(let i=0;i<16;i++)for(let j=0;j<2;j++)box(arch,(i+j)%2?patternA:patternB,1.02,.02,.65,(i-7.5)*1.02,.06,(j-.5)*.65);
  }
}
export function makeWorld(canvas){
  const scene=new T.Scene(), fog='#66758c';
  scene.background=new T.Color(fog);scene.fog=new T.FogExp2(fog,.0044);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.23;
  const camera=new T.PerspectiveCamera(58,1,.2,740);
  scene.add(new T.HemisphereLight('#c5ddff','#6a5c4d',2.0));
  const moon=new T.DirectionalLight('#ffd4ad',2.3);moon.position.set(-82,75,-52);scene.add(moon);
  const glowOrb=mesh(scene,new T.SphereGeometry(19,24,16),new T.MeshBasicMaterial({color:'#f9bb92',fog:false}),-160,90,-350);
  glowOrb.material.toneMapped=false;
  const floor=mesh(scene,new T.PlaneGeometry(1400,1400),std('#29353a'),70,-.095,40);floor.rotation.x=-Math.PI/2;
  scene.add(surface(-halfRoad-3.1,halfRoad+3.1,-.015,std('#454844')));
  scene.add(surface(-halfRoad,halfRoad,.011,std('#272d37')));
  for(const s of [-1,1]){
    scene.add(surface(s*(halfRoad-.3)-.09,s*(halfRoad-.3)+.09,.039,glow('#a0a7ac')));
    for(let i=0;i<2;i++)scene.add(surface(s*(halfRoad+.31)-.29,s*(halfRoad+.31)+.29,.044,i?std('#dedbcd'):std('#ae4637'),j=>Math.floor(j/3)%2===i));
  }
  scene.add(surface(-.086,.086,.040,std('#92938e'),i=>i%7<3));
  gantry(scene,0,'A P E X   / /   0 1');gantry(scene,200,'S E C T O R   0 2');gantry(scene,400,'S E C T O R   0 3');
  const posts=[],rails=[],leds=[],pines=[],trunks=[],rocks=[], mountains=[];
  const random=seed(47);
  for(let i=0;i<samples;i+=5){
    const a=data[i],b=data[(i+5)%samples];
    for(const s of [-1,1]) {
      const w=(halfRoad+4.65)*s;
      const x=a.x+a.nx*w,z=a.z+a.nz*w,xx=b.x+b.nx*w,zz=b.z+b.nz*w;
      posts.push([x,.55,z,a.heading,.20,1.10,.2]);
      rails.push([(x+xx)/2,.93,(z+zz)/2,a.heading,.18,.18,Math.hypot(xx-x,zz-z)+.14]);
      if(i%10===0)leds.push([x,1.12,z,a.heading,.34,.18,.24]);
      if(i%10===0){
        const h=4+random()*10, w2=w+s*(9+random()*26),px=a.x+a.nx*w2,pz=a.z+a.nz*w2;
        if(data.every(k=>(k.x-px)**2+(k.z-pz)**2>21**2)){
          pines.push([px,h*.59,pz,random()*6,h*.34,h,h*.34]);trunks.push([px,h*.16,pz,0,.39,h*.34,.39]);
        }
      }
      if(i%15===0)rocks.push([x+a.nx*s*9,.8,z+a.nz*s*9,random()*6,2+random()*3,1+random()*2,2+random()*3]);
    }
  }
  for(let i=0;i<29;i++){
    const a=i/29*Math.PI*2,r=230+random()*88,h=53+random()*67;
    mountains.push([75+Math.cos(a)*r,h*.32,43+Math.sin(a)*r,random()*Math.PI,48+random()*56,h,50+random()*72]);
  }
  instanced(scene,new T.BoxGeometry(1,1,1),std('#77848b'),posts);
  instanced(scene,new T.BoxGeometry(1,1,1),std('#49586c',{metalness:.46}),rails);
  instanced(scene,new T.BoxGeometry(1,1,1),glow('#7dd8ff'),leds);
  instanced(scene,new T.ConeGeometry(1,1,5),std('#293f43',{flatShading:true}),pines);
  instanced(scene,new T.CylinderGeometry(.52,.65,1,5),std('#443b3b'),trunks);
  instanced(scene,new T.DodecahedronGeometry(1,0),std('#50565c',{flatShading:true}),rocks);
  instanced(scene,new T.ConeGeometry(1,1,5),std('#515b70',{flatShading:true}),mountains);
  const player=new T.Group(),rival=new T.Group();scene.add(player,rival);player.add(carShadow());rival.add(carShadow());
  const carReady=new GLTFLoader().loadAsync('/race/apex.glb').then(({scene:model})=>{
    const rivalModel=model.clone(true);
    const teal=new Map();
    rivalModel.traverse(o=>{
      if(o.isMesh&&o.material.name.startsWith('Saffron enamel')){
        if(!teal.has(o.material)){
          const copy=o.material.clone();copy.color.set('#1593b7');teal.set(o.material,copy);
        }
        o.material=teal.get(o.material);
      }
    });
    player.add(model);rival.add(rivalModel);
  });
  let width=0,height=0;
  function resize(){
    const w=canvas.clientWidth||1,h=canvas.clientHeight||1;
    if(w===width&&h===height)return;
    width=w;height=h;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  }
  function dispose(){
    const geos=new Set(),mats=new Set(),tex=new Set();
    scene.traverse(o=>{if(o.geometry)geos.add(o.geometry);if(o.material)for(const m of [o.material].flat())mats.add(m);});
    for(const g of geos)g.dispose();
    for(const m of mats){for(const v of Object.values(m))if(v?.isTexture)tex.add(v);m.dispose();}
    for(const t of tex)t.dispose();
    renderer.dispose();
  }
  return {scene,renderer,camera,player,rival,carReady,resize,dispose};
}
