"use client";
import {Frame,Image as ImageIcon,LayoutPanelTop,RectangleHorizontal,Type} from "lucide-react";
import {Icon} from "@aleeforoughi/feather-react";
import type {BuildKind,BuildMark,Guide} from "@/lib/qd/figma-build";

/** Content pixels to screen pixels inside the workspace's overlay (the container sets --z to the camera's zoom), so strokes stay 1 px crisp. */
const at=(x:number,y:number)=>"translate3d(calc("+x+"px * var(--z,1)),calc("+y+"px * var(--z,1)),0)";
const zw=(v:number)=>"calc("+v+"px * var(--z,1))";
const KIND_ICON:Record<BuildKind,typeof Frame>={frame:Frame,layout:LayoutPanelTop,text:Type,image:ImageIcon,button:RectangleHorizontal};
/** Figma's measurement red and smart-guide magenta: the one place the canvas speaks the tool's own colours, so they read as guides, not design. */
const SPACE="rgb(242 72 34)",ALIGN="rgb(255 0 153)";

function GuideLine({g,ox,oy}:{g:Guide;ox:number;oy:number}){
 const c=g.kind==="space"?SPACE:ALIGN,horiz=Math.abs(g.y2-g.y1)<Math.abs(g.x2-g.x1);
 const x=Math.min(g.x1,g.x2)+ox,y=Math.min(g.y1,g.y2)+oy,len=horiz?Math.abs(g.x2-g.x1):Math.abs(g.y2-g.y1);
 return <span className="absolute start-0 top-0" style={{transform:at(x,y)}}>
  <span className="absolute start-0 top-0" style={horiz?{width:zw(len),height:1,background:c}:{width:1,height:zw(len),background:c}}/>
  {g.kind==="space"&&<>{/* the end ticks, like Figma's measurement */}
   <span className="absolute" style={horiz?{left:0,top:-3,width:1,height:7,background:c}:{left:-3,top:0,width:7,height:1,background:c}}/>
   <span className="absolute" style={horiz?{left:zw(len),top:-3,width:1,height:7,background:c}:{left:-3,top:zw(len),width:7,height:1,background:c}}/>
  </>}
  {g.label&&<span className="absolute whitespace-nowrap rounded-control px-1 text-[11px] font-medium leading-4 tabular-nums text-white"
   style={{background:c,...(horiz?{left:"calc("+zw(len/2)+" - 50%)",top:4}:{left:6,top:"calc("+zw(len/2)+" - 8px)"})}}>{g.label}</span>}
 </span>;
}

/**
 * The marks of the Figma build on the frame Qooler is putting together (lib/figma-build.ts): the piece's layer name above it with its kind, its real
 * size below it, its real properties in a small inspector beside it, the measured spacing (red, with numbers), alignment (magenta) and an auto
 * layout's gaps (hatched). All at screen size, outside the zoomed page. The selection itself and the cursor are DesignerCursor's.
 */
export function FigmaMarks({frame,mark}:{frame:{x:number;y:number;w:number;h:number};mark:BuildMark}){
 const ox=frame.x,oy=frame.y,b=mark.box;
 const x=ox+b.x,y=oy+b.y;
 // Only what falls on the frame: a piece scrolled off the artboard is not marked over the workspace.
 const visible=b.y+b.h>0&&b.y<frame.h&&b.w>0;
 if(!visible)return null;
 const right=b.x+b.w+12+180<frame.w;
 return <div key={mark.seq} className="qooler-fade-in absolute inset-0">
  {mark.gaps.map((g,i)=><span key={i} className="absolute start-0 top-0" style={{width:zw(g.w),height:zw(g.h),transform:at(ox+g.x,oy+g.y),
   background:"repeating-linear-gradient(135deg,color-mix(in srgb,"+ALIGN+" 30%,transparent) 0 2px,transparent 2px 6px)",outline:"1px solid color-mix(in srgb,"+ALIGN+" 55%,transparent)"}}/>)}
  {mark.guides.map((g,i)=><GuideLine key={i} g={g} ox={ox} oy={oy}/>)}
  {/* the layer name, Figma's selection label */}
  <span className="absolute start-0 top-0 flex max-w-64 items-center gap-1 whitespace-nowrap rounded-control bg-primary px-1.5 text-[11px] font-medium leading-[18px] text-primary-foreground"
   style={{transform:"translate3d(calc("+x+"px * var(--z,1)),calc("+y+"px * var(--z,1) - 100% - 4px),0)"}}>
   <Icon icon={KIND_ICON[mark.kind]} size={16} aria-hidden="true" className="size-3 shrink-0"/><span className="truncate">{mark.name}</span>
  </span>
  {/* the real size, centred under it */}
  <span className="absolute start-0 top-0 whitespace-nowrap rounded-control bg-primary px-1.5 text-[11px] font-medium leading-[18px] tabular-nums text-primary-foreground"
   style={{transform:"translate3d(calc("+(x+b.w/2)+"px * var(--z,1) - 50%),calc("+(y+b.h)+"px * var(--z,1) + 6px),0)"}}>{Math.round(b.w)+" × "+Math.round(b.h)}</span>
  {/* the inspector: its real values, beside it */}
  {mark.props.length>0&&<span className="absolute start-0 top-0 flex min-w-36 flex-col gap-0.5 rounded-control border border-line-secondary bg-popover/95 px-2 py-1.5 text-[11px] leading-4 tabular-nums text-popover-foreground shadow-md backdrop-blur-sm"
   style={{transform:right?"translate3d(calc("+(x+b.w)+"px * var(--z,1) + 12px),calc("+y+"px * var(--z,1)),0)":"translate3d(calc("+x+"px * var(--z,1) - 100% - 12px),calc("+y+"px * var(--z,1)),0)"}}>
   {mark.props.map((p,i)=>{const sw=p.match(/#[0-9A-F]{6}/);return <span key={i} className={"flex items-center gap-1.5 whitespace-nowrap "+(i?"text-fg-secondary":"font-medium")}>
    {sw&&<span aria-hidden="true" className="inline-block size-2.5 shrink-0 rounded-control border border-line-secondary" style={{background:sw[0]}}/>}{p}</span>;})}
  </span>}
 </div>;
}
