/**
 * Client side of GET /api/jobs/<id>/events (studio/server.py): a server-sent event stream whose events carry `id:` lines. Pure parsing, plus a follower
 * that reconnects after a dropped connection with `Last-Event-ID`, so the server resumes after the last event seen and nothing is shown or counted twice.
 * Safe in the browser and in Node (tests pass their own `fetch`).
 */
import type {JobEvent} from "./api";
import {rebase,withBase} from "./base";
import {PRODUCT} from "./product";

export type SseMessage={id?:string;event?:string;data:string};

/**
 * Splits buffered stream text into complete messages (each ends at a blank line) and returns them with the unfinished tail. Handles \n and \r\n line ends,
 * several `data:` lines (joined with \n), comments (`:`), and a single optional space after the colon. A message with no data is dropped, as the spec says.
 */
export function parseSse(buffer:string):{messages:SseMessage[];rest:string}{
 const text=buffer.replace(/\r\n?/g,"\n"),blocks=text.split("\n\n"),rest=blocks.pop()??"",messages:SseMessage[]=[];
 for(const block of blocks){
  let id:string|undefined,event:string|undefined;const data:string[]=[];
  for(const line of block.split("\n")){
   if(!line||line.startsWith(":"))continue;
   const at=line.indexOf(":"),field=at===-1?line:line.slice(0,at);
   let value=at===-1?"":line.slice(at+1);if(value.startsWith(" "))value=value.slice(1);
   if(field==="data")data.push(value);else if(field==="id")id=value;else if(field==="event")event=value;
  }
  if(data.length)messages.push({...(id!==undefined?{id}:{}),...(event!==undefined?{event}:{}),data:data.join("\n")});
 }
 return {messages,rest};
}

/**
 * Every event type the chat folds in. An event missing here is dropped before the reducer sees it: `viewport`, `reference` and `moodboard` were, so the
 * live canvas never followed a viewport and never showed its Research board or moodboards (the /dev/cards replay bypasses this parser).
 */
export const JOB_EVENT_TYPES:readonly string[]=["session","stage","triage","react","note","question","suggest","draft","pilots-start","media","viewport","brief","research","browsing","story","insights","reference","moodboard",
 "check","comment","widget","focus","steer","steer-applying","pilots","approval","artifact","text","tool","result","stopnote","error","end",
 // a long step's measured estimate, and a round's honest timeline (they were missing, so the waiting game never had a real estimate)
 "wait","wait-done","eta","eta-phase"];
/** A message's data as a job event, or null when it is not JSON or has no known type. */
export function toJobEvent(m:SseMessage):JobEvent|null{
 try{
  const o=JSON.parse(m.data) as {type?:unknown};
  if(o&&typeof o==="object"&&typeof o.type==="string"&&(JOB_EVENT_TYPES.includes(o.type)||o.type==="refs"))return rebase(o) as JobEvent;
 }catch{ /* not an event */ }
 return null;
}

type FetchLike=(url:string,init?:{headers?:Record<string,string>;signal?:AbortSignal})=>Promise<{ok:boolean;status:number;body:ReadableStream<Uint8Array>|null}>;

export type FollowOptions={
 /** Called once per event, in order, never twice for the same id. */onEvent:(e:JobEvent,id:string|undefined)=>void;
 /** The last event id already shown (resume after it); undefined starts from the first event. */lastEventId?:string;
 signal?:AbortSignal;fetch?:FetchLike;
 /** Reconnects allowed after a dropped stream before giving up (default 8). */retries?:number;
 /** Wait before reconnect attempt n (default 400ms × n, at most 4s). */delay?:(attempt:number)=>number;
};

/**
 * Follows a job until its `end` event. A stream that closes or fails before `end` is opened again with `Last-Event-ID` set to the last id received, so the
 * server replays only what came after it. Resolves with the end status, or "lost" when the stream could not be reopened (the job may still be running).
 */
export async function followJob(jobId:string,o:FollowOptions):Promise<"done"|"stopped"|"failed"|"lost"|"aborted">{
 const get=o.fetch??((url,init)=>fetch(url,init));
 let last=o.lastEventId,attempt=0;
 const seen=new Set<string>();
 const max=o.retries??8,wait=o.delay??((n:number)=>Math.min(4000,400*n));
 while(!o.signal?.aborted){
  try{
   const r=await get(withBase(PRODUCT.api+"/jobs/"+encodeURIComponent(jobId)+"/events"),{headers:{Accept:"text/event-stream",...(last!==undefined?{"Last-Event-ID":last}:{})},signal:o.signal});
   if(r.status===404)return "lost";
   if(!r.ok||!r.body)throw new Error("stream "+r.status);
   const reader=r.body.getReader(),dec=new TextDecoder();let buf="";
   for(;;){
    const {done,value}=await reader.read();
    if(value)buf+=dec.decode(value,{stream:!done});
    // A frame cut off by a dropped connection is never completed: per the SSE spec it is discarded, and the reconnect asks for it again.
    const p=parseSse(buf);buf=p.rest;
    for(const m of p.messages){
     if(m.id!==undefined){if(seen.has(m.id))continue;seen.add(m.id);last=m.id;}
     const e=toJobEvent(m);if(!e)continue;
     attempt=0;o.onEvent(e,m.id);
     if(e.type==="end")return e.status;
    }
    if(done)break;
   }
  }catch(err){
   if(o.signal?.aborted)return "aborted";
   void err;
  }
  attempt++;
  if(attempt>max)return "lost";
  await new Promise(res=>setTimeout(res,wait(attempt)));
 }
 return "aborted";
}
