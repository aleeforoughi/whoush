"use client";
import {useCallback,useEffect,useState,type ReactNode} from "react";
import Link from "next/link";
import {useRouter,useSearchParams} from "next/navigation";
import {BookOpen,CircleAlert,Download,ExternalLink,FileJson,FileText,MessagesSquare,Sparkles} from "lucide-react";
import {Alert,AlertDescription,Badge,Button,Icon,Skeleton} from "@aleeforoughi/feather-react";
import {RailShell} from "@/components/qd/studio-rail";
import {useProjects} from "@/components/qd/projects-section";
import {SiteFrame} from "@/components/qd/preview-card";
import {EarlierRow,StatusBadge,VersionList,useConfirm} from "@/components/qd/site-versions";
import {currentChoice,shownStatus} from "@/lib/qd/versions";
import {onHubChange} from "@/lib/qd/hub-sync";
import {ApiError,getHub,hubFile,restoreArtifact,type HubStatus,type HubSummary,type PilotData} from "@/lib/qd/api";
import {confirmRestore} from "@/lib/qd/pilots";
import {foundationView,templateChapter,type FoundationDoc,type FoundationView,type TemplateChapter,type TokensDoc} from "@/lib/qd/hub-view";
import {StructureOutline,TallPreview} from "@/components/qd/pilot-card";
import {PagePeek} from "@/components/qd/page-peek";
import {S} from "@/lib/qd/strings";

/** A numbered section of the brand book: the eyebrow number and title on the start column, the content beside it from `lg` (stacked below that). */
function Chapter({n,id,title,children}:{n:number;id:string;title:string;children:ReactNode}){
 return <section aria-labelledby={id} className="grid gap-6 border-t border-line-tertiary py-12 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-12">
  <div className="flex flex-col gap-1">
   <span aria-hidden="true" className="type-caption font-medium tabular-nums text-fg-tertiary">{String(n).padStart(2,"0")}</span>
   <h2 id={id} className="type-title text-fg-primary">{title}</h2>
  </div>
  <div className="flex min-w-0 flex-col gap-8">{children}</div>
 </section>;
}
function Sub({title,children}:{title:string;children:ReactNode}){
 return <div className="flex flex-col gap-3"><h3 className="type-label text-fg-secondary">{title}</h3>{children}</div>;
}

/** The specimen of a foundation version: its rendered preview, or the page itself, laid out at desktop width. */
function Specimen({project,version}:{project:string;version:number}){
 const [png,setPng]=useState(true);
 const page=hubFile(project,"foundation","brand",version,"specimen.html");
 return <div className="flex flex-col gap-2">
  {png
   // eslint-disable-next-line @next/next/no-img-element -- the studio's 1440x900 render of the specimen
   ?<img src={hubFile(project,"foundation","brand",version,"preview.png")} alt={S.hub.specimenOf(version)} onError={()=>setPng(false)} className="block h-auto w-full rounded-card bg-surface-hover"/>
   :<SiteFrame src={page} title={S.hub.specimenOf(version)} className="rounded-card"/>}
  <a href={page} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 self-start rounded-control type-caption text-(color:--whoush-primary-ink) underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
   <Icon icon={ExternalLink} size={16} aria-hidden="true" className="size-3.5"/>{S.hub.specimen}</a>
 </div>;
}

