import {test} from "node:test";
import assert from "node:assert/strict";
import {buildArgoImageRequest,buildArgoVideoRequest} from "../lib/providers/argolink";
import {findMediaModel,MEDIA_CATALOG} from "../lib/catalog";
import {hasProviderCredentials} from "../lib/provider-credentials";
// Bodies follow the ArgoLink model pages read 2026-12-15 (docs/evidence/ARGOLINK.md).
const m=(id:string)=>findMediaModel(id)!;
test("argolink images: the SKU's model and resolution, text alone to /images/generations, references as data URLs to /images/edits",()=>{
 assert.deepEqual(buildArgoImageRequest(m("nano-banana-3-2k"),"p",{aspectRatio:"4:5"}),{path:"/images/generations",body:{model:"nano-banana-3",prompt:"p",aspect_ratio:"4:5",resolution:"2k",n:1,response_format:"b64_json"}});
 assert.equal(buildArgoImageRequest(m("nano-banana-3-4k"),"p",{}).body.resolution,"4k");
 assert.equal(buildArgoImageRequest(m("seedream-5-5-2k"),"p",{aspectRatio:"8:1"}).body.aspect_ratio,"1:1","a ratio the model lacks falls back to square");
 const r=buildArgoImageRequest(m("seedream-5-5-2k"),"p",{},[{bytes:new Uint8Array([1,2]),mime:"image/png"}]);
 assert.equal(r.path,"/images/edits");assert.deepEqual(r.body.images,[{image_url:"data:image/png;base64,AQI="}]);
 assert.throws(()=>buildArgoImageRequest(m("seedream-5-5-2k"),"p",{},Array.from({length:9},()=>({bytes:new Uint8Array([1]),mime:"image/png"}))),/Too many/);
});
test("argolink video: Seedance 2.5 at the SKU's duration and resolution; sound only when asked for",()=>{
 assert.deepEqual(buildArgoVideoRequest(m("seedance-2-5-720p-5s-al"),"p",{aspectRatio:"9:16"}),{model:"seedance-2.5",prompt:"p",duration:5,resolution:"720p",aspect_ratio:"9:16",generate_audio:false});
 assert.equal(buildArgoVideoRequest(m("seedance-2-5-720p-10s-al"),"p",{},true).generate_audio,true);
 assert.throws(()=>buildArgoVideoRequest(m("seedance-2-5-720p-5s-al"),"p",{durationSeconds:7}),/duration/);
});
test("argolink models are verified, integer-priced, and need only ARGOLINK_API_KEY",()=>{
 const al=MEDIA_CATALOG.filter(x=>x.provider==="argolink");
 assert.deepEqual(al.map(x=>[x.id,x.neurons]),[["nano-banana-3-2k",1],["nano-banana-3-4k",1],["seedream-5-5-2k",1],["seedance-2-5-720p-5s-al",9],["seedance-2-5-720p-10s-al",16]]);
 const saved=process.env.ARGOLINK_API_KEY;
 try{delete process.env.ARGOLINK_API_KEY;assert.equal(hasProviderCredentials("argolink"),false);process.env.ARGOLINK_API_KEY="k";assert.equal(hasProviderCredentials("argolink"),true);}
 finally{if(saved===undefined)delete process.env.ARGOLINK_API_KEY;else process.env.ARGOLINK_API_KEY=saved;}
});
