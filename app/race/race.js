'use client';
import { useEffect, useRef, useState } from 'react';
import { Vector3, MathUtils } from 'three';
import { makeWorld } from './world';
import { angleDiff, clamp, createDriver, data, drive, formatTime, laps, position, recover, samples, trackLength } from './driving.mjs';

const keys={KeyW:'gas',ArrowUp:'gas',KeyS:'brake',ArrowDown:'brake',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',Space:'hand'};
const mini=({x,z})=>[9+(x+34)*.59,7+(z+110)*.40];
const line=[...data.filter((_,i)=>i%6===0),data[0]].map(p=>mini(p).join(',')).join(' ');
const voidHud={ speed:0,elapsed:0,travel:0,rival:0,status:'loading',start:3,index:0,best:null,off:false,bump:0,splits:[],won:false };
const BEST='apex-night-circuit-best-v1';

export default function Race(){
  const canvas=useRef(null), controller=useRef(null), touch=useRef(new Map());
  const [hud,setHud]=useState(voidHud),[cameraName,setCameraName]=useState('CHASE');
  useEffect(()=>{
    let world;
    try{world=makeWorld(canvas.current);}
    catch { setHud({...voidHud,status:'error',error:'Máy này chưa mở được WebGL 2. Thử Chrome hoặc bật tăng tốc phần cứng.'});return; }
    const {renderer,scene,camera,player,rival,resize,carReady,dispose}=world;
    let alive=true,raf=0,driver=createDriver(),status='loading',count=3,ai=-5,aiDone=false,last=0,shown=0,acc=0,camMode=0,camReady=false,best=null;
    const pressed=new Set(), glance=new Vector3(), look=new Vector3(), camTarget=new Vector3();
    try{const val=Number(localStorage.getItem(BEST));if(val>0&&Number.isFinite(val))best=val;}catch{}
    const publish=()=>{if(alive)setHud({ speed:Math.round(Math.abs(driver.speed)*3.6),elapsed:driver.elapsed,travel:driver.travel,rival:ai,status,start:count,index:driver.index,best,off:driver.off,bump:driver.bump,splits:driver.splits.slice(),won:driver.completed&&!aiDone });};
    function start(){
      if(!['ready','done','paused'].includes(status))return;
      driver=createDriver();status='count';count=3;ai=-5;aiDone=false;acc=0;camReady=false;publish();
    }
    function pause(){
      if(status==='go'){status='paused';pressed.clear();touch.current.clear();}
      else if(status==='paused')status='go';
      publish();
    }
    function reset(){
      if(status==='go'){recover(driver);camReady=false;publish();}
    }
    function toggleCamera(){camMode=(camMode+1)%2;setCameraName(camMode?'HOOD':'CHASE');camReady=false;}
    controller.current={start,pause,reset,toggleCamera};
    const keydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.target instanceof HTMLAnchorElement)return;
      if(keys[e.code]&&['go','count'].includes(status)){e.preventDefault();pressed.add(e.code);}
      if(e.repeat)return;
      if(e.code==='Escape'||e.code==='KeyP')pause();
      if(e.code==='KeyR')reset();
      if(e.code==='KeyC')toggleCamera();
      if(e.code==='Enter'&&e.target===document.body&&['ready','done'].includes(status))start();
    };
    const keyup=e=>pressed.delete(e.code);
    const blur=()=>{pressed.clear();touch.current.clear();if(status==='go'){status='paused';publish();}};
    const visibility=()=>{if(document.hidden)blur();};
    const contextLost=e=>{e.preventDefault();status='error';setHud({...voidHud,status:'error',error:'GPU bị ngắt kết nối. Tải lại trang để vào đường đua.'});};
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);
    window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
    const node=canvas.current;node.addEventListener('webglcontextlost',contextLost);
    carReady.then(()=>{if(alive&&status==='loading'){status='ready';publish();}},()=>{
      if(alive){status='error';setHud({...voidHud,status:'error',error:'Không tải được model Blender. Thử tải lại trang.'});}
    });
    function frame(now){
      if(!alive)return;
      const dt=last?Math.min(.12,(now-last)/1000):0;last=now;
      if(status==='count'){
        count=Math.max(0,count-dt);
        if(!count){status="go";publish();}
      }else if(status==='go'){
        acc+=dt;
        const input={};for(const k of pressed)input[keys[k]]=true;for(const k of touch.current.values())input[k]=true;
        while(acc>=1/120&&!driver.completed){
          drive(driver,input,1/120);acc-=1/120;
          if(!aiDone){
            const da=1/120, base=Math.min(1,driver.elapsed/3), bend=Math.abs(angleDiff(data[(Math.floor(ai)+samples+8)%samples].heading,data[(Math.floor(ai)+samples)%samples].heading));
            ai+=da*samples/trackLength*(28-8*clamp(bend*2.7,0,1))*base;
            if(ai>=laps*samples){ai=laps*samples;aiDone=true;}
          }
        }
        if(driver.completed){
          status='done';if(!best||driver.elapsed<best){best=driver.elapsed;try{localStorage.setItem(BEST,String(best));}catch{}}
          touch.current.clear();pressed.clear();publish();
        }
      }
      if(now-shown>=90&&status!=='error'){publish();shown=now;}
      if(status!=='error'){
        resize();
        const t=position(ai,-2.9), fx=-Math.sin(driver.heading),fz=-Math.cos(driver.heading);
        player.position.set(driver.x,0,driver.z);player.rotation.y=driver.heading;
        rival.position.set(t.x,0,t.z);rival.rotation.y=t.heading;
        const d=camMode?-1.35:10.6+Math.max(0,driver.speed)*.058;
        camTarget.set(driver.x-fx*d,camMode?1.45:5.65,driver.z-fz*d);
        look.set(driver.x+fx*(camMode?12:10),camMode?.93:1.1,driver.z+fz*(camMode?12:10));
        if(!camReady){camera.position.copy(camTarget);glance.copy(look);camReady=true;}
        else{const smooth=1-Math.exp(-dt*7); camera.position.lerp(camTarget,smooth);glance.lerp(look,smooth);}
        camera.fov=MathUtils.lerp(camera.fov,(camMode?68:58)+Math.max(0,driver.speed)*.14,1-Math.exp(-dt*3));camera.updateProjectionMatrix();
        if(driver.bump>0&&status==='go')camera.position.y+=Math.sin(now*.07)*driver.bump*.36;
        camera.lookAt(glance);renderer.render(scene,camera);
      }
      raf=requestAnimationFrame(frame);
    }
    raf=requestAnimationFrame(frame);
    return ()=>{alive=false;cancelAnimationFrame(raf);node.removeEventListener('webglcontextlost',contextLost);window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);dispose();controller.current=null;};
  },[]);
  const lap=clamp(Math.floor(hud.travel/samples)+1,1,laps), progress=clamp(hud.travel/(samples*laps)*100,0,100);
  const [px,py]=mini(data[hud.index]), [rx,ry]=mini(position(hud.rival,-2.9));
  const press=(name)=>e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);touch.current.set(e.pointerId,name);};
  const release=e=>touch.current.delete(e.pointerId);
  function touchButton(name,label,title){return <button type="button" aria-label={title} onPointerDown={press(name)} onPointerUp={release} onLostPointerCapture={release} onPointerCancel={release}>{label}</button>;}
  return <main className="apex">
    <header className="apex-head"><a href="/" className="apex-back">← LỚP.</a><div className="apex-brand">APEX<span>//</span>CIRCUIT</div><span className="apex-edition">01 / NIGHT RUN</span></header>
    <section className="apex-stage" aria-label="Đường đua 3D">
      <canvas ref={canvas} className="apex-canvas" aria-label="Đường đua và xe 3D"/>
      <div className="apex-hud">
        <div className="apex-clock"><div className="apex-label">VÒNG <strong>{lap}/{laps}</strong> <span>·</span> HẠNG <strong>{hud.travel>=hud.rival?'1':'2'}/2</strong></div><output aria-label="Thời gian đua">{formatTime(hud.elapsed)}</output><div className="apex-progress"><i style={{width:progress+'%'}}/></div></div>
        <div className="apex-tools"><button onClick={()=>controller.current?.toggleCamera()} title="C: đổi góc nhìn">{cameraName}</button>{['go','paused'].includes(hud.status)&&<button aria-label={hud.status==='paused'?'Tiếp tục':'Tạm dừng'} onClick={()=>controller.current?.pause()}>{hud.status==='paused'?'▶':'Ⅱ'}</button>}</div>
      </div>
      <div className="apex-map"><svg viewBox="0 0 164 132" aria-label="Sơ đồ đường đua"><polyline points={line} fill="none" stroke="#617785" strokeWidth="4" strokeLinejoin="round"/><polyline points={line} fill="none" stroke="#0b161e" strokeWidth="1.4"/><circle cx={rx} cy={ry} r="3.2" fill="#75edff"/><circle cx={px} cy={py} r="4.2" fill="#ffbf5e"/></svg></div>
      <div className="apex-speed"><span aria-label="Tốc độ">{String(hud.speed).padStart(3,'0')}</span><span>KM/H</span>{hud.off&&<b>GRAVEL</b>}</div>
      {hud.status==='count'&&<div className="apex-count" aria-live="polite">{Math.ceil(hud.start)}</div>}
      {hud.status==='go'&&hud.elapsed<.7&&<div className="apex-count">GO</div>}
      {['go','count'].includes(hud.status)&&<div className="apex-touch"><div>{touchButton('left','◀','Lái trái')}{touchButton('right','▶','Lái phải')}</div><div>{touchButton('brake','PHANH','Phanh')}{touchButton('gas','GA','Tăng tốc')}</div></div>}
      {(hud.status==='ready'||hud.status==='loading'||hud.status==='error'||hud.status==='done'||hud.status==='paused')&&<div className="apex-overlay">
        <div className="apex-card">
          <div className="apex-label"><i/>{hud.status==='done'?'FINISH / KẾT QUẢ':'G A U A S   M O T O R S P O R T'}</div>
          <h1>{hud.status==='paused'?'Tạm dừng':hud.status==='done'?(hud.won?'Về nhất.':'Về đích.'):'NIGHT'}{!['paused','done'].includes(hud.status)&&<em> CIRCUIT.</em>}</h1>
          {hud.status==='done'?<><p>Thành tích <strong>{formatTime(hud.elapsed)}</strong> · Kỷ lục <strong>{formatTime(hud.best)}</strong></p><p>Vòng 1: {formatTime(hud.splits[0])} · Vòng 2: {formatTime(hud.splits[1]-hud.splits[0])}</p></>
          :hud.status==='error'?<p role="alert">{hud.error}</p>:hud.status==='paused'?<p>Đồng hồ đã dừng.</p>:<p>{laps} vòng đèo · 1 xe đối thủ · {Math.round(trackLength)} m/vòng</p>}
          {hud.status==='loading'?<button disabled>Đang nạp model…</button>
          :hud.status==='error'?<button onClick={()=>window.location.reload()}>Tải lại</button>
          :hud.status==='paused'?<><button onClick={()=>controller.current?.pause()}>Tiếp tục <span>→</span></button><button className="apex-alt" onClick={()=>controller.current?.start()}>Đua lại</button></>
          :<button onClick={()=>controller.current?.start()}>{hud.status==='done'?'Đua lại':'Vào đường đua'} <span>→</span></button>}
          {hud.best&&hud.status==='ready'&&<p className="apex-best">Kỷ lục của mày: {formatTime(hud.best)}</p>}
        </div>
      </div>}
    </section>
    <footer className="apex-footer"><div className="apex-keys"><span><kbd>WASD</kbd> / <kbd>↑ ↓ ← →</kbd> Lái</span><span><kbd>Space</kbd> Phanh tay</span><span><kbd>R</kbd> Cứu hộ (+2s)</span><span><kbd>C</kbd> Camera</span></div><button type="button" onClick={()=>controller.current?.reset()} disabled={hud.status!=='go'}>Đặt xe lại</button><span className="apex-edition">BLENDER CAR / 01</span></footer>
  </main>;
}
