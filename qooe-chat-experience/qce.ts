/**
 * qce: the Qooe Chat Experience template tool (QOOE_CHAT_EXPERIENCE.md). One file, the same in every product, with no imports but node's own, so it
 * runs as plain `node qooe-chat-experience/qce.ts …` (node strips the types) and under tsx alike.
 *
 *   check  [--dir <product>] [--template <dir>]   every shared file equals the template outside the product's declared slots (exit 1 on drift)
 *   record --template <dir>                      write the product's slots/ from its copies vs the template (when a product slot changes on purpose)
 *   sync   --template <dir>                      take the template's files, re-apply the product's slots, copy the tool, doc and manifest
 *   hash                                         (the template only) re-hash the shared files into manifest.json, after copying `en` into
 *                                                lib/strings-base.ts
 *
 * The hub (qooechat, owner 2026-12-14: "any update, semantic and structural, first updates qooe chat, then pushes to all services to match"):
 *   promote --from <service dir>                 a change made in a service's chat into qooechat (its slots taken out), before release
 *   release --bump patch|minor|major --message m [--only id,id] [--dry]
 *                                                qooechat first (hash, version, its check, commit, push), then every service in
 *                                                services.json: pull, sync, its checks, commit and push only the template's files
 *   status                                       every service's version against qooechat's
 *
 * A product's copy of a shared file is the template's file, its "@/components/…" and "@/lib/…" imports moved under the product's layout
 * (Avatars: components/qd, lib/qd), with the product's declared slots applied: qooe-chat-experience/slots/<file>.diff, a unified diff from the
 * template to the product. Anything else that differs is drift.
 */