/** The foundation's design: palette in its roles, the type ladder set in the display face, spacing to scale, and the grid drawn. */
export function FoundationBook({view:f}:{view:FoundationView}){
 // The brand's own faces, so the ladder is set in them (Google Fonts; family names only).
 useEffect(()=>{
  const fams=f.families.filter(x=>/^[A-Za-z0-9 ]+$/.test(x));if(!fams.length)return;
  const link=document.createElement("link");link.rel="stylesheet";
  link.href="https://fonts.googleapis.com/css2?"+fams.map(x=>"family="+encodeURIComponent(x).replace(/%20/g,"+")+":wght@400;600").join("&")+"&display=swap";
  document.head.appendChild(link);return()=>link.remove();
 },[f.families]);
 const display=f.families[0],body=f.families[1]??f.families[0];
 return <>
  {(f.goal||f.positioning||f.audience)&&<dl className="grid gap-6 xl:grid-cols-3">
   {([[S.hub.goal,f.goal],[S.hub.audience,f.audience],[S.hub.positioning,f.positioning]] as const).filter(([,v])=>v).map(([k,v])=><div key={k} className="flex flex-col gap-1">
    <dt className="type-caption text-fg-secondary">{k}</dt><dd className="type-body-sm text-fg-primary">{v}</dd></div>)}
  </dl>}
  {(f.personality.length>0||f.voice.length>0)&&<div className="flex flex-wrap gap-2">{[...f.personality,...f.voice].map(x=><Badge key={x} variant="secondary">{x}</Badge>)}</div>}
  {f.palette.length>0&&<Sub title={S.hub.palette}>
   <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">{f.palette.map(c=><li key={c.role} className="flex flex-col overflow-hidden rounded-card border border-line-tertiary">
    <span aria-hidden="true" className="block aspect-4/3 w-full" style={{backgroundColor:c.hex??undefined}}/>
    <span className="flex flex-col gap-0.5 p-3"><span className="flex items-baseline justify-between gap-2"><span className="type-label text-fg-primary">{c.role}</span>{c.hex&&<span className="font-mono type-caption text-fg-secondary">{c.hex}</span>}</span>
     {c.value&&<span className="type-caption text-fg-secondary">{c.value}</span>}</span>
   </li>)}</ul>
  </Sub>}
  {f.sizes.length>0&&<Sub title={S.hub.typeLadder}>
   <p className="type-caption text-fg-secondary">{[display,body].filter(Boolean).join(" · ")}{f.ratio?" · "+S.hub.ratio(f.ratio):""}</p>
   <ol className="flex flex-col divide-y divide-line-tertiary">{f.sizes.map((px,i)=><li key={px+"-"+i} className="flex items-baseline gap-4 py-3">
    <span className="w-12 shrink-0 font-mono type-caption tabular-nums text-fg-secondary">{px}px</span>
    <span className="line-clamp-2 min-w-0 break-words text-fg-primary" style={{fontSize:Math.min(px,96),lineHeight:1.1,fontFamily:(i<2&&display?"\""+display+"\", ":body?"\""+body+"\", ":"")+"var(--brand-font-display)"}}>{f.sample}</span>
   </li>)}</ol>
  </Sub>}
  {f.spacing.length>0&&<Sub title={S.hub.spacing}>
   <ul className="flex flex-col gap-2">{f.spacing.map((px,i)=><li key={px+"-"+i} className="flex items-center gap-3">
    <span className="w-12 shrink-0 font-mono type-caption tabular-nums text-fg-secondary">{px}px</span>
    <span aria-hidden="true" className="h-3 rounded-control bg-primary/70" style={{width:Math.min(px,480)}}/>
   </li>)}</ul>
  </Sub>}
  {f.grid&&<Sub title={S.hub.grid}>
   <div aria-hidden="true" className="flex h-24 w-full rounded-card bg-surface-subtle" style={{paddingInline:Math.min(f.grid.margin??0,64)/2,gap:Math.min(f.grid.gutter??0,32)/2}}>
    {Array.from({length:Math.max(1,Math.min(f.grid.columns??12,24))},(_,i)=><span key={i} className="h-full flex-1 bg-primary/15"/>)}
   </div>
   <p className="type-caption text-fg-secondary">{[f.grid.columns&&S.hub.columns(f.grid.columns),f.grid.margin!=null&&S.hub.margin(f.grid.margin),f.grid.gutter!=null&&S.hub.gutter(f.grid.gutter),f.grid.max_width&&S.hub.maxWidth(f.grid.max_width)].filter(Boolean).join(" · ")}</p>
  </Sub>}
 </>;
}

/** One pilot round as a grid of its three cards: the first screen, letter, name, status and idea; each opens its live page. */
function RoundGrid({cards,current}:{cards:readonly PilotData[];/** The one current choice: only it reads "Chosen". */current:string|null}){
 return <ul className="grid grid-cols-1 gap-3 sm:grid-cols-3">{cards.map(c=>{const st=shownStatus(c.status,c.id===current);return <li key={c.id}>
     <a href={c.page} target="_blank" rel="noreferrer" aria-label={S.pilot.specimen(c.letter+", "+c.name)}
      className={"flex flex-col gap-2 rounded-card p-2 motion-hover hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring "+(st==="chosen"?"ring-2 ring-inset ring-primary":st==="earlier"?"opacity-75":"")}>
      {c.preview.kind==="image"
       // eslint-disable-next-line @next/next/no-img-element -- a pilot's rendered specimen
       ?<img src={c.preview.url} alt="" className="block aspect-16/10 w-full rounded-control bg-surface-hover object-cover object-top"/>
       :<PagePeek url={c.preview.url} className="aspect-16/10 w-full rounded-control"/>}
      <span className="flex items-center gap-2 px-1"><span className="type-caption font-medium text-fg-secondary">{c.letter}</span><span className="min-w-0 flex-1 truncate type-label text-fg-primary">{c.label?c.label.replace(/^[A-Z]\s*/,"")+" · ":""}{c.name}</span><StatusBadge status={st as HubStatus}/></span>
      <span className="line-clamp-2 px-1 type-caption text-fg-secondary">{c.idea}</span>
     </a>
    </li>;})}</ul>;
}

