/**
 * The first message names the project it starts: its few meaningful words, as the studio's folder name (lowercase, dashes).
 * Never a name the studio hides from the list (its system folders, eval- and api- runs), so the new project always shows.
 */
const FILLER=new Set(["a","an","the","me","my","our","your","i","we","you","please","can","could","would","want","need","like","to","for","of","and","or","with","on","in","at","some","new","let's","lets",
 "make","build","design","create","give","review","show","help","do","get","start","is","it","this","that","about"]);
const HIDDEN=new Set(["_general","_template","qooler"]);

export function projectNameFrom(text:string):string{
 const words=text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").split(/[^a-z0-9']+/).map(w=>w.replace(/'/g,"")).filter(Boolean);
 const kept=words.filter(w=>!FILLER.has(w));
 let name=(kept.length?kept:words).slice(0,3).join("-").slice(0,40).replace(/-+$/,"");
 if(!name)name="new-project";
 if(HIDDEN.has(name)||/^(eval|api)-/.test(name))name+="-project";
 return name;
}

/** The names to try in order: the name, then name-2 … name-9 (the studio refuses a name that is taken). */
export const projectNameCandidates=(text:string):string[]=>{const n=projectNameFrom(text);return [n,...Array.from({length:8},(_,i)=>`${n}-${i+2}`)];};
