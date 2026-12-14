"use client";
import Link from "next/link";
import {cn} from "@aleeforoughi/feather-react";
import {S} from "@/lib/qd/strings";

/**
 * The brand in the rail: Whoush's BrandMark frame (a control-height link in the brand colour, hover to 80%), with Qooler's name set in the display face
 * instead of Qooe's logo, which is Qooe's own signature and is not reused here (docs/DESIGN_SYSTEM-additions.md). `short` shows "Q." on the icon rail.
 */
export function BrandMark({className="",short=false}:{className?:string;short?:boolean}){
 return <Link href="/" aria-label={S.rail.home} className={cn("inline-flex min-h-control items-center rounded-control px-1 text-primary motion-hover hover:opacity-80",className)}>
  <span aria-hidden="true" className="type-title font-bold tracking-tight">{short?"Q.":S.app.name+"."}</span>
 </Link>;
}
