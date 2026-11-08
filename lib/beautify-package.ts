/**
 * What the «زیباسازی» package does when one of its steps ends (components/studio.tsx follows the jobs; this decides). Kept pure so every branch is tested.
 * - "next": the step made a picture and more steps remain; the next one works on that picture.
 * - "retry": the step came back unchanged (nothing charged) for the first time; the same step once more, on the same picture, in the other prompt shape.
 * - "skip": unchanged again and more steps remain (owner, 2026-11-09: "skip it, continue"); nothing is charged for it and the next step works on the
 *   same picture.
 * - "finish-skipped": the last step unchanged again after an earlier step made a picture; that picture is the result.
 * - "end": the last step made its picture, or anything else (a failure, a refusal, a copy with nothing made before it); the package ends where it is.
 */
export type PackageMove="next"|"retry"|"skip"|"finish-skipped"|"end";
export function packageMove(p:{n:number;steps:number;retried?:number;hasSource:boolean;hasGood:boolean},
 step:{state:string;unchanged?:boolean;hasPicture:boolean}):PackageMove{
 const more=p.n+1<p.steps;
 if(step.state==="completed")return more&&step.hasPicture?"next":"end";
 if(step.state!=="failed"||!step.unchanged||!p.hasSource)return "end";
 if(p.retried!==p.n)return "retry";
 if(more)return "skip";
 return p.hasGood?"finish-skipped":"end";
}
