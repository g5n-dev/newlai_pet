"use strict";

// Rows 0–8 are timed animations. The last two rows are one clockwise set of poses.
const actions = [
  ["idle", "抖耳朵", [280, 110, 110, 140, 140, 320]],
  ["running-right", "右跑", [120, 120, 120, 120, 120, 120, 120, 220]],
  ["running-left", "左跑", [120, 120, 120, 120, 120, 120, 120, 220]],
  ["waving", "招手", [140, 140, 140, 280]],
  ["jumping", "扑屏", [140, 140, 140, 140, 280]],
  ["failed", "受挫", [140, 140, 140, 140, 140, 140, 140, 240]],
  ["waiting", "等你", [150, 150, 150, 150, 150, 260]],
  ["running", "工作", [120, 120, 120, 120, 120, 220]],
  ["review", "检查", [150, 150, 150, 150, 150, 280]],
  ["look", "对视", Array(16).fill(170)]
].map(([id, label, durations], row) => ({
  id, label, durations, row, length: durations.reduce((a, b) => a + b)
}));

const find = selector => document.querySelector(selector);
const meadow = find("#meadow");
const mainSprite = find("#main-sprite");
const playback = find("#playback");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const actionById = new Map(actions.map(a => [a.id, a]));
const choices = [];
const controls = [];
// At 1× the gallery uses the same timing as the native animation rows.
const danceSteps = [
  ["running", "摇花手", "手腕交叉，翻个花。"],
  ["review", "摇肩", "左肩，右肩，脑袋慢半拍。"],
  ["waiting", "扭胯", "叉好腰，重心从左换到右。"],
  ["waving", "潜水摇", "捏住鼻子，跟着我的手往下蹲。"],
  ["failed", "跺脚舞", "跺一脚，抱起胳膊，哼！"],
  ["running-left", "左滑步", "抬膝踢腿，滑向左边。"],
  ["running-right", "右滑步", "右边再来两拍！"],
  ["idle", "抖耳朵", "这次换耳朵跟着节拍动。"],
  ["jumping", "扑屏", "接住我！我就凑近看一下。"]
].map(([id, label, line]) => ({...actionById.get(id), label, line}));
const floor = find("#dance-floor");
const canDance = pets.every(pet => pet.dance);
let oneShot = null;
let dancing = false;
let group = false;
let speed = 1;
let mix = false;
let troupe = [];
let selected = 0;
let commonAction = null;
let paused = reduced.matches;
let direction = null;
let elapsed = 0;
let lastTick = performance.now();
let timer;
let touchReset;
let shownFrame = 0;
let liveRoom;
let returnHash = "";
let previousScroll = 0;
const inRoom = () => !find("#live").hidden;

const edition = i => dancing ? pets[i].dance : pets[i];
const sizeLabel = item => (item.bytes / 1048576).toFixed(1) + " MB";

function setEdition(dance) {
  stopPounce();
  dancing = dance && canDance;
  group = mix = false;
  speed = 1;
  elapsed = 0;
  commonAction = dancing ? danceSteps[0] : null;
  document.documentElement.classList.toggle("dancing", dancing);
  find("#daily").setAttribute("aria-pressed", String(!dancing));
  find("#dance-mode").setAttribute("aria-pressed", String(dancing));
  find("#club").hidden = !dancing;
  find("#daily-head").hidden = find("#actions").hidden = dancing;
  find("#verb").textContent = dancing ? "跳舞" : "上班";
  find("#description").textContent = dancing ? "挑个舞步，带上小牛们一起跳。" : "点一下小牛，看它歪着头扑过来。";
  find("#group").lastChild.textContent = dancing ? "全员齐舞" : "一起玩";
  find("#current-text").textContent = dancing ? "下载舞蹈版" : "下载日常版";
  find(".all").href = dancing ? bundles.dance : bundles.daily;
  find(".all").download = dancing ? "niulai-dance-all.zip" : "niulai-all.zip";
  find(".all").setAttribute("aria-label", "下载全部" + pets.length + "只" + (dancing ? "舞蹈版" : "日常版"));
  for (const [i, choice] of choices.entries()) {
    const version = edition(i);
    choice.sprite.style.backgroundImage = `url("${version.atlas}")`;
    choice.link.href = version.zip;
    choice.link.download = version.id + ".zip";
    choice.link.title = "下载" + pets[i].name + (dancing ? "舞蹈版" : "日常版") + " ZIP";
    choice.link.setAttribute("aria-label", choice.link.title);
  }
}