/**
 * The Brand Hub as a brand book (new; docs/DESIGN_SYSTEM-additions.md): the project's approved foundation set out the way a studio presents one, in
 * Whoush's tokens and type roles. It reads GET /api/projects/<p>/hub and the foundation's own files (tokens.json, foundation.json, pilot.json) under
 * /p/<p>/hub/. Every section appears only when it has content.
 */
export function BrandHub(){
 const router=useRouter(),project=useSearchParams().get("project");
 const {projects}=useProjects();
 useEffect(()=>{if(!project&&projects?.length)router.replace("/hub?project="+encodeURIComponent(projects[0].id));},[project,projects,router]);
 return <RailShell current="hub" activeProjectId={project} onProjectCreated={id=>router.push("/hub?project="+encodeURIComponent(id))}>
  <main id="main" className="scrollbar-right min-h-0 flex-1 overflow-y-auto">
   {project?<HubFor key={project} project={project}/>:projects?.length===0
    ?<div className="mx-auto flex max-w-md flex-col items-center gap-3 px-6 py-16 text-center">
     <Icon icon={BookOpen} size={32} aria-hidden="true" className="text-fg-tertiary"/>
     <h2 className="type-title text-fg-primary">{S.hub.none}</h2>
     <p className="type-body-sm text-fg-secondary">{S.hub.noneBody}</p>
     <Button render={<Link href="/"/>} nativeButton={false}><Icon icon={MessagesSquare} aria-hidden="true"/>{S.hub.toChat}</Button>
    </div>
    :<div className="mx-auto max-w-5xl p-8"><p role="status" className="type-body-sm text-fg-secondary">{S.hub.loading}</p></div>}
  </main>
 </RailShell>;
}

