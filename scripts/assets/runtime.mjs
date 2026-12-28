// Static, same-origin runtime dependencies. No model weights are bundled.
import {copyFileSync, mkdirSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname,join} from "node:path";
const require=createRequire(new URL("../../apps/web/package.json",import.meta.url));
const output=new URL("../../apps/web/public/ort/",import.meta.url);
mkdirSync(output,{recursive:true});
const flite=require.resolve("@echogarden/flite-wasi");
copyFileSync(flite,new URL("flite.wasm",output));
copyFileSync(join(dirname(flite),"COPYING"),new URL("flite.txt",output));
for (const name of ["ort-wasm-simd-threaded.asyncify.mjs","ort-wasm-simd-threaded.asyncify.wasm","ort-wasm-simd-threaded.jspi.wasm","ort-wasm-simd-threaded.jspi.mjs","ort-wasm-simd-threaded.jsep.wasm","ort-wasm-simd-threaded.jsep.mjs","ort-wasm-simd-threaded.wasm","ort-wasm-simd-threaded.mjs"]){
  copyFileSync(join(dirname(require.resolve("onnxruntime-web")),name),new URL(name,output));
}
const {build}=await import('esbuild');
const {fileURLToPath}=await import('node:url');
await build({
  entryPoints:[fileURLToPath(new URL('../../apps/web/workers/device.ts', import.meta.url))],
  platform:'browser',format:'esm',target:'es2022',minify:true,bundle:true,
  outfile:fileURLToPath(new URL('device.js',output)),
})
