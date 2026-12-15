/**
 * The Brand Hub's foundation as a brand book: palette roles, the type ladder, spacing and grid, read from the foundation version's own files
 * (foundation.json, qooler.foundation/1; tokens.json, feather-tokens/2; pilot.json). Pure: missing or malformed parts are simply left out.
 */
import type {HubSummary,PilotData,TemplateSlot} from "./api";

export type TokensDoc={colors?:Record<string,unknown>;typography?:{fontFamily?:{display?:string;body?:string}}};
export type FoundationDoc={goal?:string;audience?:string;positioning?:string;personality?:unknown;voice?:unknown;palette_roles?:Record<string,unknown>;
 type_hierarchy?:{ratio?:number;sizes?:unknown;families?:unknown};spacing?:unknown;grid?:{columns?:number;margin?:number;gutter?:number;max_width?:number}};
export type FoundationView={name:string;goal?:string;audience?:string;positioning?:string;personality:string[];voice:string[];
 palette:{role:string;value:string;hex:string|null}[];families:string[];ratio?:number;sizes:number[];sample:string;spacing:number[];
 grid:{columns?:number;margin?:number;gutter?:number;max_width?:number}|null};

const HEX=/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/i;
const strings=(v:unknown)=>Array.isArray(v)?v.filter((x):x is string=>typeof x==="string"&&x.trim()!=="").map(x=>x.trim()):[];
const numbers=(v:unknown)=>Array.isArray(v)?v.filter((x):x is number=>typeof x==="number"&&Number.isFinite(x)&&x>0):[];
const text=(v:unknown)=>typeof v==="string"&&v.trim()?v.trim():undefined;
const title=(k:string)=>k.replace(/[_-]+/g," ").replace(/\b\w/g,c=>c.toUpperCase());

/**
 * The palette in its roles: each role of foundation.json with the colour it names (a hex in its value, or the tokens.json colour of the same name);
 * without roles, tokens.json's colours. Type: the families, the ratio and the sizes largest first; spacing smallest first.
 */
export function foundationView(tokens:TokensDoc|null,f:FoundationDoc|null,pilot:{name?:string;type?:{sample?:string}}|null,fallbackName:string):FoundationView{
 const colors=tokens?.colors&&typeof tokens.colors==="object"?tokens.colors:{};
 // The hex may sit in the role's name ("Bone #F4EDE0": "page ground") or in its value ("ground": "#F4EDE0 Bone"); else tokens.json's colour of that name.
 const colorOf=(k:string,v:unknown)=>{const m=HEX.exec(k)??HEX.exec(typeof v==="string"?v:"");if(m)return m[0].toUpperCase();const t=colors[k];return typeof t==="string"&&HEX.test(t)?HEX.exec(t)![0].toUpperCase():null;};
 const roles=f?.palette_roles&&typeof f.palette_roles==="object"?Object.entries(f.palette_roles):[];
 const palette=(roles.length?roles:Object.entries(colors)).map(([k,v])=>{const hex=colorOf(k,v);
  return {role:title(k.replace(HEX,"").trim())||hex||k,value:(typeof v==="string"?v:"").replace(HEX,"").trim(),hex};}).filter(c=>c.hex||c.value).slice(0,12);
 const fam=strings(f?.type_hierarchy?.families);
 const families=fam.length?fam:[tokens?.typography?.fontFamily?.display,tokens?.typography?.fontFamily?.body].filter((x):x is string=>Boolean(x)).filter((x,i,a)=>a.indexOf(x)===i);
 const g=f?.grid&&typeof f.grid==="object"?f.grid:null;
 return {name:pilot?.name??fallbackName,goal:text(f?.goal),audience:text(f?.audience),positioning:text(f?.positioning),personality:strings(f?.personality),voice:strings(f?.voice),
  palette,families,ratio:typeof f?.type_hierarchy?.ratio==="number"?f.type_hierarchy.ratio:undefined,
  sizes:[...numbers(f?.type_hierarchy?.sizes)].sort((a,b)=>b-a).slice(0,6),sample:text(pilot?.type?.sample)??pilot?.name??fallbackName,
  spacing:[...numbers(f?.spacing)].sort((a,b)=>a-b).slice(0,10),grid:g&&(g.columns||g.margin||g.gutter||g.max_width)?g:null};
}

export type TemplateChapter={
 /** The approved template, with its outline and previews, or null when none is approved yet. */
 approved:{version:number;name:string;idea?:string;structure:TemplateSlot[];desktop:string;phone:string;skeleton:string}|null;
 history:{version:number;status:string;name?:string|null}[];rounds:{round:number;kind:string;cards:PilotData[]}[]};
/**
 * The Brand Hub's "Page templates" chapter: the approved landing template (its pilot.json gives the outline), its history newest first, and the
 * template pilot rounds newest first. Null when the hub has no templates and no template rounds, so the chapter does not appear.
 */
export function templateChapter(hub:HubSummary|null,approvedPilot:{name?:string;idea?:string;structure?:unknown}|null,fileUrl:(kind:string,version:number,name:string)=>string):TemplateChapter|null{
 const list=hub?.templates??[],rounds=hub?.template_pilots??[];
 if(!list.length&&!rounds.length)return null;
 const v=hub?.approved_template??null,entry=v?list.find(t=>t.version===v):undefined,kind=entry?.kind??list[0]?.kind??"landing";
 const structure=Array.isArray(approvedPilot?.structure)?(approvedPilot!.structure as unknown[]).flatMap(x=>x&&typeof x==="object"&&typeof (x as TemplateSlot).slot==="string"&&(x as TemplateSlot).slot.trim()?[{slot:(x as TemplateSlot).slot.trim(),purpose:String((x as TemplateSlot).purpose??"").trim()}]:[]):[];
 return {
  approved:v?{version:v,name:approvedPilot?.name??entry?.name??"",idea:approvedPilot?.idea,structure,desktop:fileUrl(kind,v,"preview.png"),phone:fileUrl(kind,v,"preview-phone.png"),skeleton:fileUrl(kind,v,"skeleton.html")}:null,
  history:[...list].sort((a,b)=>b.version-a.version).map(t=>({version:t.version,status:t.status,name:t.name})),
  rounds:rounds.map(r=>({round:Number(r.kind.split("-r").pop())||1,kind:r.kind,cards:r.cards})).sort((a,b)=>b.round-a.round)};
}