function stageDancers() {
  floor.replaceChildren();
  floor.hidden = !group;
  find(".toy").hidden = group;
  find("#group").setAttribute("aria-pressed", String(group));
  troupe = [];
  if (!group) return;
  // Keep the chosen calf at center front. Stagger the rows so every face is visible.
  const order = pets.map((_, i) => i).filter(i => i !== selected);
  const back = Math.ceil(pets.length / 2);
  const front = pets.length - back;
  order.splice(back + Math.floor(front / 2), 0, selected);
  for (const [slot, i] of order.entries()) {
    const isBack = slot < back;
    const position = isBack ? slot - (back - 1) / 2 : slot - back - (front - 1) / 2;
    const el = document.createElement("div");
    el.className = isBack ? "dancer back" : "dancer";
    if (i === selected) el.classList.add("lead");
    el.style.left = (50 + position * (isBack ? 18 : 20)) + "%";
    el.innerHTML = '<div class="shadow"></div><div class="sprite"></div>';
    const sprite = el.lastElementChild;
    sprite.style.backgroundImage = `url("${edition(i).atlas}")`;
    floor.append(el);
    troupe.push({sprite, i});
  }
}

function frameStart(action, index) {
  return action.durations.slice(0, index).reduce((time, delay) => time + delay, 0);
}

function createChoice(pet, index) {
  const row = document.createElement("div");
  row.className = "choice " + pet.accent;
  row.innerHTML = `
    <button type="button" class="choose">
      <span class="thumb" aria-hidden="true"><span class="sprite"></span></span>
      <span><span class="pet-label"></span><span class="note"></span></span>
    </button>
    <a class="quick" download><svg aria-hidden="true"><use href="#download"/></svg></a>`;
  const button = row.querySelector("button");
  const sprite = row.querySelector(".sprite");
  const link = row.querySelector("a");
  const name = row.querySelector(".pet-label");
  name.textContent = pet.name;
  if (pet.new) {
    const badge = document.createElement("span");
    badge.className = "fresh";
    badge.textContent = "新";
    name.append(badge);
  }
  row.querySelector(".note").textContent = pet.line;
  button.setAttribute("aria-label", "预览牛来·" + pet.name);
  button.addEventListener("click", () => {
    selectPet(index);
    if (meadow.getBoundingClientRect().top < -40) {
      meadow.scrollIntoView({ behavior: reduced.matches ? "instant" : "smooth", block: "start" });
    }
  });
  find(".choices").append(row);
  const signature = actionById.get(pet.action);
  const offset = frameStart(signature, (pet.coverFrame || 1) - 1);
  choices.push({row, button, sprite, signature, offset, link});
}

function selectPet(index) {
  stopPounce();
  selected = (index + pets.length) % pets.length;
  direction = null;
  if (!commonAction) elapsed = 0;
  const pet = pets[selected];
  const version = edition(selected);
  find('[data-action="waiting"]').textContent = pet.waitingName || "等你";
  find('[data-action="jumping"]').textContent = pet.jumpName || "扑屏";
  if (canDance) find('[data-step="waiting"]').textContent = pet.waitingName || "扭胯";
  if (canDance) find('[data-step="jumping"]').textContent = pet.jumpName || "扑屏";
  for (const [i, item] of choices.entries()) {
    item.row.classList.toggle("selected", i === selected);
    item.button.setAttribute("aria-pressed", String(i === selected));
  }
  mainSprite.style.backgroundImage = `url("${version.atlas}")`;
  find("#pet-name").textContent = pet.name;
  find("#current").href = version.zip;
  find("#current").download = version.id + ".zip";
  find("#current").setAttribute("aria-label", find("#current-text").textContent + " · " + pet.name);
  find("#size").textContent = sizeLabel(version);
  stageDancers();
  update();
}

