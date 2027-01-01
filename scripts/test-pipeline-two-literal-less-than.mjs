#!/usr/bin/env node
import assert from "node:assert/strict";
import { evaluateCard, htmlToText, quoteMatch } from "../netlify/lib/pipeline-two-gates.mjs";
import { REFERENCE, runIntake } from "../netlify/lib/pipeline-two-intake-core.mjs";
import { dbStore } from "../netlify/lib/pipeline-two-db.mjs";

let pass=0, fail=0;
async function t(name,fn){
 try{await fn();pass++;console.log("  ✓",name);}
 catch(e){fail++;console.error("  ✗",name,"\n   ",e.stack);}
}
const { cards } = {
  "lane": "govinfo_hearing",
  "batch": "retry-2026-12-31-0420-rejected",
  "cards": [
    {
      "personId": "lee",
      "politician": "Mike Lee",
      "issueKey": "kids_online_safety",
      "polarity": "support",
      "title": "Supports age verification to keep children away from online pornography",
      "quote": "Modern age verification technology is now the least restrictive, least intrusive, and most effective means to which Congress has ready access to protect our children from exposure to online pornography.",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    },
    {
      "personId": "lee",
      "politician": "Mike Lee",
      "issueKey": "section_230",
      "polarity": "oppose",
      "title": "Wants Section 230 reformed",
      "quote": "For the past several years, I've strongly advocated for reforming Section 230 of the Communications Decency Act.",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    },
    {
      "personId": "hawley",
      "politician": "Josh Hawley",
      "issueKey": "kids_online_safety",
      "polarity": "support",
      "title": "Wants parents and victims able to sue online platforms over harm to children",
      "quote": "what Senator Durbin has done with his bill that we worked on together to give parents the right to get into court and have their day in court is absolutely vital.",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    },
    {
      "personId": "hirono",
      "politician": "Mazie Hirono",
      "issueKey": "section_230",
      "polarity": "oppose",
      "title": "Wants changes to Section 230",
      "quote": "we have to do something about Section 230",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    },
    {
      "personId": "hirono",
      "politician": "Mazie Hirono",
      "issueKey": "federal_workforce_cuts",
      "polarity": "oppose",
      "title": "Opposes firing prosecutors who fight child exploitation",
      "quote": "if we want to protect children, the last thing we should do is fire prosecutors who fight child exploitation and impose a hiring freeze that stops them from filling these vacancies.",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    },
    {
      "personId": "blackburn",
      "politician": "Marsha Blackburn",
      "issueKey": "ai_regulation",
      "polarity": "support",
      "title": "Supports legal remedies for AI-generated child sexual abuse material",
      "quote": "Senators Coons, Klobuchar, Tillis, and I introduced the NO FAKES Act to deal with AI-generated voice and visual likeness of individuals. And we think that this will play an important role in a remedy for AI-generated CSAM.",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    },
    {
      "personId": "whitehouse",
      "politician": "Sheldon Whitehouse",
      "issueKey": "section_230",
      "polarity": "oppose",
      "title": "Wants Section 230 repealed",
      "quote": "you said that repeal of 230 was long overdue. I'm hoping that that day is coming fairly soon and that a bipartisan bill to do just that will be filed by a group of Members from this Committee before very long.",
      "packageId": "CHRG-119shrg61324",
      "date": "2025-02-19",
      "sourceLabel": "GovInfo — Senate Committee on the Judiciary, Children's Safety in the Digital Era: Strengthening Protections and Addressing Legal Gaps, February 19, 2025",
      "sourceType": "official hearing transcript (GovInfo CHRG)",
      "url": "https://www.govinfo.gov/content/pkg/CHRG-119shrg61324/html/CHRG-119shrg61324.htm",
      "lane": "govinfo_hearing"
    }
  ]
};
const names={lee:"Lee",hawley:"Hawley",hirono:"Hirono",blackburn:"Blackburn",whitehouse:"Whitehouse"};
const html="<!DOCTYPE html><html><title>Hearing</title><body><pre>\n"+
 "    The witness described the <3 sign used in messages.\n"+
 cards.map(c=>"    Senator "+names[c.personId]+(c.personId==="whitehouse"?" [presiding]":"")+". "+c.quote+"\n").join("")+
 "    Rates rose from < 5 percent to > 10 percent.\n"+
 "</pre></body></html>";

await t("literal less-than signs preserve the following transcript",()=>{
 const text=htmlToText(html);
 assert.ok(text.includes("<3 sign"));
 assert.ok(text.includes("< 5 percent to > 10 percent"));
 for(const c of cards)assert.equal(quoteMatch(c.quote,html).ok,true,c.personId+": "+c.quote);
});

await t("the seven hearing cards pass quote and speaker verification",()=>{
 for(const c of cards){
  const r=evaluateCard(c,{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:html});
  assert.match(r.gates.quote,/^pass/,c.personId+": "+r.reasons.join("; "));
  assert.equal(r.gates.speaker,"match",c.personId+": "+r.reasons.join("; "));
  assert.notEqual(r.decision,"rejected",c.personId+": "+r.reasons.join("; "));
 }
});

