/**
 * The artboards' tools, Figma style (the owner, 2026-11-22: "add a hand icon like figma in tool bar ... holding space changes the mode to hand"): Move
 * (V), Hand (H) and Comment (C), exactly one active. Holding Space is Hand for as long as it is held, then the tool before it comes back. Keys count
 * only when the canvas has focus or the pointer is over it, never while typing in a field, and never inside an artboard's own page (its keys stay its
 * own: a page that uses Space gets it). Pure; safe in the browser and in tests.
 */
export type Tool="move"|"hand"|"comment";
export type ToolState={tool:Tool;/** While Space is held: the tool to go back to. */held:Tool|null};
export const initialTools=(tool:Tool="move"):ToolState=>({tool,held:null});
export type ToolKey={key:string;type:"down"|"up";repeat?:boolean;
 /** Focus is in a text field (the composer, the chat). */inField?:boolean;/** Ctrl, Cmd or Alt held: a browser or app shortcut, not a tool. */mod?:boolean;
 /** Comment is not offered here. */noComment?:boolean};
/** One key: the next tool state and whether the key was the canvas's (then its default, such as Space scrolling the page, is stopped). */
export function toolKey(s:ToolState,k:ToolKey):{state:ToolState;handled:boolean}{
 if(k.inField||k.mod)return {state:s,handled:false};
 const key=k.key.length===1?k.key.toLowerCase():k.key;
 if(key===" "||key==="Spacebar"){
  if(k.type==="down"){if(s.held!==null||k.repeat)return {state:s,handled:true};return s.tool==="hand"?{state:s,handled:true}:{state:{tool:"hand",held:s.tool},handled:true};}
  return s.held!==null?{state:{tool:s.held,held:null},handled:true}:{state:s,handled:false};
 }
 if(k.type!=="down"||k.repeat)return {state:s,handled:false};
 const pick=(tool:Tool)=>({state:{tool,held:null},handled:true});
 if(key==="v")return pick("move");
 if(key==="h")return pick("hand");
 if(key==="c")return k.noComment?{state:s,handled:false}:pick("comment");
 if(key==="Escape"&&s.tool==="comment")return pick("move");
 return {state:s,handled:false};
}
/** A tool chosen with its button: that tool (a held Space is let go of). */
export const chooseTool=(_s:ToolState,tool:Tool):ToolState=>({tool,held:null});
/** Whether focus is in a text field (keys then belong to it). */
export const isField=(el:Element|null|undefined)=>Boolean(el&&(el.closest?.("textarea,input,select,[contenteditable=''],[contenteditable=true]")));
