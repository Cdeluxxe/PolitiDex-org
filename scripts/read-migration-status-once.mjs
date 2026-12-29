const api="https://api.netlify.com/api/v1";
const site=process.env.NETLIFY_SITE_ID;
const headers={Authorization:"Bearer "+process.env.NETLIFY_AUTH_TOKEN,Accept:"application/json"};
async function get(p){
 const r=await fetch(api+p,{headers,signal:AbortSignal.timeout(30000)});
 if(!r.ok){await r.body?.cancel();return {httpError:r.status};}
 return await r.json();
}
const sp="/sites/"+encodeURIComponent(site);
const pick=d=>({id:d.id,branch:d.branch,context:d.context,state:d.state,commit:d.commit_ref,title:d.title,created:d.created_at,published:d.published_at,error:d.error_message||null,db:d.database_migrations?.error||undefined});
const s=await get(sp);
console.log("PUBLISHED "+JSON.stringify(s.published_deploy?pick(s.published_deploy):s.httpError||null));
const commits=["468da0095","7302f221b","ea5bac80f","132f2461c"];
let found=new Set();
for(let page=1;page<=6;page++){
 const list=await get(sp+"/deploys?per_page=100&page="+page);
 if(!Array.isArray(list)){console.log("DEPLOYS "+JSON.stringify(list));break;}
 for(const d of list){
   if(d.commit_ref && commits.some(c=>d.commit_ref.startsWith(c)) && (d.context==="production" || d.branch==="main")){
      const full=await get("/deploys/"+d.id);
      console.log("MAIN_DEPLOY "+JSON.stringify(pick(full.id?full:d)));
      found.add(d.commit_ref.slice(0,9));
   }
 }
 if(list.length<100 || (list.length && Date.parse(list[list.length-1].created_at)<Date.parse("2026-12-29T02:30:00Z"))) break;
}
console.log("FOUND "+JSON.stringify([...found]));
const db=await get(sp+"/database/branches");
const branches=(db.branches||[]).map(b=>b.branch_id);
if(!branches.includes("production"))branches.unshift("production");
console.log("DB_BRANCHES "+JSON.stringify(branches));
for(const b of branches){
 const m=await get(sp+"/database/migrations?branch="+encodeURIComponent(b));
 if(!Array.isArray(m.migrations)){console.log("MIGRATIONS "+JSON.stringify({branch:b,result:m}));continue;}
 const applied=m.migrations.filter(x=>x.applied).map(x=>x.name).sort();
 const relevant=m.migrations.filter(x=>Number(x.version)>=20270101001089).map(x=>({name:x.name,applied:x.applied}));
 console.log("MIGRATIONS "+JSON.stringify({branch:b,count:m.migrations.length,lastApplied:applied.slice(-6),relevant,unapplied:m.migrations.filter(x=>!x.applied).map(x=>x.name)}));
}
