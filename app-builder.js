(function(){
const byId=id=>document.getElementById(id);
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let activeApp=null;
let blueprint=null;
let chatHistory=[];
let engineReady=false;
let currentEntity='';

async function checkAIEngine(){
 const status=byId('aiEngineStatus');
 try{
  const response=await fetch('/api/ai/generate',{headers:{Accept:'application/json'},cache:'no-store'});
  const data=await response.json();
  engineReady=Boolean(response.ok&&data.configured);
  if(status)status.textContent=engineReady?'AI engine connected · '+(data.model||'OpenAI'):'AI engine needs its private API key in Vercel Preview settings.';
 }catch(error){engineReady=false;if(status)status.textContent='Could not check the AI engine. Refresh and try again.';}
 return engineReady;
}
checkAIEngine();

function normalizedBlueprint(value){
 const entities=(Array.isArray(value?.entities)?value.entities:[]).slice(0,7).map((entity,index)=>({
  name:String(entity?.name||('Records '+(index+1))).slice(0,60),
  fields:(Array.isArray(entity?.fields)?entity.fields:[]).slice(0,8).map((field,i)=>String(field||('Field '+(i+1))).slice(0,60))
 }));
 return {
  app_type:String(value?.app_type||'custom'),
  label:String(value?.label||'Business application').slice(0,80),
  summary:String(value?.summary||'A business application built with SEN AI.').slice(0,500),
  pages:(Array.isArray(value?.pages)?value.pages:[]).slice(0,8).map(x=>String(x).slice(0,60)),
  entities:entities.length?entities:[{name:'Records',fields:['Name','Details','Status']}],
  roles:(Array.isArray(value?.roles)?value.roles:[]).slice(0,5).map(x=>String(x).slice(0,40)),
  workflows:(Array.isArray(value?.workflows)?value.workflows:[]).slice(0,8).map(x=>String(x).slice(0,160)),
  assistant_message:String(value?.assistant_message||'I updated the application plan.').slice(0,500)
 };
}
function addChatLine(role,message){
 const log=byId('appChatLog');if(!log)return;
 const row=document.createElement('div');row.className='chat-line '+(role==='user'?'chat-user':'chat-ai');
 const who=document.createElement('b');who.textContent=role==='user'?'You':'SEN AI';
 const body=document.createElement('p');body.textContent=message;
 row.append(who,body);log.appendChild(row);log.scrollTop=log.scrollHeight;
}
function rebuildChat(){
 const log=byId('appChatLog');if(!log)return;log.innerHTML='';
 chatHistory.forEach(item=>addChatLine(item.role,item.content));
}
function buildAppHtml(appId,name,schema){
 const safeConfig=JSON.stringify({appId,name,schema}).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+esc(name)+'</title><style>'+
 '*{box-sizing:border-box}body{margin:0;background:#f3f6fa;color:#1a293b;font:14px/1.5 Inter,Arial,sans-serif}.shell{min-height:100vh;display:grid;grid-template-columns:220px 1fr}.side{background:#102036;color:#fff;padding:22px 14px}.brand{font-weight:800;font-size:17px;margin:0 0 7px}.muted{color:#8fa2b8;font-size:11px}.nav{margin-top:22px}.nav button{display:block;width:100%;text-align:left;background:transparent;border:0;color:#c3d0df;padding:11px;border-radius:7px;margin:3px 0;cursor:pointer}.nav button.active{background:#24405c;color:#fff}.main{padding:25px;max-width:1150px;width:100%;margin:auto}.top{display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:20px}.top h1{font-size:24px;margin:3px 0}.summary{color:#6d7e91;max-width:650px}.tag{font-size:10px;color:#15816f;font-weight:700;letter-spacing:1px;text-transform:uppercase}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:18px 0}.card,.panel{background:#fff;border:1px solid #e0e7ef;border-radius:10px;padding:15px}.card span{color:#718198;font-size:11px}.card b{display:block;font-size:23px;margin-top:6px}.panel h2{font-size:16px;margin:0 0 12px}.actions{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.btn{border:0;background:#167d70;color:#fff;padding:9px 13px;border-radius:7px;font-weight:700;cursor:pointer}.btn.secondary{background:#e8eff5;color:#30465c}.btn.danger{background:#fff0ef;color:#b43b34}.form{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0}.form input{min-width:140px;flex:1;padding:10px;border:1px solid #d6e0e9;border-radius:7px}.table{width:100%;border-collapse:collapse}.table th,.table td{text-align:left;padding:10px 8px;border-bottom:1px solid #edf1f5;font-size:12px}.table th{color:#718198}.empty{padding:24px;text-align:center;color:#8795a6}.status{color:#13785d}.hint{font-size:11px;color:#8190a2;margin-top:12px}@media(max-width:700px){.shell{grid-template-columns:1fr}.side{padding:12px}.brand{margin:0}.nav{display:flex;overflow:auto;margin-top:8px}.nav button{white-space:nowrap;width:auto}.main{padding:14px}.cards{grid-template-columns:1fr 1fr}.top h1{font-size:20px}}'+
 '</style></head><body><div class="shell"><aside class="side"><div class="brand">'+esc(name)+'</div><div class="muted">BUILT WITH SEN AI</div><nav class="nav" id="nav"></nav></aside><main class="main"><div class="top"><div><div class="tag">BUSINESS WORKSPACE</div><h1>'+esc(name)+'</h1><div class="summary">'+esc(schema.summary)+'</div></div><div class="muted">Your private app</div></div><div class="cards" id="stats"></div><section class="panel"><div class="actions"><div><div class="tag">DATA MODULE</div><h2 id="entityTitle">Records</h2></div><button class="btn" id="showForm">+ Add record</button></div><form class="form" id="recordForm" hidden></form><div id="recordTable"><div class="empty">Loading your saved records…</div></div><div class="hint">Records are saved to your SEN AI account database. Only your account can access this app’s data.</div></section><section class="panel" style="margin-top:14px"><h2>How this app works</h2><ul id="workflows"></ul></section></main></div><script>'+
 'const CFG='+safeConfig+';const nav=document.getElementById("nav"),form=document.getElementById("recordForm"),table=document.getElementById("recordTable");let entity=(CFG.schema.entities[0]||{name:"Records",fields:["Name"]}).name;let records=[];'+
 'const esc=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]));'+
 'function send(type,extra={}){parent.postMessage({source:"SENAI_APP",type,appId:CFG.appId,entity,...extra},"*")}'+
 'function renderNav(){nav.innerHTML="";CFG.schema.entities.forEach(e=>{const b=document.createElement("button");b.textContent=e.name;b.className=e.name===entity?"active":"";b.onclick=()=>{entity=e.name;form.hidden=true;renderNav();document.getElementById("entityTitle").textContent=entity;send("LOAD")};nav.appendChild(b)})}'+
 'function renderRows(){if(!records.length){table.innerHTML="<div class=\\"empty\\">No records yet. Add your first record above.</div>";return}const fields=(CFG.schema.entities.find(e=>e.name===entity)?.fields||[]).slice(0,4);let html="<table class=\\"table\\"><thead><tr>"+fields.map(f=>"<th>"+esc(f)+"</th>").join("")+"<th>Action</th></tr></thead><tbody>";records.forEach(r=>{html+="<tr>"+fields.map(f=>"<td>"+esc(r.data?.[f]||"—")+"</td>").join("")+"<td><button class=\\"btn secondary\\" data-edit=\\""+esc(r.id)+"\\">Edit</button> <button class=\\"btn danger\\" data-del=\\""+esc(r.id)+"\\">Delete</button></td></tr>"});html+="</tbody></table>";table.innerHTML=html;table.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>send("DELETE",{recordId:b.dataset.del}));table.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>{const row=records.find(r=>r.id===b.dataset.edit);if(!row)return;renderForm();const fs=(CFG.schema.entities.find(e=>e.name===entity)?.fields||[]).slice(0,8);fs.forEach((f,i)=>{if(form.elements["f"+i])form.elements["f"+i].value=row.data?.[f]||""});form.dataset.editId=row.id;form.hidden=false})}'+
 'function renderForm(){const fields=(CFG.schema.entities.find(e=>e.name===entity)?.fields||[]).slice(0,8);form.innerHTML=fields.map((f,i)=>"<input name=\\"f"+i+"\\" placeholder=\\""+esc(f)+"\\" aria-label=\\""+esc(f)+"\\" "+(i===0?"required":"")+">").join("")+"<button class=\\"btn\\" type=\\"submit\\">Save record</button><button class=\\"btn secondary\\" type=\\"button\\" id=\\"cancelForm\\">Cancel</button>";document.getElementById("cancelForm").onclick=()=>form.hidden=true}'+
 'document.getElementById("showForm").onclick=()=>{renderForm();delete form.dataset.editId;form.hidden=false};form.onsubmit=e=>{e.preventDefault();const fields=(CFG.schema.entities.find(x=>x.name===entity)?.fields||[]).slice(0,8);const data={};fields.forEach((f,i)=>{const v=form.elements["f"+i]?.value?.trim();if(v)data[f]=v});if(!Object.keys(data).length)return;const editId=form.dataset.editId;if(editId)send("UPDATE",{recordId:editId,data});else send("CREATE",{data});delete form.dataset.editId;form.reset();form.hidden=true};'+
 'document.getElementById("workflows").innerHTML=(CFG.schema.workflows||[]).map(x=>"<li>"+esc(x)+"</li>").join("");document.getElementById("stats").innerHTML=CFG.schema.entities.slice(0,3).map(e=>"<div class=\\"card\\"><span>"+esc(e.name)+"</span><b id=\\"count-"+esc(e.name.replace(/[^a-z0-9]/gi,""))+"\\">0</b></div>").join("");'+
 'window.addEventListener("message",e=>{const d=e.data||{};if(d.appId!==CFG.appId)return;if(d.type==="DATA"){records=Array.isArray(d.records)?d.records:[];renderRows();const counter=document.getElementById("count-"+entity.replace(/[^a-z0-9]/gi,""));if(counter)counter.textContent=records.length}});renderNav();document.getElementById("entityTitle").textContent=entity;send("READY");'+
 '</script></body></html>';
}
function setPreview(){
 if(!activeApp?.id||!blueprint)return;
 const html=buildAppHtml(activeApp.id,activeApp.name,blueprint);
 const frame=byId('appFrame');frame.srcdoc=html;frame.style.display='block';byId('appPreviewEmpty').style.display='none';
 byId('appPreviewLabel').textContent='LIVE APP · '+activeApp.name.toUpperCase();
 byId('saveAppBtn').disabled=false;
}
async function loadEntityRecords(entity){
 if(!activeApp?.id||!currentUser)return;
 currentEntity=entity;
 const {data,error}=await db.from('app_records').select('id,entity_name,data,created_at').eq('app_id',activeApp.id).eq('entity_name',entity).order('created_at',{ascending:false}).limit(100);
 if(error){console.error('Could not load app records:',error.message);return;}
 byId('appFrame').contentWindow?.postMessage({type:'DATA',appId:activeApp.id,records:data||[]},'*');
}
window.addEventListener('message',async event=>{
 const frame=byId('appFrame');if(!frame||event.source!==frame.contentWindow)return;
 const msg=event.data||{};if(msg.source!=='SENAI_APP'||!activeApp?.id||msg.appId!==activeApp.id)return;
 if(msg.type==='READY'){await loadEntityRecords(msg.entity);return;}
 if(!currentUser)return;
 if(msg.type==='CREATE'){
  const {error}=await db.from('app_records').insert({app_id:activeApp.id,owner_id:currentUser.id,entity_name:String(msg.entity||'Records').slice(0,60),data:msg.data&&typeof msg.data==='object'?msg.data:{}});
  if(error){alert('Could not save this record: '+error.message);return;}
  await loadEntityRecords(msg.entity);
 }
 if(msg.type==='UPDATE'){
  const {error}=await db.from('app_records').update({data:msg.data,updated_at:new Date().toISOString()}).eq('id',msg.recordId).eq('app_id',activeApp.id);
  if(error){alert('Could not update this record: '+error.message);return;}
  await loadEntityRecords(msg.entity);
 }
 if(msg.type==='DELETE'){
  const {error}=await db.from('app_records').delete().eq('id',msg.recordId).eq('app_id',activeApp.id);
  if(error){alert('Could not delete this record: '+error.message);return;}
  await loadEntityRecords(msg.entity);
 }
});
async function saveActiveApp(){
 if(!activeApp||!currentUser)return;
 const payload={owner_id:currentUser.id,title:activeApp.name,prompt:activeApp.prompt,app_type:blueprint.app_type,app_schema:blueprint,chat_history:chatHistory,html_preview:'',status:'draft'};
 let result;
 if(activeApp.id)result=await db.from('app_projects').update(payload).eq('id',activeApp.id).select().single();
 else result=await db.from('app_projects').insert(payload).select().single();
 if(result.error)throw new Error('The AI built the plan, but SEN AI could not save the app: '+result.error.message);
 activeApp.id=result.data.id;return result.data;
}
async function sendChat(){
 const input=byId('appChatInput'),message=input.value.trim();if(message.length<2)return;
 const name=byId('appName').value.trim()||'My application',language=byId('appLanguage').value;
 if(!currentUser){showAuth('Sign in to build and save your business application.');return;}
 const button=byId('sendAppChat');button.disabled=true;button.textContent='SEN AI is working…';
 chatHistory.push({role:'user',content:message});addChatLine('user',message);input.value='';
 try{
  if(!await checkAIEngine())throw new Error('The SEN AI engine is not configured in Vercel Preview.');
  const {data:sessionData}=await db.auth.getSession();const token=sessionData?.session?.access_token;
  if(!token)throw new Error('Your session expired. Please sign in again.');
  const response=await fetch('/api/ai/chat',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({message,name,language,blueprint,history:chatHistory.slice(-12)})});
  const result=await response.json();if(!response.ok)throw new Error(result.error||'SEN AI could not complete the request.');
  blueprint=normalizedBlueprint(result.blueprint);
  const assistantText=blueprint.assistant_message||'I updated your application.';
  chatHistory.push({role:'assistant',content:assistantText});
  activeApp=activeApp||{id:null,name,prompt:message};
  activeApp.name=name;activeApp.prompt=[activeApp.prompt,message].filter(Boolean).join('\n');
  await saveActiveApp();
  rebuildChat();setPreview();
  const status=byId('aiEngineStatus');if(status)status.textContent='AI response received · '+(result.model||'OpenAI')+' · app saved with real database records.';
 }catch(error){
  chatHistory.pop();addChatLine('assistant','I could not finish that change: '+(error.message||'Please try again.'));
  const status=byId('aiEngineStatus');if(status)status.textContent=error.message||'SEN AI could not complete the request.';
 }finally{button.disabled=false;button.textContent='Send to SEN AI';}
}
byId('sendAppChat')?.addEventListener('click',sendChat);
byId('appChatInput')?.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();sendChat()}});
byId('saveAppBtn')?.addEventListener('click',async()=>{try{await saveActiveApp();byId('saveAppBtn').textContent='Saved ✓';}catch(e){alert(e.message)}});
window.renderApps=async function(){
 const el=byId('appProjectList');if(!el)return;if(!currentUser){el.innerHTML='<div class="projectempty">Sign in to view your saved applications.</div>';return;}
 el.innerHTML='<div class="projectempty">Loading your apps…</div>';
 const {data,error}=await db.from('app_projects').select('id,title,prompt,app_type,app_schema,chat_history,created_at').order('created_at',{ascending:false});
 if(error){el.innerHTML='<div class="projectempty">Could not load apps: '+esc(error.message)+'</div>';return;}
 if(!data?.length){el.innerHTML='<div class="projectempty">No applications yet. Start a conversation with SEN AI to build one.</div>';return;}
 el.innerHTML=data.map(x=>'<div class="projectrow"><div><b>'+esc(x.title)+'</b><span class="muted">'+esc(x.app_type)+' · Saved '+esc(new Date(x.created_at).toLocaleString())+'</span></div><div class="app-project-actions"><button class="btn secondary" data-open-app="'+x.id+'">Open app</button></div></div>').join('');
 el.querySelectorAll('[data-open-app]').forEach(button=>button.addEventListener('click',()=>{
  const item=data.find(x=>x.id===button.dataset.openApp);if(!item)return;
  activeApp={id:item.id,name:item.title,prompt:item.prompt};blueprint=normalizedBlueprint(item.app_schema||{});chatHistory=Array.isArray(item.chat_history)?item.chat_history:[];
  byId('appName').value=item.title;byId('appLanguage').value='English';rebuildChat();setPreview();showPage('appbuilder');
 }));
};
})();