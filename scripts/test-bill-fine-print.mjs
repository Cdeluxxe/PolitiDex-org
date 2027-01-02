#!/usr/bin/env node
// Fine print spotlight: data, generic loader, bill section and profile chips.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const R = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const data = JSON.parse(R('db/bill-fine-print.json'));
let n = 0;
function ok(c, m) { assert.ok(c, m); n++; }
ok(R('db/bill-fine-print.json') === R('bill-fine-print.json'), 'public copy differs; run node scripts/gen-bill-fine-print.mjs');

class El {
  constructor(tag='div', attrs={}, cls='') {
    this.tagName=tag.toUpperCase(); this.attrs={...attrs}; this.children=[]; this.parentNode=null;
    this.innerHTML=''; this.listeners={};
    const set=new Set(cls.split(' ').filter(Boolean));
    this.classList={contains:c=>set.has(c),add:c=>set.add(c)};
  }
  setAttribute(k,v){this.attrs[k]=String(v);}
  getAttribute(k){return k in this.attrs?this.attrs[k]:null;}
  hasAttribute(k){return k in this.attrs;}
  addEventListener(k,f){this.listeners[k]=f;}
  appendChild(c){if(c.parentNode)c.parentNode.removeChild(c);c.parentNode=this;this.children.push(c);return c;}
  set className(v){const list=String(v).split(" ");const self=this;this.classList={contains:c=>list.includes(c),add:c=>list.push(c)};} get className(){return "";}
  removeChild(c){this.children=this.children.filter(x=>x!==c);c.parentNode=null;return c;}
  insertBefore(c,ref){c.parentNode=this;const i=this.children.indexOf(ref);if(i<0)this.children.push(c);else this.children.splice(i,0,c);}
  get nextSibling(){if(!this.parentNode)return null;const a=this.parentNode.children;return a[a.indexOf(this)+1]||null;}
  get id(){return this._id||'';} set id(v){this._id=v;}
  all(){return this.children.flatMap(c=>[c,...c.all()]);}
  closest(){return null;}
  matches(sel){
    return sel.split(',').some(one=>{
      one=one.trim();
      if(one.includes(' ')){
        const parts=one.split(' ');
        const last=parts.pop();
        if(!this.matches(last))return false;
        let p=this.parentNode;
        while(parts.length){
          const want=parts.pop();
          while(p&&!p.matches(want))p=p.parentNode;
          if(!p)return false;
          p=p.parentNode;
        }
        return true;
      }
      const tokens=[]; let cur=''; let bracket=false;
      for(const ch of one){
        if(bracket){cur+=ch;if(ch===']'){tokens.push(cur);cur='';bracket=false;}continue;}
        if(ch==='.'||ch==='#'||ch==='['){if(cur)tokens.push(cur);cur=ch;bracket=ch==='[';}
        else cur+=ch;
      }
      if(cur)tokens.push(cur);

      return tokens.filter(Boolean).every(t=>{
        if(t[0]==='.')return this.classList.contains(t.slice(1));
        if(t[0]==='#')return this.id===t.slice(1);
        if(t[0]==='[')return this.hasAttribute(t.slice(1,-1));
        return this.tagName===t.toUpperCase();
      });
    });
  }
  querySelectorAll(s){return this.all().filter(e=>e.matches(s));}
  querySelector(s){return this.querySelectorAll(s)[0]||null;}
  scrollIntoView(){}
}
async function boot(pathname,opts={}) {
  const body=new El('body'), head=new El('head');
  if(opts.setup)opts.setup(body);
  const fetches=[];
  const document={
    readyState:'complete',body,head,documentElement:new El('html'),
    createElement:t=>new El(t),
    getElementById:id=>[...head.all(),...body.all()].find(e=>e.id===id)||null,
    querySelectorAll:s=>body.querySelectorAll(s),
    querySelector:s=>body.querySelector(s),
    addEventListener(){}
  };
  const win={document,location:{pathname,hash:''},console,setTimeout:()=>0,
    fetch:u=>{fetches.push(u);return opts.fail?Promise.resolve({ok:false}):Promise.resolve({ok:true,json:async()=>opts.json||data});}};
  win.window=win;win.addEventListener=()=>{};vm.createContext(win);
  vm.runInContext(R('bill-fine-print.js'),win);
  await new Promise(r=>setImmediate(r));
  return {win,body,fetches,F:win.PDXBillFinePrint};
}

