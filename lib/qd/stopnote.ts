/**
 * A stopped or failed turn (studio/server.py): the studio says what happened and what was kept, and gives the request that picks up from there (`resume`).
 * Carry on sends that request with the conversation showing only "Carry on". Pure.
 */
import type {ChatRequest,StoredMessage} from "./api";
import type {TurnState} from "./stages";
import {S} from "./strings";

/** The chat request behind Carry on: the studio's own resume text, no files, shown in the conversation as "Carry on". */
export function carryOnPayload(resume:string):ChatRequest{
 return {message:resume,files:[],display:S.chat.carryOnDisplay};
}

/** The stop note to offer, if any: only on the latest reply, only when it carries a resume request, and only while nothing has been sent since. */
export function pendingStopNote(messages:readonly StoredMessage[]):{text:string;resume:string}|null{
 const last=messages.at(-1);
 return last&&last.role==="qooler"&&typeof last.resume==="string"&&last.resume.trim()?{text:last.text,resume:last.resume}:null;
}

/**
 * A job that ended `failed`: nothing more will happen, so the person is told so plainly ("I couldn't finish that one.") and offered Try again.
 * Only `end`, never an `error` event alone: while the job still runs (or the studio's one automatic retry runs) the calm "Checking…" line stays.
 */
export const failedOutcome=(t:Pick<TurnState,"end">|null|undefined)=>t?.end==="failed";

/**
 * Try again: the same request as sent (message, files, display and intent) when it is the one behind the failed reply; otherwise (after a reload,
 * where the request is no longer held) the person's message before the reply, as typed.
 */
export function retryRequest(last:ChatRequest|null,before:StoredMessage|undefined):ChatRequest|null{
 if(!before||before.role!=="user")return last;
 if(last&&(last.display||last.message)===before.text)return last;
 return before.text.trim()?{message:before.text,files:[]}:null;
}
