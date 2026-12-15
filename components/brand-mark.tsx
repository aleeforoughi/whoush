"use client";
import Link from "next/link";
import {cn} from "@aleeforoughi/feather-react";
import {LogoFull,LogoShort} from "@/components/logo";

/**
 * The brand in the header (owner, 2026-11-08): Qooe's logo only, no second name beside it. The full «Qooe.» on the landing page, the short «Qo.»
 * inside the app. The link's name reads «قو» in Persian and «Qooe» in Finglish (lib/i18n/finglish.json).
 */
export function BrandMark({className="",full=false}:{className?:string;full?:boolean}){
 return <Link href="/" aria-label="قو، صفحه اصلی" className={cn("inline-flex min-h-control items-center rounded-control text-primary motion-hover hover:opacity-80",className)}>
  {full?<LogoFull className="h-7 w-auto"/>:<LogoShort className="h-6 w-auto"/>}
 </Link>;
}
