#!/usr/bin/env node
// Mobile replies remain audible with restricted autoplay.
// Run: node scripts/test-compass-mobile-audio.mjs
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import { createRequire } from "node:module";

const ROOT = path.resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
let playwright = null;
for (const mod of ["playwright-core", "playwright", "/tmp/pw-tools/node_modules/playwright-core", "/tmp/pd730/node_modules/playwright-core"]) {
  try { playwright = require(mod); break; } catch {}
}
if (!playwright) {
  console.log("Skipped: playwright-core not installed");
  process.exit(0);
}
let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log("  ✓ " + name); }
  else { failed++; console.error("  ✗ " + name + (detail === undefined ? "" : " — " + JSON.stringify(detail))); }
}
const MIME = { ".html": "text/html; charset=utf-8", ".js": "application/javascript", ".mjs": "application/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".woff2": "font/woff2" };
let srv = null;
let base = process.env.BASE_URL ? process.env.BASE_URL.replace(/\/$/, "") : "";
if (!base) {
  srv = http.createServer((req, res) => {
    const clean = decodeURIComponent((req.url || "/").split("?")[0]);
    let fp = path.join(ROOT, clean === "/" ? "index.html" : clean.replace(/^\/+/, ""));
    if (!fp.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    if (!fs.existsSync(fp) && fs.existsSync(fp + ".html")) fp += ".html";
    if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": MIME[path.extname(fp)] || "application/octet-stream" });
    fs.createReadStream(fp).pipe(res);
  });
  await new Promise(r => srv.listen(0, "127.0.0.1", r));
  base = "http://127.0.0.1:" + srv.address().port;
}
const exe = ["/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"].find(p => fs.existsSync(p));
const browser = await playwright.chromium.launch({
  ...(exe ? { executablePath: exe } : {}),
  args: ["--no-sandbox", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=document-user-activation-required"]
});
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";


const bodyTests = async () => {
const results=[];
async function scenario(name, opts, fn) {
 if (process.env.TEST_CASE && !name.includes(process.env.TEST_CASE)) return;
 const ff=!!opts.ff;
 const ctx=await browser.newContext({
   viewport:{width:opts.width||390,height:844},isMobile:true,hasTouch:true,
   serviceWorkers:'block',permissions:['microphone'],
   userAgent:ff?'Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0':ANDROID
 });
 const errors=[];
 const requests=[];
 let answer={transcript:'Hello hello',reply:'Hello. How can I help you today?'};
 try {
  await ctx.addInitScript(o=>{
   window.__media=[];window.__web=0;window.__gum=0;
   if(o.ff){
    Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});
    Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true});
   }
   if(o.none){
    Object.defineProperty(window,'SpeechRecognition',{value:undefined,configurable:true});
    Object.defineProperty(window,'webkitSpeechRecognition',{value:undefined,configurable:true});
    Object.defineProperty(window,'MediaRecorder',{value:undefined,configurable:true});
   }
   const md=navigator.mediaDevices;
   if(md&&md.getUserMedia){
    const g=md.getUserMedia.bind(md);
    md.getUserMedia=function(...a){window.__gum++;return g(...a);};
   }
   let blocked=false;
   const play=HTMLMediaElement.prototype.play;
   HTMLMediaElement.prototype.play=function(...a){
    if(!window.__media.includes(this))window.__media.push(this);
    if(this.src.startsWith('blob:')){
      if(o.stall){return new Promise(()=>{});}
      if((o.block||o.blockAll)&&!blocked){
        if(!o.blockAll)blocked=true;
        return Promise.reject(new DOMException('blocked','NotAllowedError'));
      }
      if(o.blockAll)return Promise.reject(new DOMException('blocked','NotAllowedError'));
    }
    return play.apply(this,a);
   };
   if(window.AudioBufferSourceNode){
    const start=AudioBufferSourceNode.prototype.start;
    window.__webNodes=[];
    AudioBufferSourceNode.prototype.start=function(...a){
      if(this.buffer&&this.buffer.duration>0.2){window.__web++;window.__webNodes.push(this.context);}
      return start.apply(this,a);
    };
   }
   if(o.blockAll){
    // Disable Web Audio too, so only a later gesture can recover playback.
    Object.defineProperty(window,'AudioContext',{value:undefined,configurable:true});
    Object.defineProperty(window,'webkitAudioContext',{value:undefined,configurable:true});
   }
   addEventListener('DOMContentLoaded',()=>{
    const st=document.createElement('style');
    st.textContent='div[data-netlify-deploy-id],iframe[title="Netlify Drawer"]{display:none!important}';
    document.documentElement.appendChild(st);
   });
  },opts);
  const page=await ctx.newPage();
  page.on('pageerror',e=>{if(!/permissions/i.test(e.message))errors.push(e.message);});
  await page.route('**/api/**',async route=>{
   const req=route.request(),u=new URL(req.url());
   if(u.pathname==='/api/stance-guide-agent'){
    let b={};try{b=JSON.parse(req.postData()||'{}');}catch(e){}
    requests.push(b);
    return route.fulfill({status:200,contentType:'application/json',body:JSON.stringify(answer)});
   }
   if(u.pathname==='/api/compass-tts'){
    return route.fulfill({status:200,contentType:'audio/mpeg',body:fs.readFileSync(path.join(ROOT,'assets/compass-audio/tour-record.mp3'))});
   }
   return route.fulfill({status:200,contentType:'application/json',body:'{}'});
  });
  await page.goto(base+'/',{waitUntil:'domcontentloaded',timeout:60000});
  await page.locator('#pdx-compass-hero').waitFor({state:'visible',timeout:15000});
  await page.locator('[data-hero="dismiss"]').tap();
  await page.waitForTimeout(400);
  const state=()=>page.evaluate(()=>{
   const A=window.PDXCompassOverlay,o=document.getElementById('pdx-compass-overlay'),chat=document.querySelector('.pdx-co-chat');
   const r=chat.getBoundingClientRect();
   return {
    path:location.pathname,mode:o.getAttribute('data-mode'),tour:o.getAttribute('data-compass-tour')==='active',
    state:A.getState(),micMuted:A.micMuted(),gum:window.__gum,web:window.__web,
    status:document.querySelector('#pdx-compass-overlay .pdx-co-chat .pdx-co-status')?.textContent||'',
    chat:chat.hidden?null:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],
    log:Array.from(document.querySelectorAll('.pdx-co-log .pdx-co-msg')).map(d=>d.textContent),
    coach:!!document.getElementById('pdx-first-visit-coach'),
    media:window.__media.some(a=>a.src.startsWith('blob:')&&!a.paused&&!a.muted&&a.volume>0&&a.currentTime>0),
    webRunning:(window.__webNodes||[]).some(c=>c.state==='running')
   };
  });
  const open=async()=>{
   await page.locator('#pdx-compass-overlay .pdx-co-orb').evaluate(e=>e.click());
   await page.locator('.pdx-co-chat').waitFor({state:'visible'});
   await page.waitForTimeout(800);
  };
  const send=async text=>{
   await page.locator('#pdx-co-input').fill(text);
   await page.locator('.pdx-co-chat .pdx-co-form button[type="submit"]').evaluate(e=>e.click());
  };
  const record=async()=>{
   await page.locator('.pdx-co-chat-mic').tap();
   await page.waitForFunction(()=>!window.PDXCompassOverlay.micMuted()&&window.PDXCompassOverlay.getState()==='listening',null,{timeout:8000});
   await page.waitForTimeout(900);
   await page.locator('.pdx-co-chat-mic').tap();
  };
  const ok=(label,condition,detail)=>check(name+': '+label,!!condition,condition?undefined:detail);
  await fn({page,state,open,send,record,ok,requests,setAnswer:a=>{answer=a;}});
  ok('no unexpected page errors',errors.length===0,errors);
 }catch(e){
   let detail=null;
   try{detail=await ctx.pages()[0].evaluate(()=>({state:window.PDXCompassOverlay?.getState(),log:document.querySelector('.pdx-co-log')?.innerText,mode:document.getElementById('pdx-compass-overlay')?.getAttribute('data-mode')}));}catch(_){}
   check(name+': completed',false,{error:e.message.split('\n')[0],detail,errors});
 }finally{await ctx.close();}
}
await Promise.all([
 scenario('Chrome chat and tour',{},async t=>{
   await t.page.evaluate(()=>{if(typeof openAuthModal==='function'){openAuthModal();closeAuthModal();}});
   await t.page.waitForTimeout(400);
   await t.open();
   let s=await t.state();
   t.ok('chat fills the mobile screen',JSON.stringify(s.chat)==='[0,0,390,844]',s);
   await t.record();
   await t.page.waitForFunction(()=>window.PDXCompassOverlay.getState()==='speaking',null,{timeout:15000});
   s=await t.state();
   t.ok('unmutes after Join the People and records',s.gum>0&&t.requests.some(r=>r.mode==='voice'),s);
   t.ok('Speaking corresponds to audible playback',s.media||(s.web>0&&s.webRunning),s);
   t.ok('reply appears once in chat',s.log.filter(x=>x==='Hello. How can I help you today?').length===1,s.log);
   await t.send('show me around');
   await t.page.waitForFunction(()=>document.getElementById('pdx-compass-overlay').getAttribute('data-compass-tour')==='active',null,{timeout:8000});
   s=await t.state();
   t.ok('show me around closes chat and starts tour',!s.chat&&s.tour,s);
   const skip=t.page.locator('#pdx-compass-tourbar [data-tour="skip"]');
   t.ok('skip briefly waits at the beginning',await skip.isDisabled(),s);
   await t.page.waitForTimeout(2150);
   t.ok('skip is enabled after two seconds',await skip.isEnabled(),await t.state());
   s=await t.state();
   t.ok('tour narration is written to chat',s.log.some(x=>x.startsWith('Explore the Record. Dive into')),s.log);
   t.ok('previous reply is not replayed by the tour',s.log.filter(x=>x==='Hello. How can I help you today?').length===1,s.log);
   await skip.tap();
   await t.page.waitForTimeout(700);
   s=await t.state();
   t.ok('skip closes tour and stays on the same page',!s.tour&&!s.coach&&s.path==='/',s);
 }),
 scenario('Firefox recorded voice',{ff:true},async t=>{
   await t.open();
   await t.record();
   await t.page.waitForFunction(()=>window.PDXCompassOverlay.getState()==='speaking',null,{timeout:15000});
   let s=await t.state();
   t.ok('sends recorded audio to Compass',t.requests.some(r=>r.mode==='voice'&&r.audioBase64&&/^audio\//.test(r.mimeType)),t.requests.map(r=>({mode:r.mode,mime:r.mimeType})));
   t.ok('shows and speaks the reply',s.log.includes('Hello hello')&&s.log.includes('Hello. How can I help you today?'),s);
   if (!(await t.state()).chat) await t.open();
   t.setAnswer({transcript:'show me around',reply:'Sure.'});
   await t.record();
   await t.page.waitForFunction(()=>document.getElementById('pdx-compass-overlay').getAttribute('data-compass-tour')==='active',null,{timeout:8000});
   s=await t.state();
   t.ok('recorded show me around closes chat and starts tour',s.tour&&!s.chat,s);
   await t.page.goBack();
   await t.page.waitForTimeout(700);
   s=await t.state();
   t.ok('Back ends the tour without leaving the page',!s.tour&&s.path==='/'&&new URL(t.page.url()).hostname===new URL(base).hostname,s);
 }),
 scenario('No listening support',{none:true},async t=>{
   await t.open();
   await t.page.locator('.pdx-co-chat-mic').tap();
   await t.page.waitForTimeout(700);
   const s=await t.state();
   t.ok('does not claim to listen',s.micMuted&&s.state!=='listening'&&!/^Listening/.test(s.status),s);
 }),
 scenario('Fallback and navigation',{stall:true},async t=>{
   await t.open();
   await t.send('Hello hello');
   await t.page.waitForTimeout(1200);
   let s=await t.state();
   t.ok('does not say Speaking while audio is stalled',s.state!=='speaking',s);
   await t.page.waitForFunction(()=>window.__web>0&&window.PDXCompassOverlay.getState()==='speaking',null,{timeout:12000});
   s=await t.state();
   t.ok('stalled media falls back to Web Audio',s.web>0&&s.webRunning,s);
   await t.page.evaluate(()=>{
     sessionStorage.setItem('pdx_compass_speak_next',JSON.stringify({text:'Here is the requested profile.',at:Date.now()}));
   });
   await t.page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
   await t.page.waitForFunction(()=>Array.from(document.querySelectorAll('.pdx-co-log .pdx-co-msg')).some(d=>d.textContent==='Here is the requested profile.'),null,{timeout:15000});
   s=await t.state();
   t.ok('arrival speech is saved with previous conversation',s.log.includes('Here is the requested profile.')&&s.log.includes('Hello. How can I help you today?'),s);
   await t.page.waitForTimeout(1200);
   s=await t.state();
   t.ok('arrival status matches playback',s.state!=='speaking'||(s.web>0&&s.webRunning),s);
   await t.page.evaluate(()=>document.body.click());
   await t.page.waitForFunction(()=>window.__web>0&&window.PDXCompassOverlay.getState()==='speaking',null,{timeout:12000});
   s=await t.state();
   t.ok('audio plays after a tap on the new page',s.web>0&&s.webRunning,s);
 }),
 scenario('Blocked media fallback',{block:true,width:360},async t=>{
   await t.open();
   let s=await t.state();
   t.ok('chat fills a 360px phone',JSON.stringify(s.chat)==='[0,0,360,844]',s);
   await t.send('Hello hello');
   await t.page.waitForFunction(()=>window.__web>0&&window.PDXCompassOverlay.getState()==='speaking',null,{timeout:15000});
   s=await t.state();
   t.ok('blocked media plays through Web Audio',s.web>0&&s.webRunning,s);
 })
]);
};
try{await bodyTests();}finally{await browser.close();if(srv)await new Promise(r=>srv.close(r));}
console.log('\n'+passed+' passed, '+failed+' failed');
process.exit(failed?1:0);