function setAction(action) {
  stopPounce();
  commonAction = action;
  direction = null;
  elapsed = 0;
  update();
}

function stepFrame(delta) {
  if (!paused) return;
  stopPounce();
  mix = false;
  const action = commonAction || choices[selected].signature;
  const length = action.durations.length;
  const frame = (shownFrame + delta + length) % length;
  commonAction = action;
  elapsed = frameStart(action, frame);
  update();
}

function update() {
  const action = commonAction || choices[selected].signature;
  const pet = pets[selected];
  lastTick = performance.now();
  tick();
  const stepping = paused && action.id !== "look";
  const fixedFrame = stepping && commonAction ? "/" + (shownFrame + 1) : "";
  const hash = "#" + edition(selected).id + (mix ? "/mix" : commonAction ? "/" + action.id + fixedFrame : "");
  if (location.hash !== hash) {
    // A local file viewer may sandbox its URL, so sharing stays optional.
    try { history.replaceState(null, "", hash); } catch { /* keep previewing */ }
  }
  const special = (action.id === "waiting" && pet.waitingName) || (action.id === "jumping" && pet.jumpName);
  find("#pet-line").textContent = dancing && !special ? action.line : pet.lines?.[action.id] || pet.line;
  const label = paused ? "播放动画" : "暂停动画";
  playback.title = label;
  playback.setAttribute("aria-label", label);
  playback.querySelector("use").setAttribute("href", paused ? "#play" : "#pause");
  meadow.classList.toggle("paused", paused);
  meadow.classList.toggle("gazing", commonAction?.id === "look");
  find("#pointer-tip").hidden = commonAction?.id !== "look";
  find("#frames").hidden = !stepping;
  if (stepping) find("#frame-number").textContent = (shownFrame + 1) + "/" + action.durations.length;
  find("#signature").setAttribute("aria-pressed", String(!commonAction));
  for (const [button, value] of controls) {
    button.setAttribute("aria-pressed", String(commonAction === value));
  }
  const title = special || (commonAction ? action.label : (pet.signatureName || action.label));
  for (const step of find("#steps").children) {
    step.setAttribute("aria-pressed", String(step.dataset.step === (mix ? "mix" : action.id)));
  }
  for (const rate of find("#rate").children) {
    rate.setAttribute("aria-pressed", String(Number(rate.dataset.rate) === speed));
  }
  const state = group ? (dancing ? "齐舞" : "一起玩") : dancing ? (mix ? "串烧" : "舞蹈版") : commonAction ? "同步预览" : "招牌动作";
  find("#status").textContent = (paused ? "已暂停" : state) + " · " + title;
  mainSprite.setAttribute("aria-label", pet.name + " · " + title);
}

// Update only at frame boundaries. Tiles share one clock when comparing an action.
function tick() {
  clearTimeout(timer);
  if (oneShot || inRoom()) return;
  const now = performance.now();
  if (!paused && !document.hidden && direction === null) elapsed += (now - lastTick) * speed;
  lastTick = now;
  if (mix && elapsed >= commonAction.length * 4) {
    elapsed %= commonAction.length * 4;
    commonAction = danceSteps[(danceSteps.indexOf(commonAction) + 1) % danceSteps.length];
    return update();
  }
  let delay = Infinity;
  for (const [i, item] of choices.entries()) {
    const action = commonAction || item.signature;
    let row = action.row;
    let column = 0;
    let t = (elapsed + (commonAction ? 0 : item.offset)) % action.length;
    while (t >= action.durations[column]) t -= action.durations[column++];
    delay = Math.min(delay, action.durations[column] - t);
    if (action.id === "look") {
      // The center of the pointer dead zone uses the v2 neutral cell.
      if (direction === -1) {
        row = 0;
        column = 6;
      } else {
        const angle = direction ?? column;
        row = 9 + Math.floor(angle / 8);
        column = angle % 8;
      }
    }
    const position = `${column * 100 / 7}% ${row * 10}%`;
    item.sprite.style.backgroundPosition = position;
    if (i === selected) {
      shownFrame = column;
      mainSprite.style.backgroundPosition = position;
    }
  }
  for (const {sprite, i} of troupe) sprite.style.backgroundPosition = choices[i].sprite.style.backgroundPosition;
  if (!paused && !document.hidden && direction === null) timer = setTimeout(tick, Math.max(delay / speed, 8));
}