const canonical=new Set(JSON.parse(R('db/issue-keys.json')).keys);
for(const [key,b] of Object.entries(data.bills)){
  ok(key===b.congress+'|'+b.number,'bill key matches bill: '+key);
  ok(b.source && b.source.url.startsWith('https://www.govinfo.gov/'),'primary source: '+key);
  const ids=new Set();
  for(const p of b.provisions){
    ok(!ids.has(p.id),'unique id '+p.id);ids.add(p.id);
    ok(Array.isArray(p.sections)&&p.sections.length&&p.sections.every(s=>s.length>0),'section '+p.id);
    ok(p.duration==='permanent'||p.duration==='temporary','duration '+p.id);
    ok(p.title&&p.summary&&p.affects,'text '+p.id);
    if(p.duration==='temporary')ok(p.ends&&p.endLabel,'temporary end '+p.id);
    else ok(!p.ends,'permanent provision has no end '+p.id);
    for(const k of p.issueKeys){
      ok(canonical.has(k),'canonical key '+k);
      ok(b.billIssueKeys.includes(k),p.id+' uses an existing bill mapping: '+k);
    }
  }
}
const bill=data.bills['119|H.R. 1'];
const by=id=>bill.provisions.find(p=>p.id===id);
for(const id of ['rates','standard-deduction','child-credit','estate','pass-through','bonus','rd','trump-accounts'])
  ok(by(id).duration==='permanent',id+' is permanent');
for(const [id,sec,end] of [
 ['tips','70201','2028-12-31'],['overtime','70202','2028-12-31'],['senior','70103','2028-12-31'],
 ['car-loan','70203','2028-12-31'],['salt','70120','2029-12-31'],['trump-pilot','70204','2028-12-31'],
 ['ev','70501','2025-09-30'],['home-solar','70506','2025-12-31'],['wind-solar','70512','2027-12-31']]){
  ok(by(id).sections.includes(sec)&&by(id).ends===end,id+' section and end date');
}
ok(by('estate').summary.includes('$15,000,000'),'estate amount');
ok(by('child-credit').summary.includes('$2,200'),'child credit amount');
ok(by('salt').summary.includes('$40,000')&&by('salt').summary.includes('$10,000'),'SALT amounts');

const billPath='/b/119/H.R.%201';
function billSetup(body){
 const d=body.appendChild(new El('main',{'data-pdx-bill-doc':''}));d.id='pdx-bill-doc';
 d.appendChild(new El('section',{'data-pdx-bill-issues':''})).appendChild(new El('li',{'data-pdx-bill-issue-key':'no_tax_on_tips'}));
}
let b=await boot(billPath,{setup:billSetup});
ok(b.fetches.length===1&&b.fetches[0]==='/bill-fine-print.json','loader fetches public data');
const sec=b.body.all().find(e=>e.id==='fine-print');
ok(sec,'bill section rendered');
ok(sec.innerHTML.includes('data-pdxfp-col="permanent"')&&sec.innerHTML.includes('data-pdxfp-col="temporary"'),'two columns');
ok(sec.innerHTML.includes('Ends after 2028')&&sec.innerHTML.includes('Sec. 70201'),'end date and citation');
ok(sec.nextSibling&&sec.nextSibling.hasAttribute('data-pdx-bill-issues'),'placed before topics');
b.F.renderBill();
ok(b.body.all().filter(e=>e.id==='fine-print').length===1,'section not duplicated');
ok(b.F.get('us-119-hr-1')===data.bills['119|H.R. 1'] || b.F.get('us-119-hr-1').title===bill.title,'shared bill key resolves');
ok(b.F.get({congress:119,number:'H.R. 1'}),'object key resolves');

