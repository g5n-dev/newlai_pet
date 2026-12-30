import {build} from "esbuild";
import {readFile, writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";

const src = name => new URL(name,import.meta.url);
const license = await readFile(src("node_modules/three/LICENSE"),"utf8");
const result = await build({
  entryPoints:[fileURLToPath(src("src/live.js"))],
  bundle:true, minify:true, target:"es2020", charset:"utf8", write:false, format:"iife",
  globalName:"Niulai", legalComments:"none",
  banner:{js:"/* Generated with npm run build in stage/.\n"+license+"*/"},
});
const output = src("../gallery/live.js");
const bytes = result.outputFiles[0].contents;
if(process.argv.includes("--check")) {
  if(!(await readFile(output)).equals(bytes)) throw new Error("需要更新 gallery/live.js");
} else {
  await writeFile(output,bytes);
}
console.log("gallery/live.js",bytes.length,"bytes");
