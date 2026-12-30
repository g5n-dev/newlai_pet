import { PETS, MOVES, MOVE, HIGHLIGHTS, STYLES, SECTIONS } from "./program.js";
import { ORIGINALS, ORIGINAL } from "./originals.js";
import { Player } from "./player.js";

const glyphs = {
  back: "M20 12H4m6-6-6 6 6 6",
  full: "M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5",
  close: "m6 6 12 12M6 18 18 6",
  play: "M7 4v16l13-8Z",
  pause: "M8 5v14m8-14v14",
  prev: "M5 5v14M19 5v14L9 12Z",
  next: "M19 5v14M5 5v14l10-7Z",
  group: "M7 19v-1a5 5 0 0 1 10 0v1M9 7a3 3 0 1 1 6 0 3 3 0 1 1-6 0M3 8a2 2 0 1 1 1 3m-3 7v-1a3 3 0 0 1 3-3m17-6a2 2 0 1 0-1 3m3 7v-1a3 3 0 0 0-3-3",
  mix: "M3 6h3c5 0 6 12 12 12h3m-3-3 3 3-3 3M3 18h3c1 0 2-1 3-2m5-8q2-2 4-2h3m-3-3 3 3-3 3",
  pop: "m3 10 6-1 2-6 3 5 7-1-3 6 3 5-7-1-4 5-1-6-6-1 3-3Z",
  spark: "M9 5q0 7 7 7-7 0-7 7 0-7-7-7 7 0 7-7Zm10-3v6m-3-3h6m-3 11v5m-2.5-2.5h5",
  download: "M12 3v12m-5-5 5 5 5-5M4 16v3q0 2 2 2h12q2 0 2-2v-3",
  beat: "M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4",
  up: "M13 4h7v7M9 15 20 4M9 5H6q-2 0-2 2v11q0 2 2 2h11q2 0 2-2v-3",
};
function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${glyphs[name]}"/></svg>`;
}
const btn = (name, label, glyph=name) =>
  `<button data-cmd="${name}" aria-label="${label}" title="${label}">${icon(glyph)}</button>`;
const toggle = (name,label) =>
  `<button role="switch" aria-checked="true" data-cmd="${name}"><i></i>${label}</button>`;