await t("altered, reversed, and fabricated quotes are still rejected",()=>{
 for(const c of cards){
  const words=c.quote.split(" ");
  const altered=words.slice();altered[1]="never";
  for(const quote of [
   altered.join(" "),
   c.quote.replace(/[.]$/,"")+" and nobody should oppose this.",
   words.slice(0,2).reverse().concat(words.slice(2)).join(" "),
   "I fabricated this entire statement about online safety.",
   c.quote.split(" ").slice(-3).join(" ")+" ... "+c.quote.split(" ").slice(0,3).join(" ")
  ]){
   const r=evaluateCard({...c,quote},{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:html});
   if(quote===c.quote)continue;
   assert.equal(r.decision,"rejected",c.personId+": "+quote);
   assert.equal(r.gates.quote,"fail",c.personId+": "+quote);
  }
 }
});

await t("real markup, comments, scripts, and attributes remain excluded",()=>{
 const source='<!doctype html><html><head><style>hidden style words</style></head><body>'+
  '<!-- hidden comment words --><p>We <em>must</em> protect <a title="a > b" href="/x">children</a> &amp; families.</p>'+
  '<script>hidden script words</script><P class="x">Encoded &lt;3 sign.</P></body></html>';
 assert.equal(quoteMatch("We must protect children & families.",source).ok,true);
 for(const q of ["hidden style words","hidden comment words","hidden script words","href=/x",'title="a > b"'])
  assert.equal(quoteMatch(q,source).ok,false,q);
 assert.equal(quoteMatch("Encoded <3 sign.",source).ok,true);
 assert.equal(quoteMatch("Encoded sign.",source).ok,false);
});

await t("another senator cannot claim a recovered quote",()=>{
 const c=cards[0];
 const r=evaluateCard({...c,personId:"hawley"},{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:html});
 assert.equal(r.decision,"rejected");
 assert.match(r.reasons.join(" "),/someone else/);
});

function render(q){
 let text="";const params=[];
 for(const c of q.queryChunks||[]){
  if(c&&Array.isArray(c.value)&&!("encoder" in c))text+=c.value.join("");
  else{params.push(c&&typeof c==="object"&&"value"in c?c.value:c);text+="$"+params.length;}
 }
 return {text,params};
}

await t("explicit retry persists previously rejected quotes; ordinary intake does not rewrite them",async()=>{
 const c=cards[3];
 for(const retryReview of [false,true]){
  const queries=[];
  const db={async execute(q){
   const x=render(q);queries.push(x.text);
   if(/INSERT INTO pdx_pipeline_two_intake/.test(x.text))return {rows:[]};
   if(/UPDATE pdx_pipeline_two_intake i/.test(x.text))return {rows:[{id:42}]};
   if(/INSERT INTO pdx_stated_positions/.test(x.text))return {rows:[{id:7}]};
   if(/UPDATE pdx_pipeline_two_intake SET stated_position_id/.test(x.text))return {rows:[]};
   throw new Error("unexpected query "+x.text);
  }};
  const out=await runIntake({cards:[c]},{dryRun:false,store:dbStore(db),reference:{...REFERENCE,curatedPairs:new Set()},retryReview,fetchImpl:async()=>new Response(html)});
  assert.equal(out.results[0].decision,"published",out.results[0].reasons.join("; "));
  const recovered=queries.filter(q=>/UPDATE pdx_pipeline_two_intake i/.test(q));
  assert.equal(recovered.length,retryReview?1:0);
  if(retryReview){
   assert.equal(out.writes.intakeRows,1);
   assert.equal(out.writes.published,1);
   assert.match(recovered[0],/i.decision = 'rejected'/);
   assert.match(recovered[0],/i.review_status = 'pending'/);
   assert.match(recovered[0],/quote is not verbatim/);
  }else{
   assert.equal(out.writes.intakeRows,0);
  }
 }
});

await t("retry of a fabricated quote is rejected and leaves the stored rejection unchanged",async()=>{
 const queries=[];
 const db={async execute(q){const x=render(q);queries.push(x);return {rows:[]};}};
 const c={...cards[3],quote:"I fabricated this entire statement about online safety."};
 const out=await runIntake({cards:[c]},{dryRun:false,store:dbStore(db),reference:{...REFERENCE,curatedPairs:new Set()},retryReview:true,fetchImpl:async()=>new Response(html)});
 assert.equal(out.results[0].decision,"rejected");
 assert.equal(queries.filter(q=>/UPDATE|INSERT INTO pdx_stated_positions/.test(q.text)).length,0);
});

await t("presiding speaker labels do not let another senator claim the quote",()=>{
 const c=cards.find(c=>c.personId==="whitehouse");
 const source=html.replace("Senator Whitehouse [presiding].","Senator Moody. Earlier remarks.\n    Senator Whitehouse [presiding].");
 const own=evaluateCard(c,{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:source});
 assert.equal(own.gates.speaker,"match");
 const other=evaluateCard({...c,personId:"hawley"},{...REFERENCE,curatedPairs:new Set(),batchSeen:new Map(),sourceText:source});
 assert.equal(other.decision,"rejected");
 assert.match(other.reasons.join(" "),/someone else.*Whitehouse/);
});

console.log(pass+" passed, "+fail+" failed");
process.exit(fail?1:0);
