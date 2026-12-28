"use strict";

// A local file cannot fetch its sibling ZIPs in every browser. Load their
// byte-for-byte copies only on demand. The portable page already contains them.
let loadingPacks;
async function loadPacks(selection) {
  if (typeof localPacks !== "undefined") return Promise.resolve(localPacks);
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
  if (loadingPacks) return loadingPacks;
  loadingPacks = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "gallery/pack-data.js";
    script.onload = () => resolve(localPacks);
    script.onerror = () => {
      loadingPacks = null;
      script.remove();
      reject(new Error("找不到本地下载数据，请使用图鉴的单独下载或顶部的全部下载。"));
    };
    document.head.append(script);
  });
  return loadingPacks;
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

function mountPortableGallery() {
  const dancers = pets.map(pet => pet.dance).filter(Boolean);
  for (const pet of [...pets, ...dancers]) {
    const zip = new Blob([readPack(pet.id)], { type: "application/zip" });
    pet.atlas = URL.createObjectURL(zip.slice(pet.start, pet.start + pet.length, "image/webp"));
    pet.zip = URL.createObjectURL(zip);
  }
  bundles.daily = URL.createObjectURL(makeZip(pets));
  if (dancers.length) bundles.dance = URL.createObjectURL(makeZip(dancers));
  document.querySelector(".all").href = bundles.daily;
}
