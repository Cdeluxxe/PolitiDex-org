#!/usr/bin/env node
import assert from "node:assert/strict";
import { evaluateCard, speakerAttribution } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { dbStore } from "../netlify/lib/pipeline-two-db.mjs";

let pass=0,fail=0;
async function t(name,fn){try{await fn();pass++;console.log("  ✓",name);}catch(e){fail++;console.error("  ✗",name,"\n",e.stack);}}
const [klobuchar,olszewski]=[
  {
    "personId": "klobuchar",
    "politician": "Amy Klobuchar",
    "issueKey": "voting_access",
    "polarity": "support",
    "title": "Supports passing the John Lewis bill and the Freedom to Vote Act",
    "quote": "Do you agree that, in order to protect Americans' right to vote, we need the John Lewis bill and also the Freedom to Vote Act?",
    "packageId": "CHRG-118shrg58371",
    "date": "2024-03-12",
    "sourceLabel": "GovInfo — Senate Committee on the Judiciary, The Right Side of History: Protecting Voting Rights in America, March 12, 2024",
    "sourceType": "official hearing transcript (GovInfo CHRG)",
    "url": "https://www.govinfo.gov/content/pkg/CHRG-118shrg58371/html/CHRG-118shrg58371.htm",
    "lane": "govinfo_hearing"
  },
  {
    "personId": "johnny_olszewski",
    "politician": "Johnny Olszewski, Jr.",
    "issueKey": "gov_transparency",
    "polarity": "support",
    "title": "Wants the SBA to disclose more about small business certification backlogs",
    "quote": "Our bill will require the SBA to provide greater detail in their budget justification documents regarding their certification processes, infrastructure, and timelines, as well as participants' backlogs and wait times for small business applicants.",
    "packageId": "CHRG-119hhrg63839",
    "date": "2026-05-20",
    "sourceLabel": "GovInfo — House Committee on Small Business, Markup of Various Measures, May 20, 2026",
    "sourceType": "official hearing transcript (GovInfo CHRG)",
    "url": "https://www.govinfo.gov/content/pkg/CHRG-119hhrg63839/html/CHRG-119hhrg63839.htm",
    "lane": "govinfo_hearing"
  }
];
const cards=[olszewski];
const doc=(...lines)=>"<html><body><pre>\n"+lines.map(l=>"    "+l).join("\n")+"\n</pre></body></html>";
const intro="Chairman WILLIAMS. Without objection, H.R. 8879 is considered as read and open for amendment. I now recognize Representative Olszewski from the great state of Maryland. For a statement on the bill.";
const html=doc("JOHNNY OLSZEWSKI, Maryland",intro,"Mr. OLSZWESKI. Thank you very much, Mr. Chairman. "+olszewski.quote);
const ref={...REFERENCE,curatedPairs:new Set()};
const ev=(c=olszewski,sourceText=html,extra={})=>evaluateCard(c,{...ref,batchSeen:new Map(),sourceText,...extra});

await t("Klobuchar [continuing] remains correctly attributed",()=>{
 const r=ev(klobuchar,doc("Senator Klobuchar [continuing]. "+klobuchar.quote));
 assert.equal(r.gates.speaker,"match",JSON.stringify(r));
 assert.notEqual(r.decision,"rejected",r.reasons.join("; "));
 const other=ev(klobuchar,doc("Senator Klobuchar. Opening remarks.","Senator Whitehouse [continuing]. "+klobuchar.quote));
 assert.equal(other.decision,"rejected");
});

await t("Olszewski's transposed surname matches when the preceding turn introduces him",()=>{
 const r=ev();
 assert.equal(r.gates.speaker,"match",JSON.stringify(r));
 assert.notEqual(r.decision,"rejected",r.reasons.join("; "));
 assert.equal(ev(olszewski,doc("Chairman WILLIAMS. I now recognize","Representative Olszewski from the great state of Maryland.","Mr. OLSZWESKI. "+olszewski.quote)).gates.speaker,"match");
 assert.equal(ev({...olszewski,quote:olszewski.quote+" This sentence is fabricated."}).decision,"rejected");
});

await t("unconfirmed transposed surnames go to review",()=>{
 const cases=[
  ["Mr. OLSZWESKI. "+olszewski.quote],
  ["JOHNNY OLSZEWSKI, Maryland","Chairman WILLIAMS. Let us continue.","Mr. OLSZWESKI. "+olszewski.quote],
  ["Chairman WILLIAMS. I now recognize Representative Wied.","Mr. OLSZWESKI. "+olszewski.quote],
  ["Chairman WILLIAMS. I do not recognize Representative Olszewski.","Mr. OLSZWESKI. "+olszewski.quote],
  ["Chairman WILLIAMS. I recognize Representative Olszewski. Mr. Wied, go ahead.","Mr. OLSZWESKI. "+olszewski.quote],
  [intro,"Mr. WIED. I have a question.","Mr. OLSZWESKI. "+olszewski.quote],
  [intro,"The CLERK. H.R. 8879.","Mr. OLSZWESKI. "+olszewski.quote],
  ["PAT OLSZWESKI, witness",intro,"Mr. OLSZWESKI. "+olszewski.quote]
 ];
 for(const lines of cases){
  const r=ev(olszewski,doc(...lines));
  assert.equal(r.gates.speaker,"unresolved",JSON.stringify({lines,r}));
  assert.equal(r.decision,"review",JSON.stringify({lines,reasons:r.reasons}));
 }
 for(const extra of [{n:"Pat Olszweski"},{n:"Pat Olszewski"}]){
  const r=ev(olszewski,html,{people:{...REFERENCE.people,other_person:extra}});
  assert.equal(r.gates.speaker,"unresolved",JSON.stringify(r));
  assert.equal(r.decision,"review");
  if(extra.n==="Pat Olszweski"){
   const actual=speakerAttribution(html,olszewski.quote,extra.n,REFERENCE.people);
   assert.equal(actual.status,"match");
  }
 }
 assert.equal(speakerAttribution(html,olszewski.quote,olszewski.politician).status,"unresolved");
});

await t("different speakers and unrelated misspellings are still rejected",()=>{
 for(const label of ["Mr. WIED.","Mr. OLSON.","Mr. OLSWZEEK.","Mr. OSLWZESKI.","Senator BROWN of Ohio."]){
  const r=ev(olszewski,doc(intro,label+" "+olszewski.quote));
  assert.equal(r.decision,"rejected",label+": "+JSON.stringify(r));
  assert.equal(r.gates.speaker,"other");
 }
 const other=ev(klobuchar,doc(intro,"Mr. OLSZWESKI. "+klobuchar.quote));
 assert.equal(other.decision,"rejected");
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

console.log(pass+" passed, "+fail+" failed");
process.exit(fail?1:0);
