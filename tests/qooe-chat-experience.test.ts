/**
 * The Qooe Chat Experience drift check (qooe-chat-experience/QOOE_CHAT_EXPERIENCE.md): every shared chat file equals the template, outside this
 * product's declared slots (qooe-chat-experience/slots/). The same test in every Qooe product. It runs the tool as plain node, which strips its types.
 */
import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";

test("the shared chat matches the Qooe Chat Experience template outside the product's declared slots",()=>{
 const r=spawnSync(process.execPath,["qooe-chat-experience/qce.ts","check"],{encoding:"utf8"});
 assert.equal(r.status,0,r.stdout+r.stderr);
 assert.match(r.stdout,/✔ /);
});
