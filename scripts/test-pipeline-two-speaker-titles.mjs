#!/usr/bin/env node
import assert from "node:assert/strict";
import { evaluateCard, speakerAttribution } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { dbStore } from "../netlify/lib/pipeline-two-db.mjs";

let pass=0,fail=0;
async function t(name,fn){
 try{await fn();pass++;console.log("  ✓",name);}
 catch(e){fail++;console.error("  ✗",name,"\n   ",e.stack);}
}
const cards=[
  {
    "personId": "greer",
    "politician": "Jamieson Greer",
    "issueKey": "tariffs_china",
    "polarity": "support",
    "title": "Supports Section 301 tariffs to counter unfair trade practices",
    "quote": "In President Trump's first term, this tool, Section 301, was used to great effect to establish a stable and durable approach to trade that has received bipartisan support. As you know, the Section 301 tariffs on China for forced technology are still in effect today. Not only did President Biden keep those tariffs in place, but even expanded them--showing bipartisan support for this tool.",
    "packageId": "CHRG-119hhrg65761",
    "date": "2026-04-16",
    "sourceLabel": "GovInfo — House Committee on Appropriations, Subcommittee on Commerce, Justice, Science, and Related Agencies, Commerce, Justice, Science, and Related Agencies Appropriations for 2027, April 16, 2026",
    "sourceType": "official hearing transcript (GovInfo CHRG)",
    "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg65761/html/CHRG-119hhrg65761.htm",
    "lane": "govinfo_hearing"
  },
  {
    "personId": "greer",
    "politician": "Jamieson Greer",
    "issueKey": "econ_trade",
    "polarity": "support",
    "title": "Wants more trade staff to enforce deals and reindustrialize America",
    "quote": "This will enable us to do the hiring we need to secure level playing fields, secure new market access for American farmers and workers, reindustrialize our country, and fully achieve all the wins that we have gained through our agreements on reciprocal trade.",
    "packageId": "CHRG-119hhrg65761",
    "date": "2026-04-16",
    "sourceLabel": "GovInfo — House Committee on Appropriations, Subcommittee on Commerce, Justice, Science, and Related Agencies, Commerce, Justice, Science, and Related Agencies Appropriations for 2027, April 16, 2026",
    "sourceType": "official hearing transcript (GovInfo CHRG)",
    "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg65761/html/CHRG-119hhrg65761.htm",
    "lane": "govinfo_hearing"
  }
];
const doc=(...lines)=>"<html><body><pre>\n"+lines.map(l=>"    "+l).join("\n")+"\n</pre></body></html>";
const quote="We need additional staff to enforce our trade agreements.";
const attr=(lines,name="Jamieson Greer",q=quote)=>speakerAttribution(doc(...lines),q,name);
const html=doc("Mr. Rogers. I recognize our witness, Ambassador Greer.",...cards.flatMap(c=>["Ambassador Greer. "+c.quote]));

await t("Greer's cards are recovered from Ambassador Greer after Rogers introduces him",()=>{
 for(const c of cards){
  const r=evaluateCard(c,{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:html});
  assert.equal(r.gates.speaker,"match",r.reasons.join("; "));
  assert.notEqual(r.decision,"rejected",r.reasons.join("; "));
  const wrong=evaluateCard(c,{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:doc("Mr. Rogers. "+c.quote,"Ambassador Greer, do you agree?")});
  assert.equal(wrong.decision,"rejected");
  assert.match(wrong.reasons.join(" "),/someone else.*Mr. Rogers/);
  const altered=evaluateCard({...c,quote:c.quote+" This was fabricated."},{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:html});
  assert.equal(altered.decision,"rejected");
  assert.equal(altered.gates.quote,"fail");
 }
});

const titles=[
 "Ambassador","Secretary","Deputy Secretary","Acting Secretary","Under Secretary","Assistant Secretary",
 "Attorney General","AG","Solicitor General","Inspector General","Surgeon General","Director",
 "Administrator","Commissioner","General","Lieutenant General","Lt. General","Major General",
 "Brigadier General","Admiral","Rear Admiral","Colonel","Captain","Sergeant Major",
 "Chief Master Sergeant","Master Chief Petty Officer","Sheriff","Chief","Judge","Chief Justice",
 "Justice","Mayor","President","Vice President","Vice Chair","Co-chair","Speaker","Congressman",
 "Congresswoman","Delegate","Sen.","Rep.","Gov.","Professor","Chancellor","Rev.","Hon.",
 "Mr.","Ms.","Mrs.","Dr.","Senator","Representative","Chairman","Governor"
];
await t("official titles identify the named speaker and reject other politicians",()=>{
 for(const title of titles){
  const label=title+(title.endsWith(".")?"":".");
  const mine=attr(["Mr. Rogers. Welcome.",label+" Greer. "+quote]);
  assert.equal(mine.status,"match",label+": "+JSON.stringify(mine));
  const theirs=attr(["Ambassador Greer. Opening remarks.",label+" Rogers. "+quote]);
  assert.equal(theirs.status,"other",label+": "+JSON.stringify(theirs));
  assert.ok(theirs.speaker.includes("Rogers"),label+": "+JSON.stringify(theirs));
 }
});

