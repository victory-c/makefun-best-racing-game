// SPDX-License-Identifier: MIT
// Local artifact validation, not the sealed server scorer or an estimate of the judge's rating.
import assert from 'node:assert/strict';
import {readdirSync,lstatSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {buildDossier} from '../vendor/makefun-game.ts';
const root=path.resolve(process.argv[2]||process.env.MAKEFUN_OUTPUT_DIR||'output');
function tree(dir){const out=[];for(const name of readdirSync(dir)){const p=path.join(dir,name),s=lstatSync(p);assert(!s.isSymbolicLink(),p);assert(s.isFile()||s.isDirectory(),p);out.push(p);if(s.isDirectory())out.push(...tree(p));}return out;}
const all=tree(root),game=path.join(root,'game'),files=tree(game),shots=tree(path.join(root,'screenshots'));
assert(all.length<=1000);assert(all.reduce((n,p)=>n+(lstatSync(p).isFile()?lstatSync(p).size:0),0)<=64*1024*1024);
assert(files.length<=993);assert(files.reduce((n,p)=>n+(lstatSync(p).isFile()?lstatSync(p).size:0),0)<=48*1024*1024);
assert(lstatSync(path.join(game,'index.html')).size<=1024*1024);
function ref(spec,source){
  if(spec.startsWith('data:'))return;
  assert(!/^(?:[a-z]+:|\/)/i.test(spec),'external reference: '+spec);
  const target=path.resolve(path.dirname(source),spec.split(/[?#]/)[0]);
  assert(target.startsWith(game+path.sep),'reference escapes game/: '+spec);
  assert(lstatSync(target).isFile(),'missing reference: '+spec);
}
for(const p of files){
  assert(Buffer.byteLength(path.relative(game,p))<=1000);
  if(!lstatSync(p).isFile())continue;
  const ext=path.extname(p),body=readFileSync(p,'utf8');
  if(ext==='.html')for(const match of body.matchAll(/(?:src|href)=["']([^"']+)["']/g))ref(match[1],p);
  if(ext==='.js'||ext==='.mjs'){
    const parsed=spawnSync(process.execPath,['--input-type=module','--check'],{input:body,encoding:'utf8'});assert.equal(parsed.status,0,parsed.stderr);
    for(const match of body.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*)['"]([^'"]+)['"]/g))ref(match[1],p);
    assert(!/\b(?:fetch|XMLHttpRequest|WebSocket|Worker)\s*\(/.test(body),'unexpected runtime loader: '+p);
  }
}
assert(shots.length>=3&&shots.length<=4);
for(const p of shots){
  assert(lstatSync(p).isFile());assert(/^[A-Za-z0-9][A-Za-z0-9._ -]{0,127}$/.test(path.basename(p)));
  const bytes=readFileSync(p);assert(bytes.length<=262144);assert.equal(bytes.readUInt16BE(0),0xffd8);assert.equal(bytes.readUInt16BE(bytes.length-2),0xffd9);
  let offset=2,width=0,height=0;
  while(offset<bytes.length){assert.equal(bytes[offset],0xff);const marker=bytes[offset+1],length=bytes.readUInt16BE(offset+2);if([0xc0,0xc1,0xc2].includes(marker)){height=bytes.readUInt16BE(offset+5);width=bytes.readUInt16BE(offset+7);break;}offset+=length+2;}
  assert(Math.max(width,height)<=1280&&Math.min(width,height)>=480);
  console.log('PASS screenshot',path.basename(p),`${width}x${height}`,bytes.length,'bytes');
}
const caps={text_max_bytes:163840,screenshots:{max:4,max_bytes:262144},game_max_files:993,game_max_bytes:50331648,game_path_max_bytes:1000};
const rebuilt=buildDossier(root,caps),actual=readFileSync(path.join(root,'dossier.json'));
assert(Buffer.byteLength(rebuilt)<=1572864);assert(actual.equals(Buffer.from(rebuilt)),'canonical dossier bytes differ');
console.log('PASS artifact caps, references, JavaScript parsing, screenshots, canonical dossier equality');
