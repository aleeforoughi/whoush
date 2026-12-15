import {NextResponse} from "next/server";
import {TitleInputSchema,makeShortTitle} from "@/lib/title-maker";
import {evaluateTextSafety} from "@/lib/safety";
const headers={"Cache-Control":"no-store"};
/**
 * POST /api/agent/title: a chat's short name, two words at most (lib/title-maker.ts). Answers `{title}` (null when no model could name it; the studio
 * then names it from the request's own words). Never a model name, prompt or private detail.
 */
export async function POST(request:Request){
 let payload:unknown;try{payload=await request.json();}catch{return NextResponse.json({title:null},{status:400,headers});}
 const parsed=TitleInputSchema.safeParse(payload);
 if(!parsed.success)return NextResponse.json({title:null},{status:400,headers});
 // The same text preflight as a turn: a request that fails it is not sent to a model.
 if(evaluateTextSafety(parsed.data.text).decision!=="allow")return NextResponse.json({title:null},{headers});
 return NextResponse.json({title:await makeShortTitle(parsed.data)},{headers});
}
