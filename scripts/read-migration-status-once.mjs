const api="https://api.netlify.com/api/v1";
const site=process.env.NETLIFY_SITE_ID;
const headers={Authorization:"Bearer "+process.env.NETLIFY_AUTH_TOKEN,Accept:"application/json"};
async function get(p){
 const start=Date.now();
 console.log("GET "+p);
 try{
  const r=await fetch(api+p,{headers,signal:AbortSignal.timeout(30000)});
  console.log("HTTP "+r.status+" "+(Date.now()-start)+"ms "+p);
  if(!r.ok){await r.body?.cancel();return {httpError:r.status};}
  return await r.json();
 }catch(e){console.log("Request failed "+p+": "+e.name);return {requestError:e.name};}
}
const sp="/sites/"+encodeURIComponent(site);
const pick=d=>({id:d.id,branch:d.branch,context:d.context,state:d.state,commit:d.commit_ref,title:d.title,created:d.created_at,published:d.published_at,error:d.error_message||null,db:d.database_migrations?.error||undefined});
const migrations=async b=>{
 const m=await get(sp+"/database/migrations?branch="+encodeURIComponent(b));
 if(!Array.isArray(m.migrations)){console.log("MIGRATIONS "+JSON.stringify({branch:b,result:m}));return;}
 console.log("MIGRATIONS "+JSON.stringify({branch:b,count:m.migrations.length,relevant:m.migrations.filter(x=>Number(x.version)>=20270101001089).map(x=>x.name+":"+(x.applied?"applied":"pending")),unapplied:m.migrations.filter(x=>!x.applied).map(x=>x.name)}));
};
await migrations("production");
const prod=await get(sp+"/deploys?production=true&per_page=10");
if(Array.isArray(prod)){
 for(const d of prod){
  const full=await get("/deploys/"+d.id);
  console.log("MAIN_DEPLOY "+JSON.stringify(pick(full.id?full:d)));
 }
}else console.log("DEPLOYS "+JSON.stringify(prod));
const s=await get(sp);
console.log("PUBLISHED "+JSON.stringify(s.published_deploy?pick(s.published_deploy):null));
const db=await get(sp+"/database/branches");
const branches=(db.branches||[]).map(b=>b.branch_id).filter(b=>b!=="production");
console.log("DB_BRANCHES "+JSON.stringify(branches));
for(let i=0;i<branches.length;i+=8) await Promise.all(branches.slice(i,i+8).map(migrations));
