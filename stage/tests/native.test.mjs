import test from "node:test";
import assert from "node:assert/strict";
import {PETS,MOVES,MOVE} from "../src/program.js";
import {score,drag,directions,slots,phases} from "../native/score.mjs";
import {cuts,closedEdge} from "../src/registrations.js";
import {sprays,closingHearts} from "../src/lights.js";
import {eyeFrame} from "../src/blink.js";
import {pose} from "../src/choreography.js";

test("原图角色绑定一对一，眼斑、角和闭眼轮廓不混用",()=>{
  assert.deepEqual(Object.keys(cuts),PETS.map(p=>p.id));
  for(const pet of PETS){
    const r=cuts[pet.id];
    assert.ok(r.eyes[0][0]<r.face[0] && r.eyes[1][0]>r.face[0]);
    for(const line of [r.jaw,r.belly,closedEdge.get(r)]){
      assert.ok(line.every((pt,i)=>i===0||pt[0]>line[i-1][0]));
    }
    assert.ok(r.leg[3]<r.leg[4]&&r.leg[4]<=208);
  }
});
test("电眼只在睁眼第一帧起亮，换边后星光跟着换侧",()=>{
  const {frames}=score();
  for(const id of ["love-options","shoulder"]) {
    const eyes=frames.filter(f=>f.id===id && !f.original)
      .map(f=>eyeFrame(pose(id,f.bar),id,f.at/1000));
    const flashes=[];
    for(const [k,eye] of eyes.entries()) {
      const prev=eyes[k-1];
      if(eye.closed) assert.equal(eye.side,undefined);
      if(!eye.closed && prev?.closed) {
        assert.ok(eye.age>=0 && eye.age<.11);
        flashes.push(eye.side);
      }
      if(eye.side && !prev?.closed) {
        assert.equal(eye.side,prev?.side);
        assert.ok(eye.age>prev.age);
      }
    }
    assert.deepEqual(flashes,Array.from({length:id==="love-options"?10:2},(_,i)=>i%2?-1:1));
  }
  const held=pose("sad",0);
  assert.deepEqual(eyeFrame(held,"sad",3.6),{closed:true});
});
test("保留原有 33 支舞的顺序，Love Options 只播放一次 80 拍",()=>{
  const {tracks}=score();
  const order=[
    "kemu3","flower","qinghai","xian","electric","sad","farewell","happy",
    "caucasus","tipsy","laser","shadow","shoulder","love-options","seaweed",
    "horse","shuffle","butterfly","shimmy","leek","crab","chick","axe","cement",
    "island","rely","xuka","daze","shrimp","taxi","flat","jiatong","guoma",
  ];
  assert.deepEqual(tracks.map(t=>t.id),order);
  assert.equal(tracks.filter(t=>t.name.startsWith("Love Options")).length,1);
  const song=tracks[13];
  assert.deepEqual([song.start,song.end,song.bars],[42565,81585,20]);
  for(const [i,t] of tracks.slice(0,-1).entries()) {
    assert.equal(t.end,tracks[i+1].start);
    assert.equal(t.endFrame,tracks[i+1].first);
  }
});

test("33 段完整时间轴，入口、循环和落拍可复现",()=>{
  const {frames,tracks,durationMs}=score();
  assert.deepEqual(tracks.map(t=>t.id),MOVES.map(m=>m.id));
  assert.equal(durationMs,125961);
  assert.equal(frames.length,1252);
  assert.deepEqual(frames[0].original,[0,0]);
  let clock=0;
  for(const f of frames){assert.equal(f.at,clock);assert.ok(f.ms>40);clock+=f.ms}
  assert.equal(clock,durationMs);
  for(const t of tracks){
    const clip=frames.slice(t.first,t.endFrame);
    assert.ok(clip.length>=8);
    assert.ok(clip.every(f=>f.id===t.id));
    assert.equal(clip[0].at,t.start);
    assert.equal(clip.at(-1).at+clip.at(-1).ms,t.end);
    if(t.id==="shoulder" || t.id==="love-options") {
      assert.equal(t.bars,t.id==="shoulder"?4:20);
      assert.equal((t.dive??t.end)-t.start,t.bars*Math.round(240000/t.bpm));
      assert.ok(clip.filter(f=>!f.original).at(-1).bar>t.bars-.1);
      if(t.id==="shoulder") for(const beat of [.5,1.5,2.5,3.5])
        assert.ok(clip.some(f=>f.bar*4===beat));
      if(t.id==="love-options") {
        assert.equal(clip.length,416);
        for(const beat of [2,3,4,10,11,12]) {
          for(const time of [beat-.5,beat,beat+.5]) assert.ok(clip.some(f=>f.bar*4===time));
        }
      }
    }
    if(t.dive!==null){
      assert.deepEqual(clip.slice(-6).map(f=>f.original),[0,1,2,3,1,4].map(c=>[4,c]));
    }
  }
});
test("撒花随伸手换边，合手时出现爱心，第二轮仍落在同一拍",()=>{
  const {bars}=MOVE.get("love-options");
  for(const [i,cue] of sprays.entries()) {
    assert.ok(i===0 || sprays[i-1].beat<cue.beat);
    assert.ok(cue.beat>=0 && cue.duration>0 && cue.beat+cue.duration<=4*bars);
    assert.ok([-1,0,1].includes(cue.side));
  }
  for(const beat of [2,3,4]) {
    assert.equal(sprays.find(s=>s.beat===beat)?.side,-1);
    assert.equal(sprays.find(s=>s.beat===beat+8)?.side,1);
  }
  for(const loop of [0,bars,2*bars]) {
    assert.deepEqual(sprays.filter(s=>closingHearts(loop+s.beat/4)).map(s=>s.beat),[74,76.5]);
  }
});
test("摇花手、科目三、扑屏全用原件，工作和悬停保留原姿势",()=>{
  const {frames}=score();
  for(const [name,row] of [["flower",7],["kemu3",8]]){
    const seq=frames.filter(f=>f.id===name && !f.pounce && f.original?.[0]!==4);
    assert.ok(seq.every(f=>f.original[0]===row));
    assert.equal(new Set(seq.map(f=>f.original[1])).size,6);
  }
  assert.deepEqual(phases[7],[0,1,3,4]);
  assert.deepEqual(phases[4],[0,1,2,4]);
});
test("v3 的 17 行和 8 个拖动方向",()=>{
  assert.deepEqual(slots,[4,4,4,4,4,4,4,4,4,8,8,4,4,4,4,4,4]);
  assert.deepEqual([...directions.values()].sort((a,b)=>a-b),Array.from({length:8},(_,k)=>45*k));
  assert.deepEqual([...drag.keys()],[11,12,13,14,15,16]);
  for(const [id,keys] of drag.values()) {
    assert.ok(MOVE.has(id));assert.equal(new Set(keys).size,4);
    for(const t of keys) assert.ok(t>=0&&t<MOVE.get(id).bars);
  }
  assert.ok(drag.get(15)[1].every(t=>t>1.75&&t<2.5));
});
