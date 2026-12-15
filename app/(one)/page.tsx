import {Suspense} from "react";
import {Studio} from "@/components/qd/studio";

/** Qooe One's chat (the shared Qooe Chat Experience, engine under /api/q). The project is in the address (`/?project=<id>`), so a project is a link. */
export default function Page(){
 return <Suspense><Studio/></Suspense>;
}
