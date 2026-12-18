import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { angleDiff, createDriver, drive, formatTime, heading, laps, nearest, position, recover, samples } from '../app/race/driving.mjs';

test('Blender asset is self-contained and includes body, glass and tyres',()=>{
  const glb=readFileSync(new URL('../public/race/apex.glb',import.meta.url));
  assert.equal(glb.toString('utf8',0,4),'glTF');
  assert.equal(glb.readUInt32LE(4),2);assert.equal(glb.readUInt32LE(8),glb.length);
  const end=20+glb.readUInt32LE(12),doc=JSON.parse(glb.toString('utf8',20,end));
  assert.ok(doc.nodes.some(n=>n.name?.includes('Wedge body')));
  assert.ok(doc.materials.some(x=>x.name?.includes('Rubber')));
  assert.ok(doc.materials.some(x=>x.name?.includes('Smoked indigo')));
  assert.ok(doc.buffers.every(x=>!x.uri));
});
test('drive both laps in order and record split times',()=>{
  const d=createDriver(), step=1/120;
  for(let i=0;i<120*130&&!d.completed;i++){
    const t=position(d.index+7,1.4);
    const a=angleDiff(heading(t.x-d.x,t.z-d.z),d.heading);
    const input={left:a>.015,right:a<-.015,gas:d.speed<26,brake:d.speed>29};
    drive(d,input,step);
  }
  assert.equal(d.completed,true,JSON.stringify(d));
  assert.equal(d.splits.length,laps);
  assert.ok(d.splits[0]>0&&d.splits[1]>d.splits[0]);
  assert.ok(d.travel>=samples*laps);
  assert.equal(d.speed,0);
});
test('reversing and respawning do not score laps',()=>{
  const d=createDriver();
  for(let i=0;i<260;i++)drive(d,{brake:true},1/120);
  assert.ok(d.travel<0);
  const last=d.elapsed, progress=d.travel;
  recover(d);
  assert.equal(d.elapsed,last+2);assert.equal(d.travel,progress);
  assert.equal(d.speed,0);assert.equal(d.splits.length,0);
  assert.ok(nearest(d.x,d.z,d.index).distance<.1);
  assert.equal(formatTime(61.234),'1:01.234');
});
