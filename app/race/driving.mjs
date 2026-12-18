import { CatmullRomCurve3, Vector3 } from 'three';
export const halfRoad=8.2, samples=600, laps=2;
export const points=[[0,60],[0,3],[4,-56],[39,-98],[115,-104],[178,-74],[207,-20],[190,33],[143,53],[106,83],[93,150],[38,183],[-19,168],[-29,115]];
const track=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)),true,'centripetal');
track.arcLengthDivisions=2500;
export const trackLength=track.getLength();
export const wrap=(i,n=samples)=>((i%n)+n)%n;
export const clamp=(value,lo,hi)=>Math.min(hi,Math.max(lo,value));
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const heading=(tx,tz)=>Math.atan2(-tx,-tz);
export const data=Array.from({length:samples},(_,i)=>{
  const p=track.getPointAt(i/samples), t=track.getTangentAt(i/samples);
  return {x:p.x,z:p.z,tx:t.x,tz:t.z,nx:-t.z,nz:t.x,heading:heading(t.x,t.z)};
});
export function position(index,lane=0){
  const i=Math.floor(index), k=index-i,a=data[wrap(i)], b=data[wrap(i+1)];
  return {x:a.x+(b.x-a.x)*k+lane*a.nx,z:a.z+(b.z-a.z)*k+lane*a.nz,heading:a.heading};
}
export function nearest(x,z,i){
  let at=i,d=Infinity;
  for(let step=-16;step<=16;step++){
    const j=wrap(i+step),p=data[j],v=(x-p.x)**2+(z-p.z)**2;
    if(v<d){d=v;at=j;}
  }
  return {index:at,distance:Math.sqrt(d)};
}
export function createDriver(){
  const p=position(0,2.4);
  return {...p,index:0,travel:0,speed:0,elapsed:0,off:false,completed:false,bump:0,splits:[]};
}
export function recover(d){
  if(d.completed)return;
  Object.assign(d,position(d.index,0),{speed:0,off:false,bump:.25});
  d.elapsed+=2;
}
export function drive(d,input,dt){
  if(d.completed)return;
  d.elapsed+=dt;d.bump=Math.max(0,d.bump-dt);
  const gas=Number(Boolean(input.gas)), brake=Number(Boolean(input.brake));
  const turn=Number(Boolean(input.left))-Number(Boolean(input.right));
  const hand=Boolean(input.hand), max=d.off?14:50;
  if(gas)d.speed+=18*dt*(1-.56*Math.max(0,d.speed)/50);
  if(brake)d.speed-=dt*(d.speed>1?28:10);
  if(hand && d.speed>0)d.speed-=Math.min(d.speed,13*dt);
  d.speed*=Math.exp(-dt*(d.off?1.10:.28)+(gas&&!d.off?.13*dt:0));
  d.speed=clamp(d.speed,-7,max);
  const steer=(.38+Math.min(Math.abs(d.speed)/10,1))*(1-.45*Math.max(0,d.speed)/50)*(hand?1.32:1);
  if(Math.abs(d.speed)>.2)d.heading+=turn*steer*Math.sign(d.speed)*dt;
  d.x-=Math.sin(d.heading)*d.speed*dt;d.z-=Math.cos(d.heading)*d.speed*dt;
  const prev=d.index;
  let hit=nearest(d.x,d.z,prev);
  d.off=hit.distance>halfRoad;
  if(hit.distance>halfRoad+4.2){
    const p=data[hit.index],side=Math.sign((d.x-p.x)*p.nx+(d.z-p.z)*p.nz)||1;
    d.x=p.x+p.nx*side*(halfRoad+3.2);d.z=p.z+p.nz*side*(halfRoad+3.2);
    d.speed*=.37;d.bump=.35;
  }
  d.index=hit.index;
  const delta=wrap(d.index-prev+samples/2)-samples/2;
  const last=d.travel;
  // Local, ordered progress: jumping or driving the wrong way cannot score a lap.
  if(Math.abs(delta)<=8)d.travel=Math.max(-samples/2,d.travel+delta);
  for(let lap=1;lap<=laps;lap++)if(last<lap*samples&&d.travel>=lap*samples&&!d.splits[lap-1])d.splits[lap-1]=d.elapsed;
  if(d.travel>=samples*laps){d.completed=true;d.speed=0;}
}
export function formatTime(sec){
  if(sec==null||!Number.isFinite(sec))return '–:––.–––';
  const ms=Math.round(Math.max(0,sec)*1000);
  return Math.floor(ms/60000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0')+'.'+String(ms%1000).padStart(3,'0');
}