import {execFileSync,spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {copyFileSync,existsSync,mkdirSync,readFileSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {dirname,join,relative,resolve} from "node:path";
import {homedir} from "node:os";

export type Manifest={template:string;version:string;source:string;
 /** Shared files, by their template path, with the sha256 (16 hex) of the template's text. */files:Record<string,string>;
 /** Files every product must have and owns (lib/product.ts). */productFiles:string[]};
export type Product={id:string;name:string;template?:boolean;
 /** Where the template's folders live in this product ({"components":"components/qd","lib":"lib/qd"}); missing: the same paths. */layout?:Record<string,string>;
 [k:string]:unknown};

const DIR="qooe-chat-experience",TOOL_FILES=["qce.ts","QOOE_CHAT_EXPERIENCE.md","manifest.json"];
const sha=(s:string)=>createHash("sha256").update(s).digest("hex").slice(0,16);
const readJson=<T>(p:string):T=>JSON.parse(readFileSync(p,"utf8")) as T;

// ---- layout: template paths and imports <-> the product's ----
export function productPath(p:Product,file:string):string{
 for(const [from,to] of Object.entries(p.layout??{}))if(file.startsWith(from+"/"))return to+file.slice(from.length);
 return file;
}
/** A product's text in the template's form: in a file that lives under the layout, its imports move back ("@/lib/qd/x" -> "@/lib/x"). */
export function normalize(p:Product,text:string,file?:string):string{
 if(file!==undefined&&productPath(p,file)===file)return text;
 let t=text;for(const [from,to] of Object.entries(p.layout??{}))if(from!==to)t=t.split("@/"+to+"/").join("@/"+from+"/");
 return t;
}
/** The template's text in the product's form: an import moves under the layout when the product has that file there. */
export function denormalize(p:Product,text:string,has:(productFile:string)=>boolean,file?:string):string{
 if(file!==undefined&&productPath(p,file)===file)return text;
 let t=text;
 for(const [from,to] of Object.entries(p.layout??{})){if(from===to)continue;
  t=t.replace(new RegExp("@/"+from.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"/([\\w./-]+)","g"),(m,rest:string)=>
   ["",".ts",".tsx","/index.ts","/index.tsx"].some(x=>has(to+"/"+rest+x))?"@/"+to+"/"+rest:m);}
 return t;
}

// ---- line diffs (LCS), unified hunks with 3 lines of context, and applying them either way ----
export type Hunk={a:number;b:number;c:number;d:number;lines:string[]};
export function diffLines(x:string[],y:string[]):Array<[" "|"-"|"+",string]>{
 let s=0;while(s<x.length&&s<y.length&&x[s]===y[s])s++;
 let e=0;while(e<x.length-s&&e<y.length-s&&x[x.length-1-e]===y[y.length-1-e])e++;
 const X=x.slice(s,x.length-e),Y=y.slice(s,y.length-e),n=X.length,m=Y.length,W=m+1;
 const L=new Uint32Array((n+1)*W);
 for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)L[i*W+j]=X[i]===Y[j]?L[(i+1)*W+j+1]+1:Math.max(L[(i+1)*W+j],L[i*W+j+1]);
 const out:Array<[" "|"-"|"+",string]>=x.slice(0,s).map(l=>[" ",l]);
 let i=0,j=0;
 while(i<n||j<m){
  if(i<n&&j<m&&X[i]===Y[j]){out.push([" ",X[i]]);i++;j++;}
  else if(j<m&&(i>=n||L[i*W+j+1]>=L[(i+1)*W+j])){out.push(["+",Y[j]]);j++;}
  else{out.push(["-",X[i]]);i++;}
 }
 for(const l of x.slice(x.length-e))out.push([" ",l]);
 return out;
}
export function makeHunks(from:string,to:string,ctx=3):Hunk[]{
 const ops=diffLines(from.split("\n"),to.split("\n")),hunks:Hunk[]=[];
 const changed=ops.map((o,k)=>o[0]!==" "?k:-1).filter(k=>k>=0);
 if(!changed.length)return hunks;
 // Group the changes whose context would touch.
 const groups:[number,number][]=[];
 for(const k of changed){const g=groups[groups.length-1];if(g&&k-g[1]<=ctx*2+1)g[1]=k;else groups.push([k,k]);}
 // Line numbers before each op.
 const ai:number[]=[],ci:number[]=[];let a=0,c=0;
 for(const o of ops){ai.push(a);ci.push(c);if(o[0]!=="+")a++;if(o[0]!=="-")c++;}
 for(const [s0,e0] of groups){
  const s=Math.max(0,s0-ctx),e=Math.min(ops.length-1,e0+ctx),lines=ops.slice(s,e+1).map(o=>o[0]+o[1]);
  hunks.push({a:ai[s]+1,b:lines.filter(l=>l[0]!=="+").length,c:ci[s]+1,d:lines.filter(l=>l[0]!=="-").length,lines});
 }
 return hunks;
}
export const formatHunks=(hs:Hunk[])=>hs.map(h=>"@@ -"+h.a+","+h.b+" +"+h.c+","+h.d+" @@\n"+h.lines.join("\n")+"\n").join("");
export function parseHunks(text:string):Hunk[]{
 const hs:Hunk[]=[];let cur:Hunk|null=null;
 for(const line of text.split("\n")){
  const m=/^@@ -(\d+),(\d+) \+(\d+),(\d+) @@/.exec(line);
  if(m){cur={a:+m[1],b:+m[2],c:+m[3],d:+m[4],lines:[]};hs.push(cur);continue;}
  if(cur&&(line[0]===" "||line[0]==="-"||line[0]==="+"))cur.lines.push(line);
  else if(cur&&line===""&&cur.lines.filter(l=>l[0]!=="+").length<cur.b)cur.lines.push(" ");// an empty context line whose space an editor stripped
 }
 return hs;
}
const find=(hay:string[],needle:string[],at:number)=>{
 const ok=(k:number)=>k>=0&&k+needle.length<=hay.length&&needle.every((l,i)=>hay[k+i]===l);
 for(let r=0;r<=hay.length;r++){if(ok(at-r))return at-r;if(r&&ok(at+r))return at+r;}
 return -1;
};
/** Apply hunks forward (template -> product) or in reverse (product -> template). Null when a hunk's lines are not where it says. */
export function applyHunks(text:string,hs:Hunk[],reverse=false):{text:string;failed:number[]}{
 const lines=text.split("\n"),failed:number[]=[];let off=0;
 hs.forEach((h,k)=>{
  const src=h.lines.filter(l=>l[0]!==(reverse?"-":"+")).map(l=>l.slice(1)),dst=h.lines.filter(l=>l[0]!==(reverse?"+":"-")).map(l=>l.slice(1));
  const at=find(lines,src,(reverse?h.c:h.a)-1+off);
  if(at<0){failed.push(k);return;}
  lines.splice(at,src.length,...dst);off=at-((reverse?h.c:h.a)-1)+dst.length-src.length;
 });
 return {text:lines.join("\n"),failed};
}

// ---- the commands ----
export type FileResult={file:string;state:"ok"|"drift"|"missing"|"slot-broken";detail?:string};
const slotPath=(dir:string,file:string)=>join(dir,DIR,"slots",file+".diff");

/** Every shared file of the product at `dir` against the manifest (and, given, the template's text for a readable diff). */
export function check(dir:string,templateDir?:string):FileResult[]{
 const man=readJson<Manifest>(join(dir,DIR,"manifest.json")),prod=readJson<Product>(join(dir,DIR,"product.json"));
 const out:FileResult[]=[];
 for(const f of man.productFiles)if(!existsSync(join(dir,productPath(prod,f))))out.push({file:f,state:"missing",detail:"product file"});
 for(const [file,hash] of Object.entries(man.files)){
  const pf=join(dir,productPath(prod,file));
  if(!existsSync(pf)){out.push({file,state:"missing"});continue;}
  let text=normalize(prod,readFileSync(pf,"utf8"),file);
  const sp=slotPath(dir,file);
  if(existsSync(sp)){const r=applyHunks(text,parseHunks(readFileSync(sp,"utf8")),true);
   if(r.failed.length){out.push({file,state:"slot-broken",detail:"hunks "+r.failed.map(k=>k+1).join(", ")+" of its slots are not in the copy"});continue;}
   text=r.text;}
  if(sha(text)===hash){out.push({file,state:"ok"});continue;}
  let detail="differs from template "+man.version+" outside its slots";
  if(templateDir&&existsSync(join(templateDir,file))){const hs=makeHunks(readFileSync(join(templateDir,file),"utf8"),text);
   detail+=": "+hs.length+" hunk(s), first at template line "+(hs[0]?.a??0)+"\n"+formatHunks(hs.slice(0,2)).split("\n").slice(0,16).join("\n");}
  out.push({file,state:"drift",detail});
 }
 return out;
}

/** The product's declared slots, from its copies against the template at `templateDir`. */
export function record(dir:string,templateDir:string):{file:string;hunks:number}[]{
 const man=readJson<Manifest>(join(templateDir,DIR,"manifest.json")),prod=readJson<Product>(join(dir,DIR,"product.json"));
 rmSync(join(dir,DIR,"slots"),{recursive:true,force:true});
 const out:{file:string;hunks:number}[]=[];
 for(const file of Object.keys(man.files)){
  const pf=join(dir,productPath(prod,file));if(!existsSync(pf))continue;
  const hs=makeHunks(readFileSync(join(templateDir,file),"utf8"),normalize(prod,readFileSync(pf,"utf8"),file));
  if(!hs.length)continue;
  const sp=slotPath(dir,file);mkdirSync(dirname(sp),{recursive:true});writeFileSync(sp,formatHunks(hs));
  out.push({file,hunks:hs.length});
 }
 copyTool(dir,templateDir);
 return out;
}

/** A three-way merge of the product's copy (mine) and the new template (theirs) from the template it was made from (base): git merge-file. */
function merge3(dir:string,mine:string,base:string,theirs:string):{text:string;clean:boolean}{
 const tmp=join(dir,DIR,".merge");mkdirSync(tmp,{recursive:true});
 const [a,b,c]=["mine","base","template"].map(n=>join(tmp,n));writeFileSync(a,mine);writeFileSync(b,base);writeFileSync(c,theirs);
 try{return {text:execFileSync("git",["merge-file","-p","-L","product","-L","base","-L","template",a,b,c],{encoding:"utf8"}),clean:true};}
 catch(e){const x=e as {status?:number;stdout?:string};if(typeof x.stdout==="string"&&(x.status??0)>0)return {text:x.stdout,clean:false};throw e;}
 finally{rmSync(tmp,{recursive:true,force:true});}
}

/**
 * The template's files into the product with its slots kept: the slots re-applied to the new template, or, where the template changed around
 * them, a three-way merge from the template the copy was made from (the copy with its slots taken out). The slots are then re-recorded against
 * the new template. A file that does not merge cleanly is left as it was and named.
 */
export function sync(dir:string,templateDir:string):{written:string[];conflicts:string[]}{
 const man=readJson<Manifest>(join(templateDir,DIR,"manifest.json")),prod=readJson<Product>(join(dir,DIR,"product.json"));
 const written:string[]=[],conflicts:string[]=[];
 const has=(f:string)=>existsSync(join(dir,f))||Object.keys(man.files).some(t=>productPath(prod,t)===f);
 for(const file of Object.keys(man.files)){
  const next=readFileSync(join(templateDir,file),"utf8"),sp=slotPath(dir,file),pf=join(dir,productPath(prod,file));
  let text=next;
  if(existsSync(sp)){
   const hs=parseHunks(readFileSync(sp,"utf8")),r=applyHunks(next,hs);
   if(!r.failed.length)text=r.text;
   else{
    const mine=existsSync(pf)?normalize(prod,readFileSync(pf,"utf8"),file):"",base=applyHunks(mine,hs,true);
    if(base.failed.length){conflicts.push(file+" (the copy has drifted outside its slots: run check)");continue;}
    const m=merge3(dir,mine,base.text,next);
    if(!m.clean){conflicts.push(file+" (slot hunks "+r.failed.map(k=>k+1).join(", ")+" overlap a template change)");continue;}
    text=m.text;
   }
   const nh=makeHunks(next,text);if(nh.length)writeFileSync(sp,formatHunks(nh));else rmSync(sp);
  }
  const out=denormalize(prod,text,has,file);
  if(!existsSync(pf)||readFileSync(pf,"utf8")!==out){mkdirSync(dirname(pf),{recursive:true});writeFileSync(pf,out);written.push(file);}
 }
 for(const f of man.productFiles){const pf=join(dir,productPath(prod,f));if(!existsSync(pf)){mkdirSync(dirname(pf),{recursive:true});copyFileSync(join(templateDir,f),pf);written.push(f+" (from the template: make it the product's own)");}}
 if(!conflicts.length)copyTool(dir,templateDir);
 return {written,conflicts};
}
function copyTool(dir:string,templateDir:string){if(resolve(dir)===resolve(templateDir))return;for(const f of TOOL_FILES)if(existsSync(join(templateDir,DIR,f)))copyFileSync(join(templateDir,DIR,f),join(dir,DIR,f));}

/** The template only: hash its shared files into manifest.json. */
/** lib/strings-base.ts: the template's `en` (lib/strings.ts) copied as `base`, what the language overlays were written for (1.10.0). Template only. */
export function writeBase(dir:string){
 const sp=join(dir,"lib","strings.ts"),bp=join(dir,"lib","strings-base.ts");if(!existsSync(sp)||!existsSync(bp))return;
 const s=readFileSync(sp,"utf8"),a=s.indexOf("export const en={"),b=s.indexOf("} as const;",a);if(a<0||b<0)throw new Error("lib/strings.ts: no `export const en={…} as const;`");
 const old=readFileSync(bp,"utf8"),head=old.slice(0,old.indexOf("export const base={"));
 writeFileSync(bp,head+"export const base={"+s.slice(a+"export const en={".length,b)+"} as const;\n");
}
export function hash(dir:string):Manifest{
 writeBase(dir);
 const mp=join(dir,DIR,"manifest.json"),man=readJson<Manifest>(mp);
 const files:Record<string,string>={};for(const f of Object.keys(man.files).sort())files[f]=sha(readFileSync(join(dir,f),"utf8"));
 const next={...man,files};writeFileSync(mp,JSON.stringify(next,null,1)+"\n");return next;
}

// ---- the hub: qooechat first, then every service ----
/** A Qooe service that uses the template (qooe-chat-experience/services.json, in qooechat only). */
export type Service={id:string;name:string;repo:string;branch:string;
 /** The folder in the repo that holds the chat (components/, lib/, app/, qooe-chat-experience/); "." for the repo itself. */dir:string;
 /** The service's checkout on the owner's Mac ("~" allowed). */local:string};
const home=(p:string)=>p.startsWith("~/")?join(homedir(),p.slice(2)):p;
const git=(cwd:string,...a:string[])=>execFileSync("git",a,{cwd,encoding:"utf8",stdio:["ignore","pipe","pipe"]}).trim();
const tryGit=(cwd:string,...a:string[]):{ok:boolean;out:string}=>{try{return {ok:true,out:git(cwd,...a)};}catch(e){const x=e as {stderr?:string;message:string};return {ok:false,out:(x.stderr||x.message).trim()};}};
/** Every path, in the repo at `root`, that the template owns in the service at `dir`: its shared files, its product files and the tool's folder. */
function ownedPaths(root:string,dir:string,man:Manifest,prod:Product):string[]{
 const rel=(f:string)=>relative(root,join(dir,f));
 return [...Object.keys(man.files).map(f=>rel(productPath(prod,f))),rel(DIR)];
}

/** A service's change into the hub: each shared file of the service with its slots taken out; written into the hub where it differs. */
export function promote(hub:string,from:string):{changed:string[];problems:string[]}{
 const man=readJson<Manifest>(join(hub,DIR,"manifest.json")),prod=readJson<Product>(join(from,DIR,"product.json"));
 const changed:string[]=[],problems:string[]=[];
 for(const file of Object.keys(man.files)){
  const pf=join(from,productPath(prod,file));if(!existsSync(pf)){problems.push(file+" (missing in the service)");continue;}
  let text=normalize(prod,readFileSync(pf,"utf8"),file);
  const sp=slotPath(from,file);
  if(existsSync(sp)){const r=applyHunks(text,parseHunks(readFileSync(sp,"utf8")),true);
   if(r.failed.length){problems.push(file+" (the change touches the service's own slot: move it out of the slot, or edit qooechat by hand)");continue;}
   text=r.text;}
  const hf=join(hub,file);
  if(!existsSync(hf)||readFileSync(hf,"utf8")!==text){mkdirSync(dirname(hf),{recursive:true});writeFileSync(hf,text);changed.push(file);}
 }
 return {changed,problems};
}

const bumpVersion=(v:string,b:string)=>{const [x,y,z]=v.split(".").map(Number);return b==="major"?`${x+1}.0.0`:b==="minor"?`${x}.${y+1}.0`:`${x}.${y}.${z+1}`;};
/** The service's own checks: its drift test, and its TypeScript where it is installed (only errors in the template's files count). */
function serviceChecks(dir:string,man:Manifest,prod:Product):string|null{
 const t=spawnSync(process.execPath,["--test","tests/qooe-chat-experience.test.ts"],{cwd:dir,encoding:"utf8"});
 if(t.status!==0)return "drift test failed: "+(t.stdout+t.stderr).split("\n").filter(l=>/DRIFT|MISSING|SLOT|✖/.test(l)).slice(0,4).join(" | ");
 const tsc=join(dir,"node_modules/.bin/tsc");
 if(existsSync(tsc)){const r=spawnSync(tsc,["--noEmit","-p","."],{cwd:dir,encoding:"utf8"});
  const mine=new Set(Object.keys(man.files).map(f=>productPath(prod,f)));
  const errs=(r.stdout||"").split("\n").filter(l=>/error TS/.test(l)&&mine.has(l.split("(")[0]));
  if(errs.length)return "TypeScript errors in the template's files: "+errs.slice(0,3).join(" | ");}
 return null;
}

export type ServiceResult={id:string;state:"pushed"|"up to date"|"skipped"|"dry";detail:string};
/**
 * qooechat first: hash, the new version, its own check, commit and push. Then each service: on its registered branch, nothing of its own uncommitted
 * in the template's files, pulled (fast-forward only), synced, its checks passed: commit and push only the template's files. A service that fails a
 * step is left as it was (the sync undone) and reported; the others go on.
 */
export function release(hub:string,o:{bump:string;message:string;only?:string[];dry?:boolean;trailer?:string}):{version:string;hub:string;services:ServiceResult[]}{
 const services=readJson<Service[]>(join(hub,DIR,"services.json")).filter(s=>!o.only||o.only.includes(s.id));
 // the version counts from the last committed release, so a dry run (or a failed one) never bumps it twice
 const mp=join(hub,DIR,"manifest.json"),onDisk=readFileSync(mp,"utf8"),head=tryGit(hub,"show","HEAD:"+DIR+"/manifest.json");
 const before=head.ok?JSON.parse(head.out) as Manifest:readJson<Manifest>(mp);
 hash(hub);const hashed=readJson<Manifest>(mp);
 const changed=JSON.stringify(hashed.files)!==JSON.stringify(before.files)||tryGit(hub,"status","--porcelain").out!=="";
 const version=changed?bumpVersion(before.version,o.bump):before.version;
 writeFileSync(mp,JSON.stringify({...hashed,version},null,1)+"\n");
 const restore=()=>{if(o.dry)writeFileSync(mp,onDisk);};
 const own=check(hub).filter(x=>x.state!=="ok");if(own.length){restore();throw new Error("qooechat does not pass its own check: "+own.map(x=>x.file).join(", "));}
 const msg=`${hashed.template} ${version}: ${o.message}`+(o.trailer?"\n\n"+o.trailer:"");
 let hubState="up to date";
 if(tryGit(hub,"status","--porcelain").out){
  if(o.dry)hubState="dry: would commit and push "+version;
  else{git(hub,"add","-A");git(hub,"commit","-q","-m",msg);git(hub,"push","-q");hubState="pushed "+git(hub,"rev-parse","--short","HEAD");}}
 const out:ServiceResult[]=[];
 for(const sv of services){
  const root=home(sv.local),dir=join(root,sv.dir);
  const skip=(detail:string)=>{out.push({id:sv.id,state:"skipped",detail});};
  if(!existsSync(join(dir,DIR,"product.json"))){skip("no checkout at "+dir);continue;}
  const br=tryGit(root,"branch","--show-current").out;if(br!==sv.branch){skip(`on branch ${br}, registered ${sv.branch}`);continue;}
  const prod=readJson<Product>(join(dir,DIR,"product.json")),paths=ownedPaths(root,dir,hashed,prod);
  const dirty=tryGit(root,"status","--porcelain","--",...paths).out;if(dirty){skip("uncommitted edits in the template's files: "+dirty.split("\n").slice(0,3).join("; "));continue;}
  if(!o.dry){const p=tryGit(root,"pull","--ff-only","-q");if(!p.ok){skip("pull failed: "+p.out.split("\n")[0]);continue;}}
  const r=sync(dir,hub);
  // Only the paths git knows: one new template file in the list makes `git checkout` reject them all and restore nothing (1.8.0 dry run, 2026-12-14).
  const undo=()=>{const known=tryGit(root,"ls-files","--",...paths).out.split("\n").filter(Boolean);if(known.length)tryGit(root,"checkout","--",...known);tryGit(root,"clean","-fdq","--",...paths);};
  if(r.conflicts.length){undo();skip("does not merge: "+r.conflicts.join("; "));continue;}
  const bad=serviceChecks(dir,hashed,prod);if(bad){undo();skip(bad);continue;}
  const touched=tryGit(root,"status","--porcelain","--",...paths).out;
  if(!touched){out.push({id:sv.id,state:"up to date",detail:version});continue;}
  if(o.dry){out.push({id:sv.id,state:"dry",detail:touched.split("\n").length+" file(s) would change"});undo();continue;}
  git(root,"add","-A","--",...paths);git(root,"commit","-q","-m",msg);
  const ps=tryGit(root,"push","-q");if(!ps.ok){skip("committed but the push failed: "+ps.out.split("\n")[0]);continue;}
  out.push({id:sv.id,state:"pushed",detail:git(root,"rev-parse","--short","HEAD")+" on "+sv.branch});
 }
 restore();
 return {version,hub:hubState,services:out};
}
/** Each service's template version against the hub's. */
export function status(hub:string):{id:string;version:string;hub:string;behind:boolean}[]{
 const v=readJson<Manifest>(join(hub,DIR,"manifest.json")).version;
 return readJson<Service[]>(join(hub,DIR,"services.json")).map(sv=>{const mp=join(home(sv.local),sv.dir,DIR,"manifest.json");
  const sv2=existsSync(mp)?readJson<Manifest>(mp).version:"(no checkout)";return {id:sv.id,version:sv2,hub:v,behind:sv2!==v};});
}

function main(argv:string[]){
 const [cmd,...rest]=argv,opt=(k:string)=>{const i=rest.indexOf("--"+k);return i>=0?rest[i+1]:undefined;};
 const dir=resolve(opt("dir")??process.cwd()),tpl=opt("template")?resolve(opt("template")!):undefined;
 if(cmd==="check"){
  const r=check(dir,tpl),bad=r.filter(x=>x.state!=="ok");
  for(const x of bad)console.log(x.state.toUpperCase()+"  "+x.file+(x.detail?"  "+x.detail:""));
  const prod=readJson<Product>(join(dir,DIR,"product.json")),man=readJson<Manifest>(join(dir,DIR,"manifest.json"));
  const slots=existsSync(join(dir,DIR,"slots"))?readdirSync(join(dir,DIR,"slots"),{recursive:true}).filter(f=>String(f).endsWith(".diff")).length:0;
  console.log((bad.length?"✖ ":"✔ ")+prod.name+": "+(r.length-bad.length)+"/"+r.length+" shared files match "+man.template+" "+man.version+" ("+slots+" with declared product slots)");
  process.exitCode=bad.length?1:0;
 }else if(cmd==="record"&&tpl){for(const x of record(dir,tpl))console.log("slot  "+x.file+"  "+x.hunks+" hunk(s)");}
 else if(cmd==="sync"&&tpl){const r=sync(dir,tpl);for(const w of r.written)console.log("wrote  "+w);for(const c of r.conflicts)console.log("CONFLICT  "+c);process.exitCode=r.conflicts.length?1:0;}
 else if(cmd==="hash"){const m=hash(dir);console.log("hashed "+Object.keys(m.files).length+" files, "+m.template+" "+m.version);}
 else if(cmd==="promote"&&opt("from")){const r=promote(dir,resolve(home(opt("from")!)));for(const c of r.changed)console.log("into qooechat  "+c);for(const p of r.problems)console.log("PROBLEM  "+p);
  if(!r.changed.length&&!r.problems.length)console.log("nothing to promote: the service's shared files equal qooechat's");process.exitCode=r.problems.length?1:0;}
 else if(cmd==="release"&&opt("message")){
  const r=release(dir,{bump:opt("bump")??"patch",message:opt("message")!,...(opt("only")?{only:opt("only")!.split(",")}:{}),dry:rest.includes("--dry"),...(opt("trailer")?{trailer:opt("trailer")!}:{})});
  console.log("qooechat "+r.version+": "+r.hub);for(const x of r.services)console.log((x.state==="skipped"?"✖ ":"✔ ")+x.id.padEnd(8)+x.state+"  "+x.detail);
  process.exitCode=r.services.some(x=>x.state==="skipped")?1:0;}
 else if(cmd==="status"){for(const x of status(dir))console.log((x.behind?"✖ ":"✔ ")+x.id.padEnd(8)+x.version+(x.behind?"  (qooechat is "+x.hub+")":""));}
 else{console.log("usage: node qooe-chat-experience/qce.ts check [--dir d] [--template t] | record --template t | sync --template t | hash\n"
  +"  hub (in qooechat): promote --from <service dir> | release --bump patch|minor|major --message m [--only id,id] [--dry] [--trailer t] | status");process.exitCode=2;}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(import.meta.filename??""))main(process.argv.slice(2));