// Show the exact jumping row once, including both close-ups. Preserve the selected
// action, playback clock, frame-step position and download target.
function stopPounce() {
  if (!oneShot) return;
  clearTimeout(oneShot.timer);
  oneShot = null;
  meadow.classList.remove("pouncing");
  find("#escape").removeAttribute("aria-pressed");
  update();
}

function pounce() {
  if (oneShot || document.hidden) return;
  const jump = actionById.get("jumping");
  const cast = group ? troupe.map(member => member.sprite) : [mainSprite];
  clearTimeout(timer);
  oneShot = {timer: null};
  meadow.classList.add("pouncing");
  find("#escape").setAttribute("aria-pressed", "true");
  const title = pets[selected].jumpName || "歪头扑屏";
  find("#status").textContent = title;
  find("#pet-line").textContent = pets[selected].lines.jumping;
  mainSprite.setAttribute("aria-label", pets[selected].name + " · " + title);
  function frame(index) {
    if (index === jump.durations.length) return stopPounce();
    for (const sprite of cast) sprite.style.backgroundPosition = `${index * 100 / 7}% ${jump.row * 10}%`;
    oneShot.timer = setTimeout(() => frame(index + 1), jump.durations[index]);
  }
  frame(0);
}

function lookAt(event) {
  if (oneShot || commonAction?.id !== "look" || event.target.closest("button")) return;
  clearTimeout(touchReset);
  const rect = (group ? troupe.find(t => t.i === selected).sprite : mainSprite).getBoundingClientRect();
  const dx = event.clientX - (rect.left + rect.width * .5);
  const dy = event.clientY - (rect.top + rect.height * .32);
  const angle = Math.round(Math.atan2(dx, -dy) * 8 / Math.PI);
  direction = Math.hypot(dx, dy) < rect.width * .09 ? -1 : (angle + 16) % 16;
  tick();
}

function leaveMeadow(event) {
  if (direction === null) return;
  if (event?.pointerType === "touch" && event.type === "pointerleave") {
    if (!paused) touchReset = setTimeout(leaveMeadow, 1300);
    return;
  }
  direction = null;
  lastTick = performance.now();
  tick();
}

function setUpDialog(id, beforeOpen) {
  const dialog = find("#" + id);
  find("#" + id + "-open").addEventListener("click", () => {
    stopPounce();
    beforeOpen?.();
    dialog.showModal();
  });
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right ||
        event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  });
}

