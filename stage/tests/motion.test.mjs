import test from "node:test";
import assert from "node:assert/strict";
import {Texture,Vector3} from "three";
import {PETS,MOVE,MOVES,HIGHLIGHTS,SECTIONS} from "../src/program.js";
import {ORIGINALS,frameCell} from "../src/originals.js";
import {advance,cameraCue} from "../src/player.js";
import {pose,reach} from "../src/choreography.js";
import {Rig,hinge} from "../src/rig.js";
import {readFileSync} from "node:fs";

const catalog=JSON.parse(readFileSync(new URL("../../gallery/collection.json",import.meta.url)));
const numbers=x=>typeof x==="number" ? [x] :
  typeof x==="object" && x!==null ? Object.values(x).flatMap(numbers) : [];
const near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`);

test("七个角色与图鉴顺序一致，33 支舞各有动作",()=>{
  assert.equal(PETS.length,7);
  assert.deepEqual(PETS.map(p=>["niulai-"+p.id+"-v2",p.name]),catalog.map(p=>[p.sourceId,p.name]));
  assert.equal(MOVE.size,33);
  assert.equal(new Set(MOVES.map(m=>m.name)).size,MOVE.size);
  assert.deepEqual([0,1,2,3].map(i=>MOVES.filter(m=>m.category===i).length),[2,10,13,8]);
  assert.equal(new Set(HIGHLIGHTS).size,11);
  assert.ok(HIGHLIGHTS.every(id=>MOVE.has(id)));
  const signatures=new Set();
  for(const {id,bpm} of MOVES) {
    assert.ok(bpm>0);
    const frames=Array.from({length:16},(_,i)=>{
      const {arms,feet,dip,yaw,sway}=pose(id,i/16);
      return JSON.stringify([arms,feet,dip,yaw,sway]);
    });
    assert.ok(new Set(frames).size>2,id);
    signatures.add(frames.join("|"));
  }
  assert.equal(signatures.size,MOVE.size);
});

test("231 种组合的完整循环、扑屏衔接和关节均有效",()=>{
  const rig=new Rig(true);
  rig.detail=.48;
  for(const pet of PETS) for(const {id,bars} of MOVES) {
    rig.bind(pet.id,new Texture());
    const body=t=>pose(id,t,pet.id);
    const first=body(.125);
    assert.deepEqual(first,body(bars+.125));
    assert.deepEqual(first,body(.125-bars));
    assert.deepEqual(first,reach(body(.125),0));
    assert.deepEqual(first,reach(body(.125),1));
    for(let i=0;i<16*bars;i++) {
      const movement=reach(body((i-1)/16),i%3===0?(i%16)/16:0);
      assert.equal(movement.arms.length,2);
      assert.equal(movement.feet.length,2);
      assert.ok(numbers(movement).every(Number.isFinite));
      const marks=rig.pose(movement,id,i/10);
      assert.ok(rig.n>1000 && rig.i>4000);
      if(i===0) for(const data of [rig.position,rig.source,rig.tone])
        assert.ok(data.array.subarray(0,rig.n*data.itemSize).every(Number.isFinite));
      assert.ok(numbers(marks).every(Number.isFinite));
    }
  }
});

test("推山舞在地面运球四次，交叉换手、双手收球、出手后左右顶肩",()=>{
  const rig=new Rig(true);
  rig.detail=.48;
  for(const pet of PETS) {
    rig.bind(pet.id,new Texture());
    const sample=b=>pose("shoulder",b/4,pet.id);
    const contacts=[];
    for(let j=0;j<=16*32;j++) {
      const b=j/32, p=sample(b);
      if(!p.ball) continue;
      const {y,radius,squash,scale}=p.ball;
      const floor=y-radius*(1-squash)*scale;
      assert.ok(floor>=-1e-8);
      if(floor<1e-7) contacts.push(b);
      const {hands,ball,arms}=rig.pose(p,"shoulder",0);
      for(const wrist of hands) assert.ok(wrist.distanceTo(ball)/52>=radius*scale+.095,pet.id+" "+b);
      for(const a of arms) assert.ok(a.wrist.distanceTo(a.start)<51,pet.id+" overreach "+b);
    }
    assert.deepEqual(contacts,[.5,1.5,2.5,3.5]);
    for(const [b,index] of [[0,1],[1,1],[2,0],[3,1],[4,0],[4,1]]) {
      const p=sample(b);
      const {hands,ball}=rig.pose(p,"shoulder",0);
      near(hands[index].distanceTo(ball)/52,p.ball.radius+.105,.003);
    }
    assert.ok(sample(5.6).ball.y>2.5 && sample(5).y>0);
    assert.equal(sample(8).ball,null);
    assert.ok(sample(8).yaw<-.7 && sample(11).yaw>.7);
    assert.ok([8,9,11].every(b=>Math.abs(sample(b).yaw)<.9));
    assert.ok(sample(14).arms.every(h=>h.z>.9 && h.grip==="spread"));
    assert.equal(reach(sample(1),.5).ball.scale,0);
  }
});

test("七只小牛的闪光贴住睁开的眼角，暂停、回放和反向拖动不会提前亮",()=>{
  const rig=new Rig(true);
  for(const {id} of PETS) {
    rig.bind(id,new Texture());
    const at=beat=>rig.pose(pose("love-options",beat/4,id),"love-options",beat*60/123);
    for(const [peak,side] of [[7,1],[15,-1]]) {
      const {glint,head}=at(peak+.14);
      assert.equal(glint.side,side);
      assert.ok(glint.age>=0 && glint.age<.01);
      assert.ok(side*(glint.corner.x-head.x)>8);
      assert.ok(Math.abs(glint.corner.y-head.y)<14);
      assert.equal(at(peak).glint,undefined);
      assert.equal(at(peak+.12).glint,undefined);
      assert.equal(at(peak+.90).glint,undefined);
      assert.deepEqual(at(peak+.14).glint,glint);
    }
  }
});

test("先伸的手保持平直，另一只手从外侧分三拍往回收，换边后动作镜像",()=>{
  const rig=new Rig(true);
  for(const {id} of PETS) {
    rig.bind(id,new Texture());
    const move=b=>pose("love-options",b/4,id);
    const at=b=>rig.pose(move(b),"love-options",b*60/123);
    for(const start of [0,8]) {
      const d=start===0?-1:1,lead=(d+1)/2;
      let last=d*at(start+1.25).trace.target.x;
      assert.ok(last>20);
      for(let i=8;i<=38;i++) {
        const {trace,hands,arms}=at(start+i/8);
        const reach=d*(trace.end.x-trace.start.x);
        assert.ok(reach>22 && reach<36);
        assert.equal(trace.end,hands[lead]);
        assert.ok(arms[lead].extended);
        assert.ok(trace.end.y>=trace.start.y && trace.end.y<trace.start.y+2);
        near(trace.elbow.distanceTo(trace.start.clone().lerp(trace.end,.5)),0);
      }
      for(const beat of [2,3,4]) {
        const b=start+beat, down=at(b), up=at(b-.45);
        const {target}=down.trace;
        assert.ok(last-d*target.x>7);
        last=d*target.x;
        assert.ok(up.trace.target.y-target.y>3);
        assert.ok(up.head.y-down.head.y>1 && up.head.y-down.head.y<3);
        const p=move(b),before=move(b-.45);
        assert.ok(Math.abs(p.tilt)<.1 && Math.abs(p.hike)>.05 && p.chest>.04);
        assert.ok(p.feet.every(f=>f.lift===0));
        const toe=beat===3?1-lead:lead;
        assert.ok(before.feet[toe].lift>.04 && before.feet[toe].lift<.06);
        assert.equal(before.feet[1-toe].lift,0);
      }
      assert.ok(last<0);
    }
  }
});

test("Love Options 的十个八拍各有独立手势和步法",()=>{
  const at=b=>pose("love-options",b/4);
  assert.equal(MOVE.get("love-options").bpm,123);
  assert.equal(MOVE.get("love-options").bars,20);
  assert.equal(SECTIONS["love-options"].length,10);
  const parts=SECTIONS["love-options"].map((_,i)=>Array.from({length:32},(_,j)=>at(i*8+j/4)));
  for(const key of ["arms","feet"]) {
    const poses=parts.map(part=>part.map(p=>JSON.stringify(p[key])));
    assert.equal(new Set(poses.map(a=>a.join("|"))).size,10);
    assert.ok(poses.every(a=>new Set(a).size>=12));
  }
  assert.ok(at(18).hip*at(20).hip<0);
  assert.ok(at(18).arms[0].roll*at(19).arms[0].roll<0);
  assert.ok(at(32).arms[0].y>.75 && at(32).arms[1].y<0);
  assert.ok(at(35).arms[0].y<.8 && at(35).arms[0].y>.5);
  assert.equal(at(37).arms[0].grip,"point");
  assert.equal(at(39).arms[1].grip,"point");
  assert.ok(at(41).dip>at(40).dip+.04 && at(43).dip>at(44).dip+.04);
  assert.ok(at(57).yaw*at(61).yaw<0);
  assert.ok(at(75).arms.every(h=>Math.abs(h.x)<.34));
  assert.ok(at(76.5).arms.every(h=>Math.abs(h.x)>.7));
  assert.deepEqual(at(80),at(0));
});

test("串烧按实际小节数切换，自动特写保留点臂、投篮和脚步",()=>{
  for(const id of ["shoulder","love-options"]) {
    const {bars,bpm}=MOVE.get(id);
    assert.equal(bars,id==="love-options"?20:4);
    assert.ok(HIGHLIGHTS.includes(id));
    const s={paused:false,mix:true,bar:0,time:0,id,rate:1};
    assert.equal(advance(s,240*bars/bpm-.01),false);
    assert.equal(advance(s,.02),true);
    const cues=Array.from({length:20*bars},(_,j)=>cameraCue(id,j/20));
    assert.ok(cues.every(c=>c.pounce===0) && cues.some(c=>c.lift>.5));
    assert.ok(cues.slice(0,id==="shoulder"?32:26).every(c=>c.lift===0));
  }
});

test("肘部解算保持两节臂长，转脚时真正的蹄底接触地面",()=>{
  const a=new Vector3(0,0,0), b=new Vector3(0,.65,0), pole=new Vector3(1,0,.3);
  const elbow=hinge(a,b,pole,.4);
  near(elbow.distanceTo(a),.4);near(elbow.distanceTo(b),.4);
  const rig=new Rig();
  for(const pet of PETS) {
    rig.bind(pet.id,new Texture());
    for(const id of ["kemu3","shuffle","butterfly","crab","flower","love-options","shoulder"]) {
      for(const bar of [.07,.226,.42,.55,.72,.88]) {
        const movement=pose(id,bar,pet.id);
        const {feet}=rig.pose(movement,id,bar);
        for(const k of [0,1]) near(feet[k].y,movement.feet[k].lift*58);
        let low=Infinity;
        for(let i=0;i<rig.n;i++) low=Math.min(low,rig.position.getY(i));
        near(low,Math.min(...feet.map(v=>v.y)),.25);
      }
    }
  }
});

test("原画使用 57 个正确动作格和 16 个连续方向格",()=>{
  const frames=new Set();
  for (const track of ORIGINALS) {
    let t=0;
    for (let i=0;i<track.durations.length;i++) {
      const duration=track.durations[i];
      const cell=frameCell(track,(t+duration/2)/track.length);
      assert.deepEqual(cell,[i%8,track.row+Math.floor(i/8)]);
      frames.add(cell.join());
      t+=duration;
    }
    assert.deepEqual(frameCell(track,1),[0,track.row]);
  }
  assert.equal(frames.size,73);
  assert.ok(!frames.has("6,8") && !frames.has("7,8"));
  assert.ok(frames.has("7,10"));
});

test("暂停冻结时钟，串烧在各自的动作库中循环并保留余拍",()=>{
  for(const list of [MOVES,ORIGINALS]) {
    const state={paused:true,mix:true,bar:0,time:0,id:list[0].id,rate:1.5};
    const before={...state};
    assert.equal(advance(state,.08),false);
    assert.deepEqual(state,before);
    state.paused=false;
    let elapsed=0;
    const duration=m=>m.length ? m.length/1000 : 240/m.bpm;
    for(let i=0;i<list.length;i++) {
      assert.equal(state.id,list[i].id);
      const remaining=(Math.max(3,list[i].bars||1)-state.bar)*duration(list[i]);
      elapsed+=remaining+.015;
      assert.equal(advance(state,(remaining+.015)/state.rate),true);
      near(state.time,elapsed);
      near(state.bar*duration(list[(i+1)%list.length]),.015);
    }
    assert.equal(state.id,list[0].id);
  }
});
