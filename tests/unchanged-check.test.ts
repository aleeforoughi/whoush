import test from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import {sameContent,samePicture} from "../lib/unchanged-check";

// A photo-like picture: a gradient with a few shapes, and the same picture after small and real edits.
const base=async()=>{const w=320,h=400,px=Buffer.alloc(w*h*3);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*3;px[i]=(x*0.7)|0;px[i+1]=(y*0.5)|0;px[i+2]=((x+y)*0.3)|0;}
 for(let y=150;y<250;y++)for(let x=120;x<200;x++){const i=(y*w+x)*3;px[i]=220;px[i+1]=180;px[i+2]=160;}return {px,w,h};};
// Softened like a photo (hard synthetic edges would ring under JPEG differently at each exposure).
const encode=(px:Buffer,w:number,h:number,q=90)=>sharp(px,{raw:{width:w,height:h,channels:3}}).blur(1.2).jpeg({quality:q}).toBuffer().then(b=>new Uint8Array(b));

test("the user's photo back, re-encoded or resized, is the same picture; a real edit (even a small one) is not",async()=>{
 const {px,w,h}=await base(),src=await encode(px,w,h);
 assert.ok(await samePicture(src,await encode(px,w,h,60)),"recompressed by the model: still a copy");
 const bigger=new Uint8Array(await sharp(src).resize(640,800).jpeg({quality:85}).toBuffer());
 assert.ok(await samePicture(src,bigger),"upscaled copy: still a copy");
 const edited=Buffer.from(px);for(let y=200;y<230;y++)for(let x=140;x<180;x++){const i=(y*w+x)*3;edited[i]=150;edited[i+1]=40;edited[i+2]=60;}
 assert.equal(await samePicture(src,await encode(edited,w,h)),false,"lips recoloured: a real edit");
 const graded=Buffer.from(px.map(v=>Math.min(255,v+40)));
 assert.equal(await samePicture(src,await encode(graded,w,h)),false,"a colour grade: a real edit");
});

test("a «زیباسازی» that asked for face or camera fixes: a new colour grade alone is not a result; a reshaped area is",async()=>{
 const {px,w,h}=await base(),src=await encode(px,w,h);
 const graded=Buffer.from(px.map(v=>Math.min(255,Math.round(v*0.9+12))));
 assert.ok(await sameContent(src,await encode(graded,w,h)),"a new exposure and contrast: the same content");
 const moved=Buffer.from(px);for(let y=150;y<250;y++)for(let x=120;x<200;x++){const i=(y*w+x)*3;moved[i]=moved[i+1]=moved[i+2]=40;}
 for(let y=150;y<250;y++)for(let x=60;x<140;x++){const i=(y*w+x)*3;moved[i]=220;moved[i+1]=180;moved[i+2]=160;}
 assert.equal(await sameContent(src,await encode(moved,w,h)),false,"a shape moved: new content");
});