function setUpClients() {
  const dialog = find("#clients");
  const picker = find("#client-pet");
  const mode = find("#client-edition");
  const prompt = find("#install-prompt");
  const status = find("#prompt-status");
  const items = [];
  let active = petClients[0];
  let revision = 0;

  function highlight(client, reveal = false) {
    active = client;
    revision++;
    status.textContent = "";
    const pet = edition(selected);
    for (const item of items) {
      const current = item.client === client;
      item.button.setAttribute("aria-pressed", String(current));
      item.tr.classList.toggle("chosen", current);
      item.copy.textContent = "复制";
    }
    find("#client-name").textContent = client.name;
    find("#client-doc").href = client.docs;
    find("#client-guide").textContent = client.guide;
    find("#prompt-label").textContent = pet.title + " · " + client.label;
    prompt.value = client.prompts[pet.id];
    prompt.scrollTop = 0;
    if (reveal && matchMedia("(max-width: 760px)").matches) {
      find("#client-detail").scrollIntoView({block: "start"});
    }
  }

  async function copyPrompt(client) {
    highlight(client);
    const serial = revision;
    let copied = false;
    try {
      await navigator.clipboard.writeText(prompt.value);
      copied = true;
    } catch {
      // file://, non-secure origins, or clipboard policy may block writeText.
      if (serial !== revision) return;
      prompt.focus({preventScroll: true});
      prompt.select();
      try { copied = document.execCommand("copy"); } catch { /* manual copy below */ }
    }
    if (serial !== revision) return;
    const item = items.find(entry => entry.client === client);
    if (copied) {
      item.copy.textContent = "已复制";
      status.textContent = "已复制 " + client.name + " 的提示词";
    } else {
      prompt.scrollIntoView({block: "nearest"});
      status.textContent = "已选中文字，请按 ⌘C、Ctrl+C 或长按复制。";
    }
  }

  function refresh() {
    const pet = edition(selected);
    prepareCompat(pet.compat);
    picker.value = String(selected);
    mode.value = dancing ? "dance" : "daily";
    find("#client-thumb").className = "thumb " + pets[selected].accent;
    find("#client-thumb .sprite").style.backgroundImage = `url("${pet.atlas}")`;
    for (const {client, link, copy} of items) {
      const source = client.legacy ? pet.compat : pet;
      const isAtlas = client.file === "atlas";
      link.href = source[client.file];
      link.download = source.id + (isAtlas ? ".webp" : ".zip");
      link.title = link.download + " · " + sizeLabel({bytes: isAtlas ? source.length : source.bytes});
      link.setAttribute("aria-label", "下载 " + client.name + " 的" + pet.title + " " + client.label);
      copy.setAttribute("aria-label", "复制 " + client.name + " 的" + pet.title + "提示词");
    }
    highlight(active);
  }

  pets.forEach((pet, i) => picker.add(new Option(pet.name, String(i))));
  mode.disabled = !canDance;
  for (const client of petClients) {
    const tr = document.createElement("tr");
    tr.dataset.client = client.id;
    tr.innerHTML = `
      <th scope="row"><button class="client-pick" type="button"><span><strong></strong><small></small></span><em></em></button></th>
      <td><a class="client-file" download><svg aria-hidden="true"><use href="#download"/></svg><span></span></a></td>
      <td><button class="client-copy" type="button">复制</button></td>`;
    const button = tr.querySelector(".client-pick");
    const copy = tr.querySelector(".client-copy");
    const link = tr.querySelector("a");
    button.querySelector("strong").textContent = client.name;
    button.querySelector("small").textContent = client.host;
    button.querySelector("em").textContent = client.type;
    if (client.type === "社区") tr.classList.add("community");
    link.querySelector("span").textContent = client.label;
    link.addEventListener("click", async event => {
      highlight(client);
      if (client.file !== "atlas" || link.protocol !== "file:") return;
      event.preventDefault();
      const pet = edition(selected);
      const serial = revision;
      status.textContent = "正在读取本地图集…";
      try {
        const url = await localAtlasURL(client.legacy ? pet.compat : pet, client.legacy);
        if (serial !== revision || !dialog.open) return;
        link.href = url;
        link.click();
      } catch (error) {
        if (serial === revision) status.textContent = error.message;
      }
    });
    button.addEventListener("click", () => highlight(client, true));
    copy.addEventListener("click", () => copyPrompt(client));
    find("#client-list").append(tr);
    items.push({client, tr, button, link, copy});
  }
  picker.addEventListener("change", () => {
    selectPet(Number(picker.value));
    refresh();
  });
  mode.addEventListener("change", () => {
    setEdition(mode.value === "dance");
    selectPet(selected);
    refresh();
  });
  find("#prompt-copy").addEventListener("click", () => copyPrompt(active));
  setUpDialog("clients", refresh);
  dialog.addEventListener("close", () => { revision++; dialog.scrollTop = 0; });
  find("#clients-footer").addEventListener("click", () => find("#clients-open").click());
  find("#guide-clients").addEventListener("click", () => {
    find("#guide").close();
    find("#clients-open").click();
  });
}