await t("transcript annotations and consecutive speaker labels preserve turns",()=>{
 for(const note of ["presiding","Presiding","continuing","continued","interrupting","interposing"]){
  assert.equal(attr(["Mr. Rogers. Welcome.","Ambassador Greer ["+note+"]. "+quote]).status,"match");
  assert.equal(attr(["Ambassador Greer. Welcome.","Secretary Rogers ["+note+"]. "+quote]).status,"other");
 }
 assert.equal(attr(["Mr. Rogers. General","General Greer.","Mr. Rogers. "+quote]).status,"other");
 assert.equal(attr(["Secretary Rogers.","Ambassador Greer. "+quote]).status,"match");
});

await t("addressing someone or using the wrong title policy does not change the speaker",()=>{
 assert.equal(attr(["Mr. Rogers. Welcome.","Ambassador Greer, what is your position? "+quote]).status,"other");
 assert.equal(attr(["Ambassador Greer. Welcome.","Secretary Rogers, I agree. "+quote]).status,"match");
 assert.equal(attr(["Ambassador Greer. Welcome.","Secretary of State is the office. "+quote]).status,"match");
});

await t("anonymous and unparsed speaker turns are unresolved instead of inheriting a speaker",()=>{
 for(const label of ["The Clerk.","The CLERK.","A Voice.","Question.","Answer.","The Chairman [continuing]."]){
  const r=attr(["Ambassador Greer. Welcome.",label+" "+quote]);
  assert.equal(r.status,"unresolved",label+": "+JSON.stringify(r));
 }
 for(const label of ["Counselor Smith [continuing].","Secretary Jane Q. Public.","Ms. De La Cruz."]){
  const r=attr(["Ambassador Greer. Welcome.",label+" "+quote]);
  assert.notEqual(r.status,"match",label+": "+JSON.stringify(r));
 }
});

function render(q){
 let text="";const params=[];
 for(const c of q.queryChunks||[]){
  if(c&&Array.isArray(c.value)&&!("encoder" in c))text+=c.value.join("");
  else{params.push(c&&typeof c==="object"&&"value"in c?c.value:c);text+="$"+params.length;}
 }
 return {text,params};
}
await t("explicit retry recovers a card previously rejected for speaker attribution",async()=>{
 const c=cards[0];
 for(const retryReview of [false,true]){
  const updates=[];
  const db={async execute(q){
   const x=render(q);
   if(/INSERT INTO pdx_pipeline_two_intake/.test(x.text))return {rows:[]};
   if(/UPDATE pdx_pipeline_two_intake i/.test(x.text)){updates.push(x);return {rows:[{id:42}]};}
   if(/INSERT INTO pdx_stated_positions/.test(x.text))return {rows:[{id:7}]};
   if(/UPDATE pdx_pipeline_two_intake SET stated_position_id/.test(x.text))return {rows:[]};
   throw new Error("unexpected query "+x.text);
  }};
  const out=await runIntake({cards:[c]},{dryRun:false,retryReview,store:dbStore(db),reference:{...REFERENCE,curatedPairs:new Set()},fetchImpl:async()=>new Response(html)});
  assert.equal(out.results[0].decision,"published",out.results[0].reasons.join("; "));
  assert.equal(updates.length,retryReview?1:0);
  if(retryReview){
   assert.equal(out.writes.intakeRows,1);
   assert.match(updates[0].text,/quote is spoken by someone else in the transcript/);
   assert.match(updates[0].text,/i.review_status = 'pending'/);
   assert.ok(updates[0].params.includes(true));
  }
 }
});


