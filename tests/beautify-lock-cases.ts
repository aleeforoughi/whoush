/**
 * The «زیباسازی» briefs the owner locked on 2026-11-11 ("for test it's fine what you achieved here, lock it"; live run 3 on the woman's selfie: eyes, iris,
 * red lips and identity held, 0.97 / 0.96 / 0.94). Each case is a real package call as lib/orchestrator.ts makes it, and its brief as sent (the shape
 * included). tests/fixtures/beautify-locked.json holds them; tests/beautify.test.ts fails on any change. Change a brief only after a live A/B against this
 * baseline that the owner approves, then regenerate: node --conditions=react-server --import tsx tests/beautify-lock-cases.ts --write
 */
import {writeFileSync} from "node:fs";
import {beautifyBrief,beautifyPrompt,BEAUTIFY_STEPS,type BeautifyPart} from "../lib/beautify";
import type {SharePoseId,LightLookId} from "../lib/beauty-skills";

const REF="[reference image 2 · #تصویر-۲]",ORIGIN="[reference image 1 · character]";
type Case={id:string;parts:readonly BeautifyPart[];n:number;pose?:SharePoseId;look?:LightLookId;retry?:boolean;lowQuality?:boolean;headCut?:boolean;origin?:boolean;framing?:string;hands?:boolean;issues?:boolean};
const [frame,groom,pose]=BEAUTIFY_STEPS.map(s=>[...s.parts]);
export const LOCK_CASES:readonly Case[]=[
 {id:"step1 frame, moody look",parts:frame,n:1,pose:"shoulders",look:"moody",framing:"head_shoulders",hands:true},
 {id:"step1 frame, low quality, head cut",parts:frame,n:1,lowQuality:true,headCut:true,framing:"head_shoulders",hands:false},
 {id:"step1 frame, retry",parts:frame,n:1,look:"moody",retry:true,framing:"head_shoulders",hands:true},
 {id:"step2 groom with the original, findings",parts:groom,n:2,pose:"hair",look:"moody",origin:true,framing:"half_body",hands:true,issues:true},
 {id:"step2 groom with the original, retry",parts:groom,n:2,look:"moody",origin:true,retry:true,framing:"half_body",hands:true,issues:true},
 {id:"step2 groom without the original",parts:groom,n:2,framing:"half_body"},
 {id:"step3 pose shoulders, hand shown",parts:pose,n:3,pose:"shoulders",look:"moody",origin:true,framing:"head_shoulders",hands:true},
 {id:"step3 pose shoulders, retry",parts:pose,n:3,pose:"shoulders",look:"moody",origin:true,retry:true,framing:"head_shoulders",hands:true},
 {id:"step3 pose collar, hand shown",parts:pose,n:3,pose:"collar",origin:true,framing:"head_shoulders",hands:true},
 {id:"step3 pose collar, no hand",parts:pose,n:3,pose:"collar",origin:true,framing:"head_shoulders",hands:false},
];
export function lockedBrief(c:Case):string{
 const issues=c.issues?c.parts.map(part=>({part,noteFa:"x",noteEn:"something seen on this part of the photo, in a few words"})):[];
 return beautifyBrief(beautifyPrompt(REF,c.parts,issues,false,{n:c.n,of:3},c.pose,c.look,Boolean(c.retry),Boolean(c.lowQuality),Boolean(c.headCut),undefined,
  c.origin?ORIGIN:undefined,c.framing,c.hands),c.parts,3000,Boolean(c.retry));
}
if(process.argv.includes("--write")){
 writeFileSync(new URL("./fixtures/beautify-locked.json",import.meta.url),JSON.stringify(Object.fromEntries(LOCK_CASES.map(c=>[c.id,lockedBrief(c)])),null,1)+"\n");
 console.log("wrote",LOCK_CASES.length,"locked briefs");
}
