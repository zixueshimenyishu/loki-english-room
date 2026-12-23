import {readdir,readFile,writeFile,mkdir} from 'node:fs/promises';
import {join,resolve,relative} from 'node:path';
// Bundle the existing text-only static app in the Worker, retaining all original paths.
const root=resolve(process.argv[2]||'.'),staticRoot=resolve(process.argv[3]||root),out=resolve(process.argv[4]||join(root,'dist/server/index.js'));
const assets={};
async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const file=join(dir,entry.name);if(entry.isDirectory())await walk(file);else if(entry.isFile()&&/\.(html|js|css|svg|json|txt)$/i.test(entry.name)){assets['/'+relative(staticRoot,file).replaceAll('\\','/')]=await readFile(file,'utf8')}}}
await walk(join(staticRoot,'formal'));
try{assets['/index.html']=await readFile(join(staticRoot,'index.html'),'utf8')}catch{assets['/index.html']='<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=/formal/library.html"><a href="/formal/library.html">打开练习室</a>'}
try{assets['/LICENSE']=await readFile(join(staticRoot,'LICENSE'),'utf8')}catch{}
const source=await readFile(join(staticRoot,'formal/reading-core.js'),'utf8'),handler=await readFile(join(root,'worker/handler.mjs'),'utf8');
await mkdir(resolve(out,'..'),{recursive:true});
await writeFile(out,'const assets='+JSON.stringify(assets)+';\nconst reading=(()=>{const module={exports:{}};\n'+source+'\nreturn module.exports})();\n'+handler+'\nconst fetchHandler=createHandler({assets,reading});\nexport default {fetch:fetchHandler};\n');
console.log('Bundled',Object.keys(assets).length,'static assets.');
