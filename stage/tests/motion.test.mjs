import test from "node:test";
import assert from "node:assert/strict";
import {Vector3, Vector4} from "three";
import {PETS,MOVE,MOVES,HIGHLIGHTS} from "../src/program.js";
import {ORIGINALS,frameCell} from "../src/originals.js";
import {advance,cameraCue} from "../src/player.js";
import {pose,reach} from "../src/choreography.js";
import {calf,hinge} from "../src/calf.js";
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
  const draw={
    actor:0,occluders:Array.from({length:4},()=>new Vector4()),
    piece(point,q,r){
      assert.ok(point.toArray().every(Number.isFinite));
      assert.ok(r.toArray().every(v=>v>0 && Number.isFinite(v)));
      near(q.length(),1);
    }
  };
  for(const pet of PETS) for(const {id,bars} of MOVES) {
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
      const marks=calf(draw,pet,movement,{unit:.44+.5*(i%16)/16});
      assert.ok(numbers(marks).every(Number.isFinite));
    }
  }
});

test("推山舞在地面运球四次，交叉换手、双手收球、出手后左右顶肩",()=>{
  const draw={actor:0,occluders:Array.from({length:4},()=>new Vector4()),piece(){}};
  for(const pet of PETS) {
    const sample=b=>pose("shoulder",b/4,pet.id);
    const contacts=[];
    for(let j=0;j<=16*32;j++) {
      const b=j/32, p=sample(b);
      if(!p.ball) continue;
      const {y,radius,squash,scale}=p.ball;
      const floor=y-radius*(1-squash)*scale;
      assert.ok(floor>=-1e-8);
      if(floor<1e-7) contacts.push(b);
      const {hands,ball}=calf(draw,pet,p);
      for(const wrist of hands) assert.ok(wrist.distanceTo(ball)>=radius*scale+.095,pet.id+" "+b);
    }
    assert.deepEqual(contacts,[.5,1.5,2.5,3.5]);
    for(const [b,index] of [[0,1],[1,1],[2,0],[3,1],[4,0],[4,1]]) {
      const p=sample(b);
      const {hands,ball}=calf(draw,pet,p,{x:-.8,unit:.52,heading:.14});
      near(hands[index].distanceTo(ball)/.52,p.ball.radius+.105,.003);
    }
    assert.ok(sample(5.6).ball.y>2.5 && sample(5).y>0);
    assert.equal(sample(8).ball,null);
    assert.ok(sample(8).yaw<-1 && sample(11).yaw>1);
    assert.ok(sample(14).arms.every(h=>h.z>.9 && h.grip==="spread"));
    assert.equal(reach(sample(1),.5).ball.scale,0);
  }
});

test("Love Options 先翻腕和摆胯，再比高、贴耳、左右指和胸前合手",()=>{
  const at=b=>pose("love-options",b/4);
  assert.equal(MOVE.get("love-options").bpm,123);
  assert.ok(at(1).hip*at(3).hip<0);
  assert.ok(at(0).arms[0].roll*at(1).arms[0].roll<0);
  assert.ok(at(5).arms[0].y>1.2 && at(5).arms[1].y<0);
  assert.ok(at(6.5).arms[0].y<.8 && at(6.5).arms[0].y>.5);
  assert.equal(at(8.5).arms[0].grip,"point");
  assert.equal(at(10.5).arms[1].grip,"point");
  assert.ok(at(14).arms.every(h=>Math.abs(h.x)<.2));
  assert.ok(at(15).arms.every(h=>Math.abs(h.x)>.9));
});

test("两支十六拍的舞都完整播放，自动特写保留手势和脚步",()=>{
  for(const id of ["shoulder","love-options"]) {
    assert.equal(MOVE.get(id).bars,4);
    assert.ok(HIGHLIGHTS.includes(id));
    const bars=[0,1,2,3].map(b=>pose(id,b+.25));
    assert.equal(new Set(bars.map(p=>JSON.stringify(p.arms))).size,4);
    const cues=Array.from({length:80},(_,j)=>cameraCue(id,j/20));
    assert.ok(cues.every(c=>c.pounce===0) && cues.some(c=>c.lift>.5));
    if(id==="shoulder") assert.ok(cues.slice(0,32).every(c=>c.lift===0));
  }
});

test("缩小队员时肘部和膝盖同比例，支撑蹄和舞台接触",()=>{
  const a=new Vector3(0,0,0), b=new Vector3(0,.65,0), pole=new Vector3(1,0,.3);
  const elbow=hinge(a,b,pole,.4);
  near(elbow.distanceTo(a),.4);near(elbow.distanceTo(b),.4);
  for(const pet of PETS) for(const id of ["kemu3","shuffle","butterfly","crab","flower"]) {
    const dims=unit=>{
      const points=[];
      const draw={actor:0,occluders:Array.from({length:4},()=>new Vector4()),
        piece(p,q,r){
          points.push(...p.toArray(),...r.toArray());
        }};
      calf(draw,pet,pose(id,.25,pet.id),{unit});
      return points;
    };
    const small=dims(.375),regular=dims(1);
    regular.forEach((v,i)=>near(v*.375,small[i]));
    for(const bar of [.07,.226,.42,.55,.72,.88]) {
      const movement=pose(id,bar,pet.id);
      const bottoms=[];
      const draw={actor:0,occluders:Array.from({length:4},()=>new Vector4()),
        piece(p,q,r,color){
          if(color!==pet.feet || r.z<.135) return;
          const up=new Vector3(0,1,0).applyQuaternion(q.clone().invert());
          bottoms.push(p.y-up.multiply(r).length());
        }};
      calf(draw,pet,movement);
      const count=pet.id==="fangkong" || pet.id==="bw-blank" ? 4 : 3;
      for(const k of [0,1]) near(Math.min(...bottoms.slice(count*k,count*(k+1))),movement.y+movement.feet[k].lift);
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