function setUpBatch() {
  const list = find("#batch-list");
  const toggle = find("#batch-toggle");
  const download = find("#batch-download");
  const error = find("#batch-error");
  const inputs = pets.map((pet, i) => {
    const label = document.createElement("label");
    const input = document.createElement("input");
    input.type = "checkbox";
    const thumb = choices[i].row.querySelector(".thumb").cloneNode(true);
    thumb.classList.add(pet.accent);
    label.append(input, thumb, pet.name);
    const size = document.createElement("span");
    size.textContent = (pet.bytes / 1048576).toFixed(1) + " MB";
    label.append(size);
    list.append(label);
    return input;
  });
  const selection = () => inputs.flatMap((input, i) => input.checked ? [edition(i)] : []);
  function refresh() {
    const count = selection().length;
    toggle.textContent = count === pets.length ? "清空" : "全选";
    download.disabled = !count;
    download.querySelector("span").textContent = count ? `下载所选 · ${count} 只` : "请先选一只";
    error.hidden = true;
  }
  setUpDialog("batch", () => {
    find("#batch-version").textContent = dancing ? "舞蹈版" : "日常版";
    inputs.forEach((input, i) => {
      input.checked = i === selected;
      input.nextElementSibling.firstElementChild.style.cssText = choices[i].sprite.style.cssText;
      input.parentElement.lastElementChild.textContent = sizeLabel(edition(i));
    });
    refresh();
  });
  list.addEventListener("change", refresh);
  toggle.addEventListener("click", () => {
    const all = selection().length === pets.length;
    inputs.forEach(input => { input.checked = !all; });
    refresh();
  });
  download.addEventListener("click", async () => {
    const picked = selection();
    if (!picked.length) return;
    if (picked.length === 1) {
      choices[inputs.findIndex(input => input.checked)].link.click();
      return;
    }
    if (picked.length === pets.length) {
      find(".all").click();
      return;
    }
    const locked = [download, toggle, ...inputs];
    locked.forEach(el => { el.disabled = true; });
    download.querySelector("span").textContent = "正在打包…";
    let failure;
    try {
      await loadPacks(picked);
      if (!find("#batch").open) return;
      const a = document.createElement("a");
      a.href = URL.createObjectURL(makeZip(picked));
      a.download = (dancing ? "niulai-dance-selected-" : "niulai-selected-") + picked.length + ".zip";
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    } catch (e) {
      failure = e.message;
    } finally {
      locked.forEach(el => { el.disabled = false; });
      refresh();
      if (failure) {
        error.textContent = failure;
        error.hidden = false;
      }
    }
  });
}

function previewFromLink() {
  if (/^#live(?:\/|$)/.test(location.hash) && typeof Niulai !== "undefined") {
    openRoom(location.hash);
    return;
  }
  if (inRoom()) hideRoom();
  const [id, action, pose] = location.hash.slice(1).split("/");
  const index = pets.findIndex(pet => pet.id === id || pet.sourceId === id || pet.dance?.id === id);
  setEdition(index >= 0 && pets[index].dance?.id === id);
  mix = dancing && action === "mix";
  commonAction = dancing ? danceSteps.find(step => step.id === action) || danceSteps[0] : actionById.get(action) || null;
  elapsed = 0;
  const frame = Number(pose);
  if (commonAction && !mix && action !== "look" && Number.isInteger(frame)
      && frame >= 1 && frame <= commonAction.durations.length) {
    paused = true;
    elapsed = frameStart(commonAction, frame - 1);
  }
  selectPet(Math.max(0, index));
}

// Keep the original gallery's game clock, version and download links intact
// while the independent 3D performance occupies the page.
function hideRoom() {
  liveRoom?.hide();
  find("#live").hidden = true;
  document.documentElement.classList.remove("nl-view");
  window.scrollTo(0, previousScroll);
}

function openRoom(hash) {
  if (!inRoom()) {
    stopPounce();
    clearTimeout(timer);
    clearTimeout(touchReset);
    direction = null;
    previousScroll = window.scrollY;
    returnHash = /^#live(?:\/|$)/.test(location.hash) ? "" : location.hash;
    find("#live").hidden = false;
    document.documentElement.classList.add("nl-view");
    window.scrollTo(0,0);
    if (!liveRoom) {
      const portraits = typeof stagePhotos !== "undefined" ? stagePhotos :
        pets.map(p => "pets/" + p.dance.id + "/assets/preview.png");
      const packed = typeof encoreData === "undefined" ? null :
        new Blob([fromBase64(encoreData)], {type:"application/zip"});
      const download = packed ? URL.createObjectURL(packed) : "downloads/encore/niulai-encore-all.zip";
      const atlases = packed ? encoreOffsets.map(([start, len]) =>
        URL.createObjectURL(packed.slice(start, start+len, "image/webp"))) :
        Niulai.PETS.map(p => "pets/niulai-" + p.id + "-encore-v2/spritesheet.webp");
      liveRoom = Niulai.mount(find("#live"), {portraits, atlases, download, leave() {
        const index = liveRoom.player?.state.index ?? selected;
        hideRoom();
        if (returnHash) {
          selectPet(index);
        } else {
          setEdition(true);
          selectPet(index);
        }
        find("#live-open").focus({preventScroll:true});
      }});
    }
  }
  liveRoom.show(hash);
}