const ernstHearing=[
 "COMMITTEE ON SMALL BUSINESS AND ENTREPRENEURSHIP",
 "ONE HUNDRED NINETEENTH CONGRESS",
 "JONI ERNST, Iowa, Chair",
 "EDWARD J. MARKEY, Massachusetts, Ranking Member",
 "C O N T E N T S",
 "The committee met, pursuant to notice, at 2:30 p.m., Hon. Jon Husted, presiding.",
 "Senator Husted. Let me turn to our chair of the committee, Senator Ernst.",
 "Chair. I appreciate that, and thank you, Senator Husted for chairing today's activities.",
 "Alongside Senator Coons, I am leading the Made in America Manufacturing Finance Act, and this will raise the SBA loan limit for manufacturers from $5 million up to $10 million.",
 "Mr. Hill. Senators, thank you very much for the question.",
 "Chair. Well, thank you.",
 "Mr. Hill. Not that I have an opinion at all.",
 "Chair. I think many do share thoughts on that as well.",
 "Mr. Zoeller, the Working Families Tax Cuts Act that was passed by Congress last year is encouraging a lot of our small businesses to invest in their operations and allowing American workers to keep more of their hard-earned dollars in their own pockets. That's really important.",
 "Mr. Zoeller. Thank you for the question. This is the witness speaking about manufacturing.",
 "Vice Chairman. This separate vice chair statement should not be credited to the committee chair."
];
await t("bare Chair labels resolve to the chair named by the hearing, not the presiding member",()=>{
 const source=doc(...ernstHearing);
 for(const q of ["Alongside Senator Coons, I am leading the Made in America Manufacturing Finance Act, and this will raise the SBA loan limit for manufacturers from $5 million up to $10 million.","Mr. Zoeller, the Working Families Tax Cuts Act that was passed by Congress last year is encouraging a lot of our small businesses to invest in their operations and allowing American workers to keep more of their hard-earned dollars in their own pockets. That's really important."]){
  const r=speakerAttribution(source,q,"Joni Ernst");
  assert.equal(r.status,"match",JSON.stringify(r));
  assert.match(r.speaker,/JONI ERNST/);
  for(const other of ["Jon Husted","Edward Hill","Edward Markey"])
   assert.notEqual(speakerAttribution(source,q,other).status,"match",other);
  const c={...cards[0],personId:"ernst",politician:"Joni Ernst",quote:q,packageId:"CHRG-119shrg63970",
   url:"https://www.govinfo.gov/content/pkg/CHRG-119shrg63970/html/CHRG-119shrg63970.htm"};
  const evaluated=evaluateCard(c,{...REFERENCE,people:{...REFERENCE.people,ernst:{n:"Joni Ernst"},husted:{n:"Jon Husted"}},
   curatedPairs:new Set(),batchSeen:new Map(),sourceText:source});
  assert.equal(evaluated.gates.speaker,"match",evaluated.reasons.join("; "));
 }
 assert.equal(speakerAttribution(source,"This is the witness speaking about manufacturing.","Joni Ernst").status,"other");
 assert.equal(speakerAttribution(source,"This separate vice chair statement should not be credited to the committee chair.","Joni Ernst").status,"unresolved");
 for(const label of ["Chair.","Chairman.","Chairwoman.","Chairperson.","Chair [continuing]."]){
  const s=doc(...ernstHearing.slice(0,5),"Senator Husted. Welcome.",label+" Yes. "+quote);
  assert.equal(speakerAttribution(s,quote,"Joni Ernst").status,"match",label);
  assert.notEqual(speakerAttribution(s,quote,"Jon Husted").status,"match",label);
 }
 assert.equal(speakerAttribution(doc("Senator Husted. Welcome.","Chair. "+quote),quote,"Joni Ernst").status,"unresolved");
 assert.equal(speakerAttribution(doc(...ernstHearing.slice(0,5),"Chairman Husted. "+quote),quote,"Jon Husted").status,"match");
});

await t("chair fallback uses an explicitly named chair and ignores a merely presiding member",()=>{
 const intro="The committee met, pursuant to notice, Hon. Harriet M. Hageman [Chair of the Subcommittee] presiding.";
 assert.equal(speakerAttribution(doc(intro,"Chair. "+quote),quote,"Harriet M. Hageman").status,"match");
 const presiding="The committee met, pursuant to notice, Hon. Jon Husted, presiding.";
 assert.equal(speakerAttribution(doc(presiding,"Chair. "+quote),quote,"Jon Husted").status,"unresolved");
 const mixed=doc("COMMITTEE ON HOMELAND SECURITY","Mark E. Green, MD, Tennessee, Chairman","C O N T E N T S","Chair. "+quote);
 assert.equal(speakerAttribution(mixed,quote,"Mark Green").status,"match");
});

console.log(pass+" passed, "+fail+" failed");
process.exit(fail?1:0);
