"use client";
import {useEffect,useId,useState} from "react";
import {Button,Input,Label} from "@aleeforoughi/feather-react";
import {getNotify,setNotify,type NotifyState} from "@/lib/qd/api";
import {S} from "@/lib/qd/strings";

/**
 * Under the wait (owner, 2026-11-26: "let user know they can leave the page and come back and processing won't be stopped unless it needs your approval
 * or action that will notify you by email if you subscribe or notify you by text message"). The work runs in the studio whatever the page does, so the
 * first line is simply true. The ask to be told appears only for the channels this machine can really send through (studio/notify.py); what the person
 * gave is shown back masked, and can be changed or removed.
 */
export function LeaveNote({project}:{project?:string|null}){
 const [st,setSt]=useState<NotifyState|null>(null),[open,setOpen]=useState(false),[email,setEmail]=useState(""),[phone,setPhone]=useState("");
 const [error,setError]=useState(""),[busy,setBusy]=useState(false);
 const ids=useId();
 useEffect(()=>{if(!project)return;let live=true;getNotify(project).then(x=>{if(live)setSt(x);}).catch(()=>{});return()=>{live=false;};},[project]);
 const can=st&&(st.channels.email||st.channels.sms),sub=st?.subscribed??{},how=[sub.email,sub.phone].filter(Boolean).join(" and ");
 const save=async(v:{email?:string;phone?:string})=>{if(!project)return;setBusy(true);setError("");
  try{setSt(await setNotify(project,v));setOpen(false);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 return <div className="flex flex-col gap-2 type-caption text-fg-secondary">
  <p>{S.wait.leave}</p>
  {can&&!open&&(how
   ?<p className="flex flex-wrap items-center gap-x-3 gap-y-1">{S.wait.notifyOn(how)}<button type="button" className="font-medium text-fg-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring" onClick={()=>setOpen(true)}>{S.wait.notifyChange}</button></p>
   :<button type="button" className="self-start font-medium text-fg-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring" onClick={()=>setOpen(true)}>{S.wait.notifyAsk}</button>)}
  {can&&open&&<form className="flex flex-col gap-2" onSubmit={e=>{e.preventDefault();void save({...(st.channels.email?{email}:{}),...(st.channels.sms?{phone}:{})});}}>
   {st.channels.email&&<div className="flex flex-col gap-1"><Label htmlFor={ids+"e"}>{S.wait.notifyEmail}</Label>
    <Input id={ids+"e"} type="email" autoComplete="email" inputMode="email" value={email} onChange={e=>setEmail(e.target.value)} maxLength={254}/></div>}
   {st.channels.sms&&<div className="flex flex-col gap-1"><Label htmlFor={ids+"p"}>{S.wait.notifyPhone}</Label>
    <Input id={ids+"p"} type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={32} placeholder="+1 415 555 0100"/></div>}
   {error&&<p role="alert" className="text-fg-primary">{error}</p>}
   <div className="flex flex-wrap gap-2">
    <Button type="submit" size="sm" disabled={busy||(!email.trim()&&!phone.trim())}>{S.wait.notifySave}</Button>
    {how&&<Button type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>void save({})}>{S.wait.notifyOff}</Button>}
   </div>
  </form>}
 </div>;
}
