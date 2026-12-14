"use client";
import {Badge} from "@aleeforoughi/feather-react";
import {displayTag} from "@/lib/qd/attachments";
import {S} from "@/lib/qd/strings";

/** The tag as a small Badge (Whoush's TagBadge); with `onMention` it is a button that puts the tag into the message at the caret. */
export function TagBadge({tag,onMention}:{tag:string;onMention?:()=>void}){
 const badge=<Badge variant="secondary"><bdi>{displayTag(tag)}</bdi></Badge>;
 return onMention
  ?<button type="button" onClick={onMention} aria-label={S.attach.insert(displayTag(tag))} className="hit-area inline-flex rounded-control motion-hover not-disabled:hover:opacity-80">{badge}</button>
  :badge;
}
