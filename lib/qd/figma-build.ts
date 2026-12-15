/**
 * The Figma build (owner, 2026-11-26: "like a designer really is designing ... every piece that is adding, moving, setting alignments, typing, creating
 * images ... like real Figma"). When a new version of a draft arrives on the artboard Qooler works on, its real elements are put down one by one in
 * document order, parents before children: a frame is drawn out, an auto layout shows its gaps, text is typed, an image is made in its box, a button is
 * drawn then labelled. Every mark the person sees is measured from the real page: its box, its computed font, size, weight and fill, the real gap and
 * padding, and an alignment guide only where two edges really line up. Nothing is invented; only the order and the pace are staged. Reduced motion: no
 * build, the page fades in (workspace.tsx).
 */

export type BuildKind="frame"|"layout"|"text"|"image"|"button";
export type Box={x:number;y:number;w:number;h:number};
/** A measured line on the artboard: a spacing (red, with its number) or an alignment (pink, edge to edge). */
export type Guide={kind:"space"|"align";x1:number;y1:number;x2:number;y2:number;label?:string};
/** What the overlay draws for the step Qooler is on, in frame pixels. */
export type BuildMark={seq:number;kind:BuildKind;name:string;box:Box;props:string[];guides:Guide[];gaps:Box[];phase:"draw"|"type"|"make"|"done"};

/** Elements that can be typed (their own text), images and films, controls, and the boxes that hold them. */
const TEXT="h1,h2,h3,h4,h5,h6,p,li,blockquote,figcaption,label,dt,dd,small";
const MEDIA="img,video,picture,svg,canvas,[data-q-media]";
const CONTROL="a,button,input,textarea,select";
const FRAME="section,header,footer,nav,main>div,article,aside,form,figure,[data-composed],[data-slot=section]";
/** A cap per version: past it the rest arrive together (a long page is still built in seconds, never minutes). */
export const BUILD_CAP=72;

const own=(el:Element)=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent??"").join("").replace(/\s+/g," ").trim();

/** What a real element is, as a designer would put it down. */
export function kindOf(el:Element,display:string,children:number):BuildKind|null{
 const t=el.tagName.toLowerCase();
 if(el.matches(MEDIA))return "image";
 if(el.matches(CONTROL))return "button";
 if(el.matches(TEXT)||(own(el)&&!children))return own(el)||el.textContent?.trim()?"text":null;
 if(el.matches(FRAME)||t==="section")return "frame";
 if((display.includes("flex")||display.includes("grid"))&&children>=2)return "layout";
 return null;
}

/** The name in the Layers panel: the design's own name for it where it has one, else what it is ("Heading 1", "Button", "Auto layout"). */
export function layerName(el:Element,kind:BuildKind):string{
 const d=(el as HTMLElement).dataset??{};
 const named=d.qxName??d.composed??d.block??(d.slot&&d.slot!=="section"?d.slot:undefined)??(el.id&&!/^q|^:r/.test(el.id)?el.id:undefined);
 const t=el.tagName.toLowerCase();
 const what=kind==="text"?(/^h[1-6]$/.test(t)?"Heading "+t[1]:t==="li"?"List item":t==="blockquote"?"Quote":"Text"):
  kind==="image"?(t==="video"?"Film":t==="svg"?"Vector":"Image"):kind==="button"?(t==="a"?"Link":t==="input"||t==="textarea"?"Input":"Button"):
  kind==="layout"?"Auto layout":"Frame";
 if(!named)return what;
 const nice=String(named).replace(/[-_]+/g," ").replace(/\b\w/g,c=>c.toUpperCase()).slice(0,28);
 return kind==="frame"?nice:nice+" / "+what;
}

