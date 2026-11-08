"use client";
import {useState} from "react";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Menu,X} from "lucide-react";
import {Button,Icon,NavigationMenu,NavigationMenuItem,NavigationMenuLink,NavigationMenuList,Sheet,SheetClose,SheetContent,SheetDescription,SheetTitle,SheetTrigger,buttonVariants,cn} from "@aleeforoughi/feather-react";
import {BrandMark} from "@/components/brand-mark";
import {ThemeToggle} from "@/components/theme-toggle";
import {LanguageToggle,useUiLang} from "@/components/ui-language";

const links=[
 {href:"/studio",label:"استودیو"},
 {href:"/assets",label:"گالری"},
 {href:"/characters",label:"استودیوی کاراکتر"},
 {href:"/neurons",label:"خرید نورون"}
] as const;

/** The header of the content pages (landing, neurons, characters). The studio has its own navigation rail.
 * Below md the links move into a sheet, so three Persian labels never stack beside the brand on a phone. */
/** `full`: the landing page shows the full logo; every other page the short one. */
export function SiteHeader({full=false}:{full?:boolean}){
 const pathname=usePathname();
 const [open,setOpen]=useState(false),lang=useUiLang();
 return <header className="border-b border-line-tertiary">
  {/* The logo in the centre, the menu (links on a wide screen) on the right, the language and theme on the left, in either language (owner, 2026-11-08). */}
  <div dir="rtl" className="feather-container grid grid-cols-[1fr_auto_1fr] items-center gap-4 py-2">
   <div className="flex items-center justify-start" dir={lang==="fi"?"ltr":"rtl"}>
    <Sheet open={open} onOpenChange={setOpen}>
     <SheetTrigger render={<Button variant="ghost" size="icon" aria-label="منو" className="md:hidden"/>}><Icon icon={Menu} aria-hidden="true"/></SheetTrigger>
     <SheetContent side="right" dir={lang==="fi"?"ltr":"rtl"} showCloseButton={false} className="w-3/4 max-w-xs">
      <div className="flex items-center justify-between">
       <SheetTitle className="type-title text-fg-primary">منو</SheetTitle>
       <SheetClose render={<Button variant="ghost" size="icon" aria-label="بستن منو"/>}><Icon icon={X} aria-hidden="true"/></SheetClose>
      </div>
      <SheetDescription className="sr-only">دسترسی به بخش‌های قو</SheetDescription>
      <nav aria-label="ناوبری اصلی" className="mt-4 flex flex-col gap-1">
       {links.map(l=><Link key={l.href} href={l.href} onClick={()=>setOpen(false)} aria-current={pathname===l.href?"page":undefined}
        className={cn(buttonVariants({variant:pathname===l.href?"secondary":"ghost"}),"justify-start")}>{l.label}</Link>)}
      </nav>
     </SheetContent>
    </Sheet>
   <NavigationMenu aria-label="ناوبری اصلی" className="hidden md:flex">
    <NavigationMenuList className="gap-1">
     {links.map(l=><NavigationMenuItem key={l.href}>
      <NavigationMenuLink active={pathname===l.href} render={<Link href={l.href}/>}>{l.label}</NavigationMenuLink>
     </NavigationMenuItem>)}
    </NavigationMenuList>
   </NavigationMenu>
   </div>
   <BrandMark full={full} className="justify-self-center"/>
   <div className="flex items-center justify-end gap-1">
    <LanguageToggle/>
    <ThemeToggle/>
   </div>
  </div>
 </header>;
}
