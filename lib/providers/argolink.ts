import "server-only";
import {findMediaModel,type MediaConfiguration} from "../catalog";
import {mirrorMedia,storeMedia,type StoredMime} from "../media-store";
import {REFERENCE_PROMPT_NOTE} from "../media-provider";
import type {MediaProvider,ProviderJob,ProviderOutput,ProviderState,ProviderStatus} from "../media-provider";
import {NotCancelableError,SubmissionUnknownError} from "../provider-errors";
import {runStatus,startRun} from "./sync-runner";
import type {MediaModel} from "../types";
import {key} from "../keys";
import {audioCheckAvailable} from "../audio-check";
/**
 * ArgoLink (https://argolink.io/v1), the one media route of every Qooe service (qooe-keys 2.0, owner rule 2026-12-14; docs/evidence/ARGOLINK.md).
 * Images (nano-banana-3, seedream-5.5): POST /images/generations, or /images/edits with `images:[{image_url}]` when references go with it; the answer
 * holds the image itself (b64_json), so the call runs in the background (sync-runner) and the image is stored at once.
 * Video (seedance-2.5): POST /videos/generations -> request_id; GET /videos/{id} -> pending|done|failed|expired, `video.url` when done (kept 7 days,
 * mirrored at once). No cancel endpoint and no idempotency key: a request is never resent. Failed jobs are not charged by ArgoLink.
 */
export const ARGOLINK="https://argolink.io/v1";
const auth=()=>{const k=key("ARGOLINK_API_KEY");if(!k)throw new Error("ArgoLink credentials missing");return {"Authorization":"Bearer "+k,"Content-Type":"application/json"};};
export class ArgoLinkHttpError extends Error{constructor(readonly status:number,readonly code:string){super("ArgoLink request failed: "+status+(code?" "+code:""));this.name="ArgoLinkHttpError";}}
async function call(method:string,path:string,body?:unknown,timeoutMs=120_000):Promise<unknown>{
 const r=await fetch(ARGOLINK+path,{method,headers:auth(),body:body===undefined?undefined:JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(timeoutMs)});
 const json=await r.json().catch(()=>undefined) as {error?:{code?:string;type?:string}}|undefined;
 if(!r.ok)throw new ArgoLinkHttpError(r.status,json?.error?.code??json?.error?.type??"");
 return json;
}
/** The request body for an image SKU. Every field is the SKU's, never a provider default. */
export function buildArgoImageRequest(model:MediaModel,prompt:string,c:MediaConfiguration,references:readonly {bytes:Uint8Array;mime:string}[]=[]):{path:string;body:Record<string,unknown>}{
 if(model.provider!=="argolink"||model.kind!=="image"||!model.providerModel)throw new Error("Not an ArgoLink image model");
 const res=model.providerParams?.resolution;if(typeof res!=="string")throw new Error("SKU has no resolution");
 const max=model.capabilities.referenceImages.supported?model.capabilities.referenceImages.max??0:0;
 if(references.length>max)throw new Error("Too many reference images for this model");
 const aspect=c.aspectRatio&&model.capabilities.aspectRatios.includes(c.aspectRatio)?c.aspectRatio:"1:1";
 const body:Record<string,unknown>={model:model.providerModel,prompt:references.length?prompt+REFERENCE_PROMPT_NOTE:prompt,aspect_ratio:aspect,resolution:res,n:1,response_format:"b64_json"};
 if(references.length)body.images=references.map(r=>({image_url:"data:"+r.mime+";base64,"+Buffer.from(r.bytes).toString("base64")}));
 return {path:references.length?"/images/edits":"/images/generations",body};
}
export function buildArgoVideoRequest(model:MediaModel,prompt:string,c:MediaConfiguration,withAudio=false):Record<string,unknown>{
 if(model.provider!=="argolink"||model.kind!=="video"||!model.providerModel)throw new Error("Not an ArgoLink video model");
 const res=model.providerParams?.resolution,dur=c.durationSeconds??model.durationSeconds;
 if(typeof res!=="string"||!dur||!(model.capabilities.durationsSeconds??[]).includes(dur))throw new Error("Unsupported SKU duration");
 const aspect=c.aspectRatio&&model.capabilities.aspectRatios.includes(c.aspectRatio)?c.aspectRatio:"16:9";
 return {model:model.providerModel,prompt,duration:dur,resolution:res,aspect_ratio:aspect,generate_audio:withAudio&&model.capabilities.audio}; // sound only when it is checked before it is shown
}
const mimeOf=(b:Buffer):StoredMime=>b[0]===0x89&&b[1]===0x50?"image/png":b[0]===0x52&&b[8]===0x57?"image/webp":"image/jpeg";
const VIDEO_STATE:Record<string,ProviderState>={pending:"running",done:"completed",failed:"failed",expired:"failed"};
export class ArgoLinkMediaProvider implements MediaProvider{
 resendSafe(){return false;}
 async submit(job:ProviderJob):Promise<{providerRequestId:string}>{
  const model=findMediaModel(job.modelId);if(!model)throw new Error("Unknown model");auth();
  if(model.kind==="image"){
   const {path,body}=buildArgoImageRequest(model,job.prompt,job.configuration,job.references);
   return {providerRequestId:"img_"+startRun(async()=>{
    const r=await call("POST",path,body,900_000) as {data?:{b64_json?:string;url?:string}[]}; // the page asks for at least 600 s
    const outputs:ProviderOutput[]=[];
    for(const d of r?.data??[]){
     if(typeof d.b64_json==="string"){const bytes=Buffer.from(d.b64_json,"base64"),mime=mimeOf(bytes);const s=await storeMedia(bytes,mime);outputs.push({kind:"image",url:s.url,needsMirroring:true,mime});}
     else if(typeof d.url==="string"){const m=await mirrorMedia(d.url,undefined,"image/png");outputs.push({kind:"image",url:m.url,needsMirroring:true,mime:m.mime});}
    }
    return outputs;
   })};
  }
  const body=buildArgoVideoRequest(model,job.prompt,job.configuration,model.capabilities.audio&&job.configuration.audio!==false&&await audioCheckAvailable());
  let r:{request_id?:unknown};
  try{r=await call("POST","/videos/generations",body) as {request_id?:unknown};}
  catch(e){
   if(e instanceof ArgoLinkHttpError&&e.status<500)throw e; // a 4xx refusal: nothing was created
   throw new SubmissionUnknownError(e instanceof ArgoLinkHttpError?"http_"+e.status:"network"); // may exist: never resent
  }
  if(typeof r?.request_id!=="string"||!r.request_id)throw new SubmissionUnknownError("malformed_response");
  return {providerRequestId:"vid_"+r.request_id};
 }
 async status(id:string):Promise<ProviderStatus>{
  if(id.startsWith("img_"))return runStatus(id.slice(4));
  const v=await call("GET","/videos/"+encodeURIComponent(id.replace(/^vid_/,""))) as {status?:string;video?:{url?:string}};
  const state=VIDEO_STATE[v?.status??""];if(!state)throw new Error("Unknown provider status"); // never guess an undocumented status
  if(state!=="completed")return {state,outputs:[]};
  if(typeof v.video?.url!=="string")throw new Error("Finished video has no link");
  const m=await mirrorMedia(v.video.url,undefined,"video/mp4"); // a failed copy throws, so the check is tried again
  return {state,outputs:[{kind:"video",url:m.url,needsMirroring:true,mime:m.mime}]};
 }
 async cancel():Promise<void>{throw new NotCancelableError();}
}