/** rgb(…) to #rrggbb (alpha dropped); transparent is "". */
export function hex(c:string):string{
 const m=c.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+%?))?/);
 if(!m)return "";
 if(m[4]!==undefined&&parseFloat(m[4])===0)return "";
 return "#"+[m[1],m[2],m[3]].map(v=>Math.round(Number(v)).toString(16).padStart(2,"0")).join("").toUpperCase();
}
/** The face as a designer names it: the first family, without "Variable" or quotes. */
export const faceName=(family:string)=>(family.split(",")[0]??"").replace(/["']/g,"").replace(/\s+Variable$/i,"").trim();
const px=(v:string)=>Math.round(parseFloat(v)||0);

type Style=Pick<CSSStyleDeclaration,"fontFamily"|"fontSize"|"fontWeight"|"lineHeight"|"color"|"backgroundColor"|"borderRadius"|"display"|"flexDirection"|"rowGap"|"columnGap"|"paddingTop"|"paddingLeft"|"gridTemplateColumns"|"letterSpacing">;

/** The real properties shown beside the selection, like Figma's right panel in one line each. */
export function propsOf(kind:BuildKind,s:Style,box:Box):string[]{
 const out:string[]=[];
 if(kind==="text"||kind==="button"){
  const lh=s.lineHeight==="normal"?"Auto":px(s.lineHeight)+"";
  out.push(faceName(s.fontFamily)+" · "+(Number(s.fontWeight)>=600?"Bold "+s.fontWeight:s.fontWeight)+"");
  out.push(px(s.fontSize)+" / "+lh+(s.letterSpacing&&s.letterSpacing!=="normal"&&parseFloat(s.letterSpacing)!==0?" · "+(Math.round(parseFloat(s.letterSpacing)*10)/10)+" ls":""));
  const c=hex(s.color);if(c)out.push("Text "+c);
 }
 if(kind==="layout"){
  const grid=s.display.includes("grid"),cols=grid?s.gridTemplateColumns.split(" ").filter(Boolean).length:0;
  out.push(grid?"Grid · "+cols+" col"+(cols===1?"":"s"):"Auto layout "+(s.flexDirection.startsWith("column")?"↓":"→"));
  const g=px(grid?s.columnGap:s.flexDirection.startsWith("column")?s.rowGap:s.columnGap)||px(s.rowGap);
  if(g)out.push("Gap "+g);
 }
 if(kind==="frame"||kind==="button"||kind==="layout"){
  const f=hex(s.backgroundColor);if(f)out.push("Fill "+f);
  const p=px(s.paddingTop),pl=px(s.paddingLeft);if(kind!=="button"&&(p||pl))out.push("Padding "+(p===pl?p:p+" "+pl));
 }
 const r=px(s.borderRadius);if(r&&kind!=="text")out.push("Radius "+r);
 // The size is on its own pill under the selection; the inspector repeats it only when it has nothing else to say.
 if(!out.length)out.push("W "+Math.round(box.w)+"  H "+Math.round(box.h));
 return out.slice(0,4);
}

/**
 * The guides for a placed element, all measured: its distance to the parent frame's left and top edges (when it sits inside it), the space to the
 * sibling before it, and a pink alignment line where its left edge, centre or right edge lines up with that sibling's (within 1 px).
 */
export function guidesFor(box:Box,parent:Box|null,prev:Box|null):Guide[]{
 const g:Guide[]=[];
 const cy=box.y+box.h/2,cx=box.x+box.w/2;
 if(parent){
  const dl=Math.round(box.x-parent.x);
  if(dl>=4&&dl<=400)g.push({kind:"space",x1:parent.x,y1:cy,x2:box.x,y2:cy,label:String(dl)});
 }
 if(prev){
  const gap=Math.round(box.y-(prev.y+prev.h));
  if(gap>=2&&gap<=320&&box.x<prev.x+prev.w&&prev.x<box.x+box.w)g.push({kind:"space",x1:cx,y1:prev.y+prev.h,x2:cx,y2:box.y,label:String(gap)});
  else if(parent){const dt=Math.round(box.y-parent.y);if(dt>=4&&dt<=400)g.push({kind:"space",x1:cx,y1:parent.y,x2:cx,y2:box.y,label:String(dt)});}
  const top=Math.min(prev.y,box.y),bot=Math.max(prev.y+prev.h,box.y+box.h);
  if(Math.abs(prev.x-box.x)<=1)g.push({kind:"align",x1:box.x,y1:top,x2:box.x,y2:bot});
  else if(Math.abs(prev.x+prev.w/2-cx)<=1)g.push({kind:"align",x1:cx,y1:top,x2:cx,y2:bot});
  else if(Math.abs(prev.x+prev.w-(box.x+box.w))<=1)g.push({kind:"align",x1:box.x+box.w,y1:top,x2:box.x+box.w,y2:bot});
 }else if(parent){const dt=Math.round(box.y-parent.y);if(dt>=4&&dt<=400)g.push({kind:"space",x1:cx,y1:parent.y,x2:cx,y2:box.y,label:String(dt)});}
 return g;
}

/** The gaps of an auto layout, between its children's real boxes (Figma's pink hatched gap). */
export function gapsOf(children:Box[],column:boolean):Box[]{
 const out:Box[]=[];
 for(let i=1;i<children.length&&out.length<8;i++){const a=children[i-1],b=children[i];
  if(column){const h=b.y-(a.y+a.h);if(h>=2)out.push({x:Math.min(a.x,b.x),y:a.y+a.h,w:Math.max(a.x+a.w,b.x+b.w)-Math.min(a.x,b.x),h});}
  else{const w=b.x-(a.x+a.w);if(w>=2&&Math.abs(a.y-b.y)<a.h)out.push({x:a.x+a.w,y:Math.min(a.y,b.y),w,h:Math.max(a.y+a.h,b.y+b.h)-Math.min(a.y,b.y)});}
 }
 return out;
}

/**
 * How long each kind of step takes, compressed when a version has many new pieces, so a page is built at a designer's quick pace and never drags:
 * about 5 to 25 s for a whole page, a second or two for a small change.
 */
export function stepMs(kind:BuildKind,count:number):number{
 const base={frame:420,layout:340,text:180,image:620,button:380}[kind];
 const k=count>48?.55:count>28?.75:1;
 return Math.round(base*k);
}

/** A stable key for an element across versions of the same page: its path of tags and indexes, so only what is new is built again. */
export function keyOf(el:Element):string{
 const parts:string[]=[];let e:Element|null=el;
 while(e&&e.tagName&&e.tagName!=="BODY"&&parts.length<12){const p:Element|null=e.parentElement;const i=p?[...p.children].indexOf(e):0;
  parts.push(e.tagName.toLowerCase()+i+((e as HTMLElement).dataset?.composed?"="+(e as HTMLElement).dataset.composed:""));e=p;}
 return parts.reverse().join("/");
}

export type BuildNode={el:HTMLElement;kind:BuildKind;key:string;depth:number};

/**
 * The pieces of a page to put down, in document order with parents first: visible elements only (wider and taller than 6 px), each typed by
 * kindOf, nothing inside a text, image or control twice. Library sections hidden behind a composed one are skipped (they are not shown).
 */
export function buildTargets(doc:Document,cap=BUILD_CAP):BuildNode[]{
 const win=doc.defaultView;if(!win||!doc.body)return [];
 const out:BuildNode[]=[];
 const walk=(el:Element,depth:number,inLeaf:boolean)=>{
  if(out.length>=cap*2)return;
  const he=el as HTMLElement;
  if(el.tagName==="SCRIPT"||el.tagName==="STYLE"||el.tagName==="TEMPLATE"||el.tagName==="NOSCRIPT"||he.dataset?.qPill!==undefined)return;
  const s=win.getComputedStyle(el);
  if(s.display==="none"||s.visibility==="hidden")return;
  const r=el.getBoundingClientRect();
  const kids=[...el.children].filter(c=>c.getBoundingClientRect().width>0);
  let leaf=inLeaf;
  if(!inLeaf&&r.width>6&&r.height>6&&el!==doc.body){
   const k=kindOf(el,s.display,kids.length);
   if(k){out.push({el:he,kind:k,key:keyOf(el),depth});if(k==="text"||k==="image"||k==="button")leaf=true;}
  }
  if(el.tagName==="svg"||el.tagName==="SVG")return;
  for(const c of el.children)walk(c,depth+1,leaf);
 };
 walk(doc.body,0,false);
 // Past the cap, the deepest small pieces go first: frames, layouts and headings stay steps of their own.
 if(out.length<=cap)return out;
 const rank=(n:BuildNode)=>n.kind==="frame"?0:n.kind==="layout"?1:/^H[1-3]$/.test(n.el.tagName)?1:n.kind==="image"?2:n.kind==="button"?3:4;
 const keep=new Set([...out].sort((a,b)=>rank(a)-rank(b)||a.depth-b.depth).slice(0,cap));
 return out.filter(n=>keep.has(n));
}

/**
 * How much to speed a version up so it fits its budget (the owner, 2026-11-26: the build should feel fast and detailed, and land before the device
 * check starts): the steps' own pace plus their typing (at text-typing's rate), scaled down when they would run over, never slowed below that pace.
 */
export function buildScale(steps:readonly {kind:BuildKind;chars:number}[],budgetMs:number):number{
 const typing=(c:number)=>c?c/Math.max(50,Math.ceil(c/1.5))*1000:0;
 const est=steps.reduce((t,s)=>t+stepMs(s.kind,steps.length)+typing(s.chars)+80,0);
 return est>budgetMs?Math.max(.08,budgetMs/est):1;
}
