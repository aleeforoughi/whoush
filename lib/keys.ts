import "server-only";
import {getKey,type QooeKey} from "./vendor/qooe-keys/qooe-keys.mjs";
/**
 * Provider keys the Qooe way (qooe-keys 2.0, owner rule 2026-12-14 for all Qooe services): ARGOLINK_API_KEY for images, video and every non-Anthropic
 * LLM; ANTHROPIC_API_KEY for Claude on the Anthropic API; ARK_API_KEY (BytePlus) only as the backup. Read from the environment first (set by the
 * server's own setup, and by the tests), then this Mac's Keychain (service "qooe.ai"), then AWS Parameter Store /qooe/shared/ on Linux.
 * Keychain and Parameter Store answers are kept for the process; the environment is read every time. Values are never logged.
 */
const looked=new Map<QooeKey,string|null>();
const ALIAS:Partial<Record<QooeKey,string>>={ARK_API_KEY:"BYTEPLUS_API_KEY"};
export function key(name:QooeKey):string|undefined{
 const env=process.env[name]||(ALIAS[name]?process.env[ALIAS[name]!]:undefined);
 if(env)return env;
 if(process.env.NODE_ENV==="test"||process.env.QOOE_KEYS_NO_LOOKUP==="1")return undefined; // tests see only what they set
 if(!looked.has(name)){try{looked.set(name,getKey(name));}catch{looked.set(name,null);}}
 return looked.get(name)??undefined;
}
export const hasKey=(name:QooeKey)=>Boolean(key(name));
