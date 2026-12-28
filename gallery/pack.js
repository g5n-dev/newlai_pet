"use strict";

// A local file cannot fetch its sibling ZIPs in every browser. Load their
// byte-for-byte copies only on demand. The portable page already contains them.
const loadingPacks = new Map();
function localDownloadData(legacy) {
  const src = legacy ? "gallery/compat-data.js" : "gallery/pack-data.js";
  if (legacy ? typeof legacyPacks !== "undefined" : typeof localPacks !== "undefined") {
    return Promise.resolve();
  }
  if (!loadingPacks.has(src)) {
    loadingPacks.set(src, new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = () => resolve();
      script.onerror = () => {
        loadingPacks.delete(src);
        script.remove();
        reject(new Error("找不到本地下载数据，请使用完整版离线图鉴。"));
      };
      document.head.append(script);
    }));
  }
  return loadingPacks.get(src);
}

async function loadPacks(selection) {
  if (typeof localPacks !== "undefined") return;
  // A hosted gallery only needs to read the selected ZIPs.
  if (/^https?:$/.test(location.protocol)) {
    await Promise.all(selection.map(async pet => {
      if (archives.has(pet.id)) return;
      const response = await fetch(pet.zip);
      const data = new Uint8Array(await response.arrayBuffer());
      if (!response.ok || data.length !== pet.bytes) throw new Error("安装包读取失败，请重试。");
      archives.set(pet.id, data);
    }));
    return;
  }
  return localDownloadData(false);
}

// Browsers can ignore a[download] for adjacent file:// images and navigate
// away from the gallery. A same-origin Blob preserves the exact encoded bytes.
async function localAtlasURL(pet, legacy) {
  await localDownloadData(legacy);
  if (legacy) {
    prepareCompat(pet);
  } else if (!pet.atlas.startsWith("blob:")) {
    const bytes = readPack(pet.id);
    pet.atlas = URL.createObjectURL(new Blob(
      [bytes.subarray(pet.start, pet.start + pet.length)], {type: "image/webp"}
    ));
  }
  return pet.atlas;
}

const archives = new Map();
const bundles = {daily: "downloads/niulai-all.zip", dance: "downloads/niulai-dance-all.zip"};
function fromBase64(text) {
  const binary = atob(text);
  const data = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) data[i] = binary.charCodeAt(i);
  return data;
}
function readPack(id) {
  if (!archives.has(id)) {
    archives.set(id, fromBase64(localPacks[id]));
  }
  return archives.get(id);
}

// Join only our own stored ZIPs. Rebase each central-directory entry to its
// new local header, retaining original CRCs and byte-identical file contents.
function makeZip(selected) {
  const bodies = [], directories = [];
  let bodySize = 0, directorySize = 0, count = 0;
  for (const id of selected.map(pet => pet.id).sort()) {
    const data = readPack(id);
    const end = new DataView(data.buffer, data.length - 22);
    if (end.getUint32(0, true) !== 0x06054b50) throw new Error("安装包不完整，请重新构建。");
    const offset = end.getUint32(16, true);
    const directory = data.slice(offset, -22);
    const view = new DataView(directory.buffer);
    for (let p = 0; p < directory.length; count++) {
      if (view.getUint32(p, true) !== 0x02014b50) throw new Error("安装包目录无效。");
      view.setUint32(p + 42, view.getUint32(p + 42, true) + bodySize, true);
      p += 46 + view.getUint16(p + 28, true) + view.getUint16(p + 30, true) + view.getUint16(p + 32, true);
    }
    bodies.push(data.subarray(0, offset));
    directories.push(directory);
    bodySize += offset;
    directorySize += directory.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, count, true);
  end.setUint16(10, count, true);
  end.setUint32(12, directorySize, true);
  end.setUint32(16, bodySize, true);
  return new Blob([...bodies, ...directories, end], { type: "application/zip" });
}

function mountPack(pet, bytes) {
  const zip = new Blob([bytes], { type: "application/zip" });
  pet.atlas = URL.createObjectURL(zip.slice(pet.start, pet.start + pet.length, "image/webp"));
  pet.zip = URL.createObjectURL(zip);
}

// V1 is only needed when the user opens the client table. It is stored once
// inside the offline ZIP and shared with the WebP download.
function prepareCompat(pet) {
  if (typeof legacyPacks === "undefined" || pet.zip.startsWith("blob:")) return;
  mountPack(pet, fromBase64(legacyPacks[pet.id]));
  delete legacyPacks[pet.id];
}

function mountPortableGallery() {
  const dancers = pets.map(pet => pet.dance).filter(Boolean);
  for (const pet of [...pets, ...dancers]) {
    mountPack(pet, readPack(pet.id));
  }
  bundles.daily = URL.createObjectURL(makeZip(pets));
  if (dancers.length) bundles.dance = URL.createObjectURL(makeZip(dancers));
  document.querySelector(".all").href = bundles.daily;
}
