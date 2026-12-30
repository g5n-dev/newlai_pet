import {DataTexture} from "three";
import {inflateSync} from "fflate";
import {CELLS} from "./rig.js";

// Keep file:// playback synchronous. Only decode a calf on its first call
// and share the texture between the lead and both echoes.
export function readStrip(text) {
  const bytes=inflateSync(Uint8Array.from(atob(text),ch=>ch.charCodeAt(0)));
  if(bytes.length!==CELLS.length*192*208*4) throw Error("Invalid dance texture");
  for(let i=4;i<bytes.length;i++) bytes[i]+=bytes[i-4];
  return new DataTexture(bytes,CELLS.length*192,208);
}
export class Wardrobe {
  constructor() {
    this.cache=new Map();
  }
  get(id) {
    if(!this.cache.has(id)) this.cache.set(id,readStrip(__STAGE_ATLAS__[id]));
    return this.cache.get(id);
  }
  dispose() {
    for(const texture of this.cache.values()) texture.dispose();
    this.cache.clear();
  }
}