function setUpDancing() {
  if (!canDance) return;
  find("#editions").hidden = false;
  for (const mode of [find("#daily"), find("#dance-mode")]) {
    mode.addEventListener("click", () => {
      if (dancing === (mode.id === "dance-mode")) return;
      setEdition(!dancing);
      selectPet(selected);
    });
  }
  for (const {id, label} of [...danceSteps, {id: "mix", label: "串烧"}]) {
    const step = document.createElement("button");
    step.dataset.step = id;
    step.textContent = label;
    find("#steps").append(step);
    step.addEventListener("click", () => {
      stopPounce();
      mix = step.dataset.step === "mix";
      setAction(mix ? danceSteps[0] : danceSteps.find(d => d.id === step.dataset.step));
    });
  }
  for (const rate of find("#rate").children) {
    rate.addEventListener("click", () => {
      stopPounce();
      speed = Number(rate.dataset.rate);
      update();
    });
  }
  find("#group").addEventListener("click", () => {
    stopPounce();
    group = !group;
    stageDancers();
    update();
  });
  find("#escape").addEventListener("click", pounce);
  for (const target of [mainSprite, floor]) {
    target.addEventListener("pointerenter", e => {
      if (e.pointerType === "mouse" && !paused && !reduced.matches && commonAction?.id !== "look"
          && commonAction?.id !== "jumping" && target === mainSprite) pounce();
    });
    target.addEventListener("click", e => {
      if (commonAction?.id !== "look" && e.target.closest(".sprite")) pounce();
    });
  }
  setUpDialog("stage");
}

function init() {
  pets.forEach(createChoice);
  for (const action of actions) {
    const button = document.createElement("button");
    button.textContent = action.label;
    button.dataset.action = action.id;
    button.addEventListener("click", () => setAction(action));
    controls.push([button, action]);
    find("#actions").append(button);
  }
  find("#count").textContent = "共 " + pets.length + " 只";
  find(".all-count").textContent = "× " + pets.length;
  find("#signature").addEventListener("click", () => setAction(null));
  find(".next").addEventListener("click", () => selectPet(selected + 1));
  find(".prev").addEventListener("click", () => selectPet(selected - 1));
  find("#next-frame").addEventListener("click", () => stepFrame(1));
  find("#prev-frame").addEventListener("click", () => stepFrame(-1));
  playback.addEventListener("click", () => {
    stopPounce();
    paused = !paused;
    direction = null;
    update();
  });
  reduced.addEventListener("change", e => {
    stopPounce();
    paused = e.matches;
    if (!inRoom()) update();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopPounce();
    lastTick = performance.now();
    tick();
  });
  meadow.addEventListener("pointermove", lookAt);
  meadow.addEventListener("pointerdown", lookAt);
  meadow.addEventListener("pointerleave", leaveMeadow);
  meadow.addEventListener("pointercancel", leaveMeadow);
  setUpDialog("guide");
  setUpDialog("credits");
  setUpDancing();
  if (canDance && typeof Niulai !== "undefined") {
    find("#live-open").hidden = false;
    find("#live-open").addEventListener("click", () => {
      const key = pets[selected].sourceId.slice(7,-3);
      openRoom("#live/" + key + "/kemu3" + (group ? "/group" : ""));
    });
  }
  setUpBatch();
  setUpClients();
  find("#picker").hidden = false;
  window.addEventListener("hashchange", previewFromLink);
  previewFromLink();
}

if (typeof pets === "undefined" || !pets.length) {
  find("#error").textContent = "未找到图鉴，请在完整项目目录里打开 index.html。";
  find("#error").hidden = false;
} else {
  init();
}