function roomHTML(embedded,download,originals) {
  const filters=["全部","推荐","社会摇","经典","卡点摇"];
  if(originals) filters.push("原画");
  return `<div class="nl-wrap">
    <header class="nl-top">
      <div class="nl-title">
        ${embedded ? btn("back","返回牧场图鉴") : '<span class="nl-mark">'+icon("beat")+"</span>"}
        <h1>牛来舞厅</h1>
      </div>
      <div class="nl-options">
        ${toggle("effects","舞台特效")}${toggle("auto","自动破框")}
        ${download?'<a class="nl-download" download="niulai-encore-all.zip" title="Codex 桌宠包 · 7 只，工作摇花手，复核科目三">'+icon("download")+'科目三桌宠包</a>':""}
      </div>
    </header>
    <main class="nl-grid">
      <section class="nl-left" aria-label="领舞与播放">
        <div class="nl-viewport">
          <div class="nl-stage" role="img" aria-label="小牛跳舞"></div>
          <div class="nl-live"><i></i><span></span></div>
          ${btn("full","放大舞台")}
          <button class="nl-hit" data-cmd="jump" aria-label="点击小牛扑屏"></button>
          ${btn("backdrop-play","暂停动画","pause")}
        </div>
        <div class="nl-info">
          <div>
            <div class="nl-now"><h2></h2><span class="nl-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
            <p class="nl-cue"></p>
          </div>
          <div class="nl-actions">
            <button data-cmd="close" title="保持舞步，冲到画框外">${icon("pop")}舞步特写</button>
            <button class="nl-rush" data-cmd="jump">${icon("up")}扑出画框</button>
          </div>
        </div>
        <div class="nl-timeline" hidden>
          <select aria-label="跳到动作段落"></select>
          <input type="range" min="0" step="0.25" aria-label="舞步进度">
          <span aria-hidden="true"></span>
        </div>
        <div class="nl-transport">
          <div class="nl-skip">${btn("prev","上一支")}${btn("play","暂停动画","pause")}${btn("next","下一支")}</div>
          <div class="nl-modes">
            <button data-cmd="mix" aria-pressed="false">${icon("mix")}串烧</button>
            <button data-cmd="group" aria-pressed="false">${icon("group")}齐舞</button>
          </div>
          <div class="nl-speeds" role="group" aria-label="播放速度">
            ${[.75,1,1.5].map(s=>`<button data-speed="${s}">${s}×</button>`).join("")}
          </div>
        </div>
        <div class="nl-cast" role="group" aria-label="选择领舞">
          ${PETS.map(({id,name},i)=>`<button data-pet="${id}" aria-label="${name}">
            <span class="nl-photo nl-c${i}"><img alt="" draggable="false"></span>
            <span>${name}</span></button>`).join("")}
        </div>
      </section>
      <section class="nl-library" aria-label="舞步单">
        <div class="nl-heading"><h2>点一支舞</h2><span class="nl-total"></span></div>
        <div class="nl-categories" role="group" aria-label="舞步分类">
          ${filters.map((name,i)=>
            `<button type="button" data-filter="${i-1}">${name}</button>`).join("")}
        </div>
        <div class="nl-moves" role="group" aria-label="选择舞步">
          ${MOVES.map(m=>`<button data-move="${m.id}" title="${m.cue}">${m.name}<i></i></button>`).join("")}
        </div>
        ${originals ? `<div class="nl-moves nl-originals" role="group" aria-label="原画动作" hidden>
          ${ORIGINALS.map(m=>`<button data-original="${m.id}" title="${m.cue}">${m.name}<i></i></button>`).join("")}
        </div>` : ""}
        <div class="nl-tip"><span>${icon("spark")}<span class="nl-hint"></span></span>
          <span class="nl-keys">← → 切舞　空格暂停　P 扑屏</span>
        </div>
      </section>
    </main>
    <footer class="nl-foot">
      <span>牛来牧场 · 仅供个人非商业使用</span>
      <span>${download?MOVES.length+" 支舞可以在舞厅点播。桌宠包内工作摇花手，复核跳科目三。":"点小牛试试扑屏。选择齐舞，当前小牛站中间。"}</span>
    </footer>
    <div class="nl-message" role="alert" hidden></div>
  </div>`;
}