function HubFor({project}:{project:string}){
 const [hub,setHub]=useState<HubSummary|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true);
 const [book,setBook]=useState<FoundationView|null>(null),[restoring,setRestoring]=useState<number|null>(null);
 const [templates,setTemplates]=useState<TemplateChapter|null>(null);
 const {ask,dialog}=useConfirm();
 const load=useCallback(async()=>{
  try{
   const h=await getHub(project);setHub(h);setError("");
   if(h.approved){
    const get=async<T,>(name:string)=>{try{const r=await fetch(hubFile(project,"foundation","brand",h.approved!,name),{cache:"no-store"});return r.ok?await r.json() as T:null;}catch{return null;}};
    const [tokens,foundation,pilot]=await Promise.all([get<TokensDoc>("tokens.json"),get<FoundationDoc>("foundation.json"),get<{name?:string;type?:{sample?:string}}>("pilot.json")]);
    setBook(foundationView(tokens,foundation,pilot,h.brand?.name??project));
   }else setBook(null);
   // The approved template's own pilot.json carries its outline.
   let tPilot:{name?:string;idea?:string;structure?:unknown}|null=null;
   if(h.approved_template){try{const r=await fetch(hubFile(project,"template",h.templates?.find(t=>t.version===h.approved_template)?.kind??"landing",h.approved_template,"pilot.json"),{cache:"no-store"});tPilot=r.ok?await r.json():null;}catch{tPilot=null;}}
   setTemplates(templateChapter(h,tPilot,(kind,v,name)=>hubFile(project,"template",kind,v,name)));
  }catch{setError(S.hub.error);}
  finally{setLoading(false);}
 },[project]);
 useEffect(()=>{queueMicrotask(()=>void load());},[load]);
 // Always the latest: read again when a job ends or a choice or restore lands in the chat, and when the window comes back.
 useEffect(()=>onHubChange(project,()=>void load()),[project,load]);
 const restore=(v:number)=>void confirmRestore(v,()=>ask(S.versions.restoreTitle(v),S.versions.restoreBody,S.versions.restore),async ver=>{
  setRestoring(ver);
  try{await restoreArtifact(project,ver);await load();}
  catch(e){setError(e instanceof ApiError?(e.status===409?S.chat.busy:e.message):S.hub.error);}
  finally{setRestoring(null);}
 });
 const name=hub?.brand?.name??projects(project);
 const sites=(hub?.artifacts??[]).filter(a=>a.kind==="site");
 const empty=hub&&!hub.foundation.length&&!hub.pilots.length&&!templates;
 let n=0;
 return <div className="mx-auto flex w-full max-w-5xl flex-col px-4 pb-24 pt-8 md:px-8">
  <header className="flex flex-col gap-4 pb-12">
   <span className="inline-flex items-center gap-2 type-caption font-medium uppercase tracking-wide text-fg-secondary"><Icon icon={BookOpen} size={16} aria-hidden="true" className="size-4"/>{S.hub.title}</span>
   {loading&&!hub?<Skeleton aria-label={S.hub.loading} className="h-14 w-2/3"/>:<h1 className="type-display break-words text-fg-primary">{name}</h1>}
   {hub&&<div className="flex flex-wrap items-center gap-2">
    {hub.brand&&<Badge variant="secondary">{S.hub.state(hub.brand.state)}</Badge>}
    {hub.approved?<Badge>{S.hub.approvedV(hub.approved)}</Badge>:<Badge variant="outline">{S.hub.noApproved}</Badge>}
    {sites.length>0&&<span className="type-caption text-fg-secondary">{S.hub.count(sites.length,"site version","site versions")}</span>}
   </div>}
  </header>
  {error&&<Alert variant="destructive" role="alert" className="mb-8"><Icon icon={CircleAlert} aria-hidden="true"/><AlertDescription>{error}</AlertDescription></Alert>}
  {empty&&<div className="flex flex-col items-start gap-4 rounded-card border border-line-tertiary bg-surface-subtle p-8">
   <p className="type-title text-fg-primary">{S.hub.empty}</p>
   <Button render={<Link href={"/?project="+encodeURIComponent(project)}/>} nativeButton={false}><Icon icon={Sparkles} aria-hidden="true"/>{S.hub.askPilots}</Button>
  </div>}
  {hub?.approved&&<Chapter n={++n} id="foundation" title={S.hub.foundation}>
   <Specimen project={project} version={hub.approved}/>
   {book&&<FoundationBook view={book}/>}
  </Chapter>}
  {templates&&<Chapter n={++n} id="templates" title={S.hub.templates}>
   {templates.approved&&<div className="flex flex-col gap-4">
    <div className="flex flex-wrap items-center gap-2"><h3 className="type-title text-fg-primary">{templates.approved.name}</h3><Badge>{S.hub.approvedTemplate(templates.approved.version)}</Badge></div>
    {templates.approved.idea&&<p className="type-body-sm text-fg-primary">{templates.approved.idea}</p>}
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
     {templates.approved.structure.length>0&&<Sub title={S.pilot.structure}><StructureOutline structure={templates.approved.structure}/></Sub>}
     <TallPreview desktop={templates.approved.desktop} phone={templates.approved.phone} name={S.hub.templateOf(templates.approved.version)}/>
    </div>
    <a href={templates.approved.skeleton} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 self-start rounded-control type-caption text-(color:--whoush-primary-ink) underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
     <Icon icon={ExternalLink} size={16} aria-hidden="true" className="size-3.5"/>{S.pilot.skeleton(templates.approved.name||S.hub.templateOf(templates.approved.version))}</a>
   </div>}
   {templates.history.length>0&&<Sub title={S.hub.templateHistory}>
    {(()=>{const row=(t:typeof templates.history[number])=><li key={t.version} className="flex items-center gap-3 py-3">
     <span className="w-8 shrink-0 type-label tabular-nums text-fg-primary">{S.versions.v(t.version)}</span>
     <span className="min-w-0 flex-1 truncate type-body-sm text-fg-primary">{t.name??""}</span>
     <StatusBadge status={shownStatus(t.status,t.version===templates.approved?.version) as HubStatus}/>
    </li>;const [first,...rest]=templates.history;
     return <><ul className="flex flex-col divide-y divide-line-tertiary">{row(first)}</ul>
      {rest.length>0&&<EarlierRow label={S.lineage.earlierVersions(rest.length)}><ul className="flex flex-col divide-y divide-line-tertiary">{rest.map(row)}</ul></EarlierRow>}</>;})()}
   </Sub>}
   {(()=>{const cur=currentChoice(templates.rounds),[latest,...older]=[...templates.rounds].reverse();return latest&&<>
    <Sub title={S.hub.templateRounds+" · "+S.pilot.countTemplates(latest.cards.length)}><RoundGrid cards={latest.cards} current={cur}/></Sub>
    {older.length>0&&<EarlierRow label={S.lineage.earlierDirections(older.reduce((n,r)=>n+r.cards.length,0))}>{older.map(r=><RoundGrid key={r.kind} cards={r.cards} current={cur}/>)}</EarlierRow>}</>;})()}
  </Chapter>}
  {hub&&hub.foundation.length>0&&<Chapter n={++n} id="history" title={S.hub.history}>
   {(()=>{const all=[...hub.foundation].reverse(),open=all.find(f=>f.version===hub.approved)??all[0],rest=all.filter(f=>f!==open);
    const row=(f:typeof all[number])=><li key={f.version} className="flex items-center gap-3 py-3">
    <span className="w-8 shrink-0 type-label tabular-nums text-fg-primary">{S.versions.v(f.version)}</span>
    <span className="min-w-0 flex-1 truncate type-body-sm text-fg-primary">{f.name??""}</span>
    <StatusBadge status={shownStatus(f.status,f.version===hub.approved) as HubStatus}/>
    <a href={hubFile(project,"foundation","brand",f.version,"specimen.html")} target="_blank" rel="noreferrer" aria-label={S.hub.specimenOf(f.version)} title={S.hub.specimenOf(f.version)}
     className="hit-area flex size-8 items-center justify-center rounded-control text-fg-secondary motion-hover hover:bg-surface-hover hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"><Icon icon={ExternalLink} size={16} aria-hidden="true"/></a>
   </li>;
    return <><ul className="flex flex-col divide-y divide-line-tertiary">{row(open)}</ul>
     {rest.length>0&&<EarlierRow label={S.lineage.earlierVersions(rest.length)}><ul className="flex flex-col divide-y divide-line-tertiary">{rest.map(row)}</ul></EarlierRow>}</>;})()}
  </Chapter>}
  {hub&&hub.pilots.length>0&&<Chapter n={++n} id="rounds" title={S.hub.rounds}>
   {/* Only the current choice (else the latest set) shows open; every earlier direction folds behind one quiet row. */}
   {(()=>{const cur=currentChoice(hub.pilots),all=[...hub.pilots].reverse(),pick=all.flatMap(r=>r.cards).find(c=>c.id===cur);
    const open=pick?[pick]:all[0]?.cards??[],earlier=all.map(r=>({...r,cards:r.cards.filter(c=>!open.includes(c))})).filter(r=>r.cards.length);
    return <><Sub title={pick?S.pilot.current:S.pilot.title+" · "+S.pilot.count(open.length)}><RoundGrid cards={open} current={cur}/></Sub>
     {earlier.length>0&&<EarlierRow label={S.lineage.earlierDirections(earlier.reduce((n,r)=>n+r.cards.length,0))}>{earlier.map(r=><RoundGrid key={r.kind} cards={r.cards} current={cur}/>)}</EarlierRow>}</>;})()}
  </Chapter>}
  {sites.length>0&&<Chapter n={++n} id="sites" title={S.hub.sites}>
   <VersionList versions={sites} onRestore={restore} restoring={restoring}/>
  </Chapter>}
  {hub?.approved&&<Chapter n={++n} id="downloads" title={S.hub.downloads}>
   <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
    {([["tokens.json",S.hub.tokens,FileJson],["foundation.json",S.hub.foundationFile,FileJson],["specimen.html",S.hub.specimen,FileText]] as const).map(([file,label,icon])=><li key={file}>
     <Button variant="outline" render={<a href={hubFile(project,"foundation","brand",hub.approved!,file)} download={project+"-foundation-v"+hub.approved+"-"+file}/>} nativeButton={false}>
      <Icon icon={icon} aria-hidden="true"/>{label}<Icon icon={Download} aria-hidden="true"/></Button>
    </li>)}
   </ul>
  </Chapter>}
  <div className="border-t border-line-tertiary pt-8">
   <Button variant="ghost" render={<Link href={"/?project="+encodeURIComponent(project)}/>} nativeButton={false}><Icon icon={MessagesSquare} aria-hidden="true"/>{S.hub.toChat}</Button>
  </div>
  {dialog}
 </div>;
}
/** A project's title from the rail's list while the hub loads. */
function projects(id:string){return id.replace(/-/g," ");}
