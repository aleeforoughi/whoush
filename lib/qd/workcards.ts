/**
 * The work cards of a running turn (pure): whatever Qooler is working on is always the last thing above the composer. A focus to another place opens
 * that widget as a new card at the bottom and makes it active; the previous work card shrinks to "Paused" in place; a finished widget card collapses to
 * a one-line receipt (still openable). Resuming moves the work card back to the bottom (the view animates the move).
 */
import type {WidgetSpec} from "./widgets";

export type CardState="active"|"paused"|"receipt";
export type WorkCard={id:string;spec:WidgetSpec;state:CardState;order:number;
 /** The receipt line, when collapsed: what Qooler said last while it worked there. */receipt?:string;
 /** Why it opened: Qooler went to work there, or the person pointed. */reason?:"working"|"direction"|"resuming"};

const nextOrder=(cards:readonly WorkCard[])=>cards.reduce((m,c)=>Math.max(m,c.order),0)+1;
/** The cards in the order they show, the active one last. */
export const ordered=(cards:readonly WorkCard[])=>[...cards].sort((a,b)=>a.order-b.order);
export const activeCard=(cards:readonly WorkCard[])=>cards.find(c=>c.state==="active")??null;

/** The turn starts with its work card (the live progress, or the canvas) active. */
export const startCards=(work:WidgetSpec):WorkCard[]=>[{id:"work",spec:work,state:"active",order:1}];

/**
 * A focus: the named place opens (or comes back) at the bottom and becomes active. The card that was active pauses if it is the work card, or
 * collapses to its receipt if it is a widget Qooler has finished with (`lastCaption` is its receipt line).
 */
export function focusCard(cards:readonly WorkCard[],spec:WidgetSpec,reason:WorkCard["reason"],lastCaption?:string):WorkCard[]{
 const order=nextOrder(cards),was=activeCard(cards);
 if(was&&was.spec.key===spec.key)return cards.map(c=>c===was?{...c,reason}:c);
 const settled=cards.map(c=>c.state!=="active"?c:c.id==="work"?{...c,state:"paused" as const}:{...c,state:"receipt" as const,receipt:receiptLine(c,lastCaption)});
 const existing=settled.find(c=>c.spec.key===spec.key);
 if(existing)return settled.map(c=>c===existing?{...c,state:"active" as const,order,reason,receipt:undefined}:c);
 return [...settled,{id:spec.key==="work"?"work":"w"+order+":"+spec.key,spec,state:"active",order,reason}];
}
/** Resuming: the paused work card moves back to the bottom and is active; the widget in use collapses to its receipt. */
export function resumeWork(cards:readonly WorkCard[],lastCaption?:string):WorkCard[]{
 const work=cards.find(c=>c.id==="work");if(!work)return [...cards];
 return focusCard(cards,work.spec,"resuming",lastCaption);
}
/** "Design system · primary is now navy": a collapsed card's line. */
export const receiptLine=(c:WorkCard,lastCaption?:string)=>c.spec.title+(lastCaption?" · "+lastCaption:"");

/** FLIP: how far a card moved (its old top minus its new top), for the transform that eases it into place. */
export const flipOffset=(oldTop:number|undefined,newTop:number)=>oldTop===undefined?0:oldTop-newTop;
/**
 * Whether a FLIP list should glide: only when the order of its items changed (a paused card moving to the bottom). Tops are measured from the list's
 * own top, never the viewport's, so scrolling the chat (which re-renders it) never reads as a move: that made the live canvas jump and blink.
 */
export const orderChanged=(prev:readonly string[],next:readonly string[])=>{
 const kept=next.filter(k=>prev.includes(k)),was=prev.filter(k=>next.includes(k));
 return kept.some((k,i)=>was[i]!==k);
};

/** The cards of a turn, folded from its focus log: `resolve` turns each focus into its widget; "work" resumes the work card. */
export function cardsFromLog(work:WidgetSpec,log:readonly {widget:string;ref?:unknown;reason:WorkCard["reason"];caption?:string}[],resolve:(widget:string,ref:unknown)=>WidgetSpec):WorkCard[]{
 return log.reduce<WorkCard[]>((cards,f)=>f.widget==="work"?resumeWork(cards,f.caption):focusCard(cards,resolve(f.widget,f.ref),f.reason,f.caption),startCards(work));
}
