import {BASE} from "@/lib/qd/base";
import {at} from "@/lib/base-path";

/**
 * Under a base path (lib/base-path.ts), Whoush's pages still name their own paths from the root in about fifty places: fetch calls, stored media
 * URLs in <img>, <video> and <source>, and libraries that load files themselves. Rather than touch each one, the browser's few entry points
 * prefix this app's own paths once, before the page's first effect runs: fetch, XMLHttpRequest, setAttribute for src, href and poster
 * (how React writes them), and the src property of images, media and their sources. Nothing changes when there is no base path (`next dev`).
 */
function install(){
 const w=window as typeof window&{__qooeBase?:boolean};
 if(!BASE||w.__qooeBase)return;w.__qooeBase=true;
 const own=(u:string)=>{
  if(u.startsWith("/"))return at(u);
  try{const x=new URL(u,location.href);if(x.origin===location.origin){const p=at(x.pathname);if(p!==x.pathname)return p+x.search+x.hash;}}catch{}
  return u;
 };
 const fetch0=window.fetch.bind(window);
 window.fetch=((input:RequestInfo|URL,init?:RequestInit)=>fetch0(typeof input==="string"?own(input):input instanceof URL?own(input.href):input,init)) as typeof fetch;
 const open0=XMLHttpRequest.prototype.open;
 XMLHttpRequest.prototype.open=function(this:XMLHttpRequest,method:string,url:string|URL,...rest:unknown[]){
  return (open0 as (...a:unknown[])=>void).call(this,method,typeof url==="string"?own(url):own(url.href),...rest);
 } as typeof open0;
 const set0=Element.prototype.setAttribute;
 Element.prototype.setAttribute=function(this:Element,name:string,value:string){
  return set0.call(this,name,(name==="src"||name==="href"||name==="poster")&&typeof value==="string"?own(value):value);
 };
 for(const C of [HTMLImageElement,HTMLMediaElement,HTMLSourceElement]){
  const d=Object.getOwnPropertyDescriptor(C.prototype,"src");
  if(d?.set&&d.get)Object.defineProperty(C.prototype,"src",{configurable:true,enumerable:d.enumerable,get:d.get,set(this:Element,v:string){d.set!.call(this,typeof v==="string"?own(v):v);}});
 }
}
if(typeof window!=="undefined")install();