let other=await boot('/b/118/H.R.%201',{setup:billSetup});
ok(!other.body.all().some(e=>e.id==='fine-print'),'same number in another Congress gets nothing');
let empty=await boot(billPath,{setup:body=>{body.appendChild(Object.assign(new El('main',{'data-pdx-bill-empty':''}),{id:'pdx-bill-doc'}));}});
ok(!empty.body.all().some(e=>e.id==='fine-print'),'empty bill page gets nothing');

let rows={};
let pr=await boot('/p/trump',{setup:body=>{
 rows.leaf=body.appendChild(new El('div',{'data-pdxtree-issue':'no_tax_on_tips'},'pdxtree-leaf'));
 const card=rows.leaf.appendChild(new El('div',{},'pdxv3-card'));
 rows.stance=card.appendChild(new El('div',{},'pdxv3-col l'));
 rows.perm=body.appendChild(new El('div',{'data-pdxtree-issue':'housing_support'},'pdxtree-leaf'));
 rows.none=body.appendChild(new El('div',{'data-pdxtree-issue':'border_wall'},'pdxtree-leaf'));
 rows.tax=body.appendChild(new El('div',{'data-pdxtree-issue':'tax_middle_class'},'pdxtree-leaf'));
 rows.brief=body.appendChild(new El('li',{},'pdxwa-shape-row'));
 rows.brief.appendChild(new El('button',{'data-pdxwa-jump-votes':'no_tax_on_tips'}));
 rows.sag=body.appendChild(new El('div',{},'sag-item'));
 rows.sag.appendChild(new El('button',{},'sag-row')).appendChild(new El('span',{'data-sag-issue':'no_tax_on_tips'}));
 rows.dos=body.appendChild(new El('section',{'data-pdxfp-stance':'snap_benefits'}));
}});
for(const k of ['leaf','stance','tax','brief','sag','dos'])
 ok(rows[k].children.some(c=>c.classList.contains('pdxfp-chips')),'chip on '+k);
const chip=rows.leaf.children.find(c=>c.classList.contains('pdxfp-chips'));
ok(chip.innerHTML.includes('Delivered through 2028 only'),'tips chip wording');
ok(chip.innerHTML.includes('/b/119/H.R.%201#fine-print-tips'),'chip links to the provision');
ok(!rows.sag.children[0].children.some(c=>c.classList.contains('pdxfp-chips')),'no link nested inside a button');
ok(rows.none.children.length===0,'unrelated topic gets no chip');
ok(!pr.F.chipsHtml('school_choice'),'permanent-only topic gets no expiration chip');
pr.F.decorate();
ok(rows.leaf.children.filter(c=>c.classList.contains('pdxfp-chips')).length===1,'chips are idempotent');

pr.F.setData({bills:{'120|S. 5':{congress:120,number:'S. 5',billIssueKeys:['lower_taxes'],provisions:[
 {id:'x',sections:['2'],title:'<script>',duration:'temporary',ends:'2031-12-31',endLabel:'Ends after 2031',summary:'s',affects:'a',issueKeys:['lower_taxes']}
]}}});
ok(pr.F.chipsHtml('lower_taxes').includes('/b/120/S.%205#fine-print-x'),'another bill works without code changes');
ok(!pr.F.chipsHtml('no_tax_on_tips'),'replacing data clears old index');
ok(!pr.F.sectionHtml(pr.F.get('120|S. 5')).includes('<script>'),'text is escaped');

let fail=await boot(billPath,{setup:billSetup,fail:true});
ok(!fail.body.all().some(e=>e.id==='fine-print'),'failed load leaves page unchanged');

for(const f of ['bill.html','person.html','index.html'])
 ok(R(f).includes('<script defer src="/bill-fine-print.js"><\/script>'),f+' loads the script');
ok(R('consistency.js').includes('data-pdxfp-stance='),'dossier carries the issue key');
console.log('test-bill-fine-print: '+n+' checks passed');
