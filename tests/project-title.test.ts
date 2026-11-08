import test from "node:test";
import assert from "node:assert/strict";
import {cleanShortTitle,isShortTitle,wordsTitle} from "../lib/project-title";

test("short project names: two words at most, never cut; a model's answer is cleaned and checked",()=>{
 assert.ok(isShortTitle("پرتره مجله‌ای")&&isShortTitle("سلفی")&&!isShortTitle("رو زیباسازی کن: پوست، مو…")&&!isShortTitle("یک دو سه"));
 assert.equal(cleanShortTitle("«پرتره مجله‌ای»."),"پرتره مجله‌ای","quotes and the full stop go");
 assert.equal(cleanShortTitle("زیباسازی سلفی برای اینستاگرام"),"","three words: rejected");
 assert.equal(cleanShortTitle("Portre majalei"),"","Latin for a Persian chat: rejected");
 assert.equal(cleanShortTitle("Portre majalei",true),"Portre majalei","Finglish for a Finglish chat");
 assert.ok(!cleanShortTitle("#تصویر-۱").includes("#"),"no # left");
 assert.equal(cleanShortTitle("see https://x.y"),"","no links");
});

test("without a model: two words that say what, from the request itself",()=>{
 assert.equal(wordsTitle("یه عکس سگ تو پارک بساز","x"),"عکس سگ");
 assert.equal(wordsTitle("#تصویر-۱ رو زیباسازی کن","x"),"زیباسازی","the # and filler go");
 assert.equal(wordsTitle("#تصویر-۱","پروژهٔ بی‌نام"),"پروژهٔ بی‌نام","nothing to name it by: the fallback");
 assert.equal(wordsTitle("make a cinematic beach video please","x"),"cinematic beach");
});