export function mount(host,{portraits,download,leave,atlases}={}) {
  host.classList.add("nl-room");
  host.innerHTML=roomHTML(Boolean(leave),Boolean(download),Boolean(atlases));
  const $=s=>host.querySelector(s);
  const all=s=>[...host.querySelectorAll(s)];
  const cmd=name=>$('[data-cmd="'+name+'"]');
  const surface=$(".nl-stage");
  const thumbs=all("[data-pet]");
  const moves=all("[data-move]");
  const cells=all("[data-original]");
  const meters=all(".nl-meter i");
  const timeline=$(".nl-timeline"),section=timeline.querySelector("select");
  const slider=timeline.querySelector("input"),counter=timeline.querySelector("span");
  const hint=$(".nl-hint");
  const vp=$(".nl-viewport");
  const abort=new AbortController();
  const signal=abort.signal;
  let filter=-1, wide=false, player, active=true, lastBeat=-1, lastMode;
  for(const [index,b] of thumbs.entries()) b.querySelector("img").src=portraits[index];
  if(download) $(".nl-download").href=download;

  function setFilter(n) {
    filter=n;
    let shown=0;
    for (const b of moves) {
      const move=MOVE.get(b.dataset.move);
      b.hidden = !(n===-1 || (n===0?HIGHLIGHTS.includes(move.id):n===move.category));
      if(!b.hidden) shown++;
    }
    $(".nl-moves").hidden=n===4;
    if(atlases) $(".nl-originals").hidden=n!==4;
    $(".nl-heading h2").textContent=n===4 ? "桌宠原画" : "点一支舞";
    $(".nl-total").textContent=n===4 ? cells.length+" 组" : shown+" 支";
    for (const b of all("[data-filter]")) b.setAttribute("aria-pressed",Number(b.dataset.filter)===n);
  }
  function onFrame(phase,pop,state) {
    const beat=Math.floor(phase*4);
    if(beat!==lastBeat) {
      meters.forEach((m,i)=>m.classList.toggle("on",i===beat));
      lastBeat=beat;
    }
    vp.classList.toggle("nl-over",pop);
    if(!timeline.hidden && state.id===timeline.dataset.track) {
      const total=4*MOVE.get(state.id).bars;
      const b=(state.bar*4)%total, index=Math.floor(b*section.length/total);
      if(section.selectedIndex!==index) section.selectedIndex=index;
      const value=Math.floor(b*4)/4;
      if(Number(slider.value)!==value) slider.value=value;
      const label=(Math.floor(b)+1)+" / "+total+" 拍";
      if(counter.textContent!==label) {
        counter.textContent=label;
        slider.setAttribute("aria-valuetext",section.options[index].text+"，"+label);
      }
    }
  }
  function onChange(s) {
    if(!active) return;
    const pet=PETS[s.index], original=ORIGINAL.get(s.id);
    const move=original || MOVE.get(s.id);
    const current=moves.find(b=>b.dataset.move===s.id);
    if(s.id!==lastMode?.split("/")[2]) {
      if(original) setFilter(4);
      else if (filter===4 || current?.hidden) setFilter(-1);
    }
    $(".nl-now h2").textContent=move.name;
    $(".nl-cue").textContent=move.cue;
    const names=SECTIONS[s.id];
    timeline.hidden=!names;
    if(names && timeline.dataset.track!==s.id) {
      timeline.dataset.track=s.id;
      const length=move.bars*4/names.length;
      section.replaceChildren(...names.map((name,i)=>new Option(name,i*length)));
      slider.max=move.bars*4-.25;
    }
    $(".nl-live span").textContent=pet.name+(s.group?"领舞":"")+(original?" · 原画":"")+(s.mix?" · 串烧":"")+(s.paused?" · 暂停":"");
    $(".nl-live").classList.toggle("stopped",s.paused);
    surface.setAttribute("aria-label",pet.name+(s.group?"领舞，七只小牛齐跳":"跳")+move.name);
    hint.textContent=original ? (s.mix?"原画串烧":"桌宠原画")+" · "+move.durations.length+" 帧" :
      (s.mix?"串烧":STYLES[move.category])+(move.bars>1?" · "+move.bars*4+" 拍":"")+" · "+Math.round(move.bpm*s.rate)+" BPM";
    for (const b of thumbs) b.setAttribute("aria-pressed",b.dataset.pet===pet.id);
    for (const b of moves) b.setAttribute("aria-pressed",b.dataset.move===move.id);
    for (const b of cells) b.setAttribute("aria-pressed",b.dataset.original===move.id);
    for (const b of all("[data-speed]")) b.setAttribute("aria-pressed",Number(b.dataset.speed)===s.rate);
    for (const name of ["group","mix"]) cmd(name).setAttribute("aria-pressed",s[name]);
    for (const name of ["auto","effects"]) cmd(name).setAttribute("aria-checked",s[name]);
    for (const b of [cmd("play"),cmd("backdrop-play")]) {
      b.innerHTML=icon(s.paused?"play":"pause");
      b.title=s.paused?"播放动画":"暂停动画";
      b.setAttribute("aria-label",b.title);
    }
    const fragment="#live/"+pet.id+"/"+s.id+(s.group?"/group":"");
    if(location.hash!==fragment) {
      try {history.replaceState(null,"",fragment);} catch { /* optional on embedded viewers */ }
    }
    lastMode=fragment;
  }
  function setWide(next) {
    wide=next;
    vp.classList.toggle("nl-max",wide);
    host.classList.toggle("nl-immersive",wide);
    cmd("full").innerHTML=icon(wide?"close":"full");
    cmd("full").title=wide?"退出大舞台":"放大舞台";
    cmd("full").setAttribute("aria-label",cmd("full").title);
    for(const child of all(".nl-top,.nl-info,.nl-timeline,.nl-transport,.nl-left>.nl-cast,.nl-library,.nl-foot"))
      child.inert=wide;
    player?.resize();
    cmd("full").focus({preventScroll:true});
  }
  function command(name) {
    if(name==="back") return leave?.();
    if(!player) return;
    const s=player.state;
    if(name==="full") setWide(!wide);
    if(name==="play" || name==="backdrop-play") player.set({paused:!s.paused});
    if(name==="prev" || name==="next") player.step(name==="next"?1:-1);
    if(name==="jump") player.jump();
    if(name==="close") player.jump(true);
    if(["group","mix","effects","auto"].includes(name)) player.set({[name]:!s[name]});
  }
  function route(hash) {
    const [,pet,id,mode]=hash.split("/");
    if (hash===lastMode || !player) return;
    const index=Math.max(0,PETS.findIndex(v=>v.id===pet));
    player.set({index,id:(MOVE.has(id) || atlases && ORIGINAL.has(id))?id:MOVES[0].id,group:mode==="group",mix:false});
  }
  function goBack() {
    if (wide) setWide(false);
    else if(leave) leave();
  }
  const seek=e=>{
    if(active && player && timeline.dataset.track===player.state.id) player.seek(Number(e.target.value));
  };
  slider.addEventListener("input",seek,{signal});
  section.addEventListener("change",seek,{signal});
  host.addEventListener("click",e=>{
    const el=e.target.closest("button");
    if(!el || !active) return;
    const d=el.dataset;
    if(d.cmd) command(d.cmd);
    if(d.filter) setFilter(Number(d.filter));
    if(!player) return;
    if(d.pet) player.set({index:thumbs.indexOf(el)});
    if(d.move || d.original) {
      player.set({id:d.move || d.original,mix:false});
      const rect=vp.getBoundingClientRect();
      if(rect.bottom<80) vp.scrollIntoView({block:"start",behavior:"instant"});
    }
    if(d.speed) player.set({rate:Number(d.speed)});
    if (el.closest(".nl-actions") && vp.getBoundingClientRect().bottom<80)
      vp.scrollIntoView({block:"start",behavior:"instant"});
  },{signal});
  document.addEventListener("keydown",e=>{
    if(!active || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey ||
       e.target.closest?.("textarea, input, select, [contenteditable=true]")) return;
    if (e.key==="Escape") {goBack();return;}
    if ((e.key===" "||e.key==="Enter") && e.target.closest?.("button,a")) return;
    const action={ArrowLeft:"prev",ArrowRight:"next"," ":"play",p:"jump",z:"close",g:"group",f:"full"}[e.key];
    if(action) {e.preventDefault(); if(!e.repeat) command(action);}
  },{signal});

  setFilter(filter);
  try {
    player=new Player(surface,{onChange,onFrame,atlases,onError:()=>{
      const m=$(".nl-message");
      m.textContent="找不到原画图集，请使用完整离线图鉴。";
      m.hidden=false;
      surface.append(m);
      setTimeout(()=>{m.hidden=true;},4000);
    }});
  } catch (e) {
    const m=$(".nl-message");
    m.hidden=false; m.textContent="当前浏览器无法打开 3D 舞台，请启用硬件加速，或在图鉴中查看原版动作。";
    surface.append(m);
    host.classList.add("nl-unavailable");
    console.warn(e);
  }
  return {
    player,route,
    show(hash) {
      active=true;
      player?.show(true);
      if(player && hash===lastMode) onChange(player.state);
      else route(hash);
    },
    hide() {
      if (wide) setWide(false);
      active=false;
      player?.show(false);
    },
    dispose() { abort.abort(); player?.dispose(); host.replaceChildren(); },
  };
}
