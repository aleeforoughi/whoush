import test from "node:test";
import assert from "node:assert/strict";
import {isRefsAsk,needsRefConfirm,refsAsk,refsConfirmFa,refsQuestionFa} from "../lib/ref-confirm";
import {displayTag} from "../lib/attachments";

test("«منظورت کدومه؟»: what was read from the chat is confirmed, except the result just made when the chat leaves no doubt",()=>{
 assert.equal(needsRefConfirm({tags:[],sure:true,options:[]},"generation1"),false,"nothing earlier meant: a new request");
 assert.equal(needsRefConfirm({tags:["generation2"],sure:true,options:[]},"generation2"),false,"continues the latest result: no question");
 assert.equal(needsRefConfirm({tags:["generation2"],sure:false,options:["generation1"]},"generation2"),true,"not sure: ask");
 assert.equal(needsRefConfirm({tags:["image1","generation1"],sure:true,options:[]},"generation1"),true,"an uploaded photo and a result: confirm");
 assert.equal(needsRefConfirm({tags:["image1"],sure:true,options:[]},"generation1"),true,"an earlier upload: confirm");
});

test("the card: one line when sure, a checklist when not; Whoush's picks first; six at most; the confirmation says what was chosen",()=>{
 const sure=refsAsk({tags:["image1","generation1"],sure:true,options:[]});
 assert.equal(refsQuestionFa(sure,displayTag),"منظورت #تصویر-۱ و #تولید-۱ هست؟");
 const unsure=refsAsk({tags:["generation2"],sure:false,options:["generation2","generation1","image1","image2","image3","image4","image5"]});
 assert.deepEqual(unsure,{sure:false,picked:["generation2"],options:["generation1","image1","image2","image3","image4"]});
 assert.equal(refsQuestionFa(unsure,displayTag),"مطمئن نیستم منظورت کدومه؛ هر کدوم منظورته تیک بزن.");
 assert.equal(refsConfirmFa(["image1","generation1"],displayTag),"باشه، با #تصویر-۱ و #تولید-۱ ادامه می‌دم.");
 assert.match(refsConfirmFa([],displayTag),/از نو شروع می‌کنم/);
 assert.ok(isRefsAsk(sure)&&!isRefsAsk({sure:true,picked:["x".repeat(41)],options:[]})&&!isRefsAsk({picked:[],options:[]}));
});
