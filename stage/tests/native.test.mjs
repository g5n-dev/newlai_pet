import test from "node:test";
import assert from "node:assert/strict";
import {PETS,MOVES,MOVE} from "../src/program.js";
import {score,drag,directions,slots,phases} from "../native/score.mjs";
import {cuts,closedEdge} from "../native/registrations.js";

test("原图角色绑定一对一，眼斑、角和闭眼轮廓不混用",()=>{
  assert.deepEqual(Object.keys(cuts),PETS.map(p=>p.id));
  for(const pet of PETS){
    const r=cuts[pet.id];
    for(const line of [r.jaw,r.belly,closedEdge.get(r)]){
      assert.ok(line.every((pt,i)=>i===0||pt[0]>line[i-1][0]));
    }
    assert.ok(r.leg[3]<r.leg[4]&&r.leg[4]<=208);
  }
});
test("33 段完整时间轴，入口、循环和落拍可复现",()=>{
  const {frames,tracks,durationMs}=score();
  assert.deepEqual(tracks.map(t=>t.id),MOVES.map(m=>m.id));
  assert.equal(durationMs,94745);
  assert.equal(frames.length,916);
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
      assert.equal(t.bars,4);
      assert.equal((t.dive??t.end)-t.start,4*Math.round(240000/t.bpm));
      assert.ok(clip.filter(f=>!f.original).at(-1).bar>3.9);
      if(t.id==="shoulder") for(const beat of [.5,1.5,2.5,3.5])
        assert.ok(clip.some(f=>f.bar*4===beat));
    }
    if(t.dive!==null){
      assert.deepEqual(clip.slice(-6).map(f=>f.original),[0,1,2,3,1,4].map(c=>[4,c]));
    }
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
