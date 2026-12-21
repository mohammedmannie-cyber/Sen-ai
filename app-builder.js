(function(){
const byId=id=>document.getElementById(id);
const appEsc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let activeApp=null;
let engineReady=false;
async function checkAIEngine(){
 const status=byId('aiEngineStatus');
 try{
  const response=await fetch('/api/ai/generate',{method:'GET',headers:{'Accept':'application/json'},cache:'no-store'});
  const data=await response.json();
  engineReady=Boolean(response.ok&&data.configured);
  if(status)status.textContent=engineReady?'AI engine connected · '+(data.model||'OpenAI'):'AI engine needs its private API key in Vercel Environment Variables (OPENAI_API_KEY).';
 }catch(error){engineReady=false;if(status)status.textContent='Could not check the AI engine connection. Please refresh and try again.';}
 return engineReady;
}
checkAIEngine();
function inferApp(prompt){
 const p=prompt.toLowerCase();
 if(/school|student|teacher|class|grade|attendance/.test(p))return {type:'school',label:'School management',entities:[['Students','Name, class, guardian, status'],['Teachers','Name, subject, email'],['Classes','Class name, teacher, room'],['Attendance','Student, date, status'],['Grades','Student, subject, score']]};
 if(/shop|store|inventory|stock|product|sales/.test(p))return {type:'inventory',label:'Inventory & sales',entities:[['Products','Name, SKU, price, stock'],['Orders','Order number, customer, total'],['Customers','Name, phone, email'],['Suppliers','Company, contact, phone'],['Stock movements','Product, quantity, date']]};
 if(/clinic|hospital|patient|appointment|doctor/.test(p))return {type:'clinic',label:'Clinic management',entities:[['Patients','Name, contact, record number'],['Appointments','Patient, doctor, date'],['Doctors','Name, specialty, availability'],['Visits','Patient, notes, date'],['Invoices','Patient, amount, status']]};
 if(/invoice|account|finance|expense|payment/.test(p))return {type:'finance',label:'Business finance',entities:[['Invoices','Number, customer, amount'],['Customers','Name, contact'],['Payments','Invoice, amount, date'],['Expenses','Category, amount, date'],['Reports','Period, revenue, expenses']]};
 if(/project|task|team|employee|client|crm/.test(p))return {type:'crm',label:'Business operations',entities:[['Clients','Name, contact, company'],['Projects','Name, owner, status'],['Tasks','Title, assignee, due date'],['Team members','Name, role, email'],['Activity','Event, user, date']]};
 return {type:'custom',label:'Business application',entities:[['Records','Name, category, status'],['Customers','Name, contact'],['Tasks','Title, owner, due date'],['Reports','Period, total, status']]};
}
function appHtml(name,prompt,language,model){
 const nav=model.entities.map((e,i)=>'<a href="#section-'+i+'">'+appEsc(e[0])+'</a>').join('');
 const cards=model.entities.slice(0,4).map((e,i)=>'<div class="stat"><span>'+appEsc(e[0])+'</span><b>'+(i===0?'128':i===1?'24':i===2?'8':'96')+'</b><small>Sample data · replace when connected</small></div>').join('');
 const tables=model.entities.map((e,i)=>'<section class="panel" id="section-'+i+'"><div class="panelhead"><div><small>DATA MODULE</small><h2>'+appEsc(e[0])+'</h2></div><button>+ Add '+appEsc(e[0].replace(/s$/,''))+'</button></div><p>'+appEsc(e[1])+'</p><div class="table"><div class="tr head"><span>'+appEsc(e[0].replace(/s$/,''))+'</span><span>Details</span><span>Status</span></div><div class="tr"><span>Sample record 01</span><span>'+appEsc(e[1].split(',')[0])+'</span><em>Active</em></div><div class="tr"><span>Sample record 02</span><span>'+appEsc(e[1].split(',')[1]||'Created date')+'</span><em>Active</em></div><div class="tr"><span>Sample record 03</span><span>'+appEsc(e[1].split(',')[2]||'Owner')+'</span><em>Review</em></div></div></section>').join('');
 return '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+appEsc(name)+'</title><style>*{box-sizing:border-box}body{margin:0;background:#f4f6fa;color:#172437;font:14px/1.5 Inter,Arial,sans-serif}.shell{display:grid;grid-template-columns:210px 1fr;min-height:100vh}.side{background:#101d30;color:#e8eff8;padding:22px 15px}.brand{font-size:17px;font-weight:800;margin:0 0 28px}.brand span{color:#58d8c4}.side a{display:block;color:#b6c5d8;text-decoration:none;padding:10px 11px;border-radius:7px;font-size:12px;margin:4px 0}.side a:first-of-type{background:#203951;color:white}.main{padding:26px;max-width:1200px;width:100%;margin:auto}.top{display:flex;justify-content:space-between;align-items:center;margin-bottom:25px}.top small,.panel small{color:#68809d;text-transform:uppercase;letter-spacing:1px;font-size:9px}.top h1{font-size:25px;margin:3px 0}.user{font-size:11px;color:#60718a}.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}.stat,.panel{background:white;border:1px solid #e3e9f0;border-radius:10px;padding:16px}.stat span{display:block;color:#708097;font-size:11px}.stat b{display:block;font-size:25px;margin:8px 0}.stat small{color:#94a1b2;font-size:9px}.panel{margin:14px 0}.panelhead{display:flex;justify-content:space-between;align-items:center;gap:10px}.panel h2{font-size:15px;margin:3px 0 10px}.panel p{font-size:11px;color:#718096}.panel button{border:0;background:#dff8f3;color:#176b61;border-radius:6px;padding:8px 11px;font-weight:700;font-size:10px}.table{margin-top:12px;border-top:1px solid #e8edf3}.tr{display:grid;grid-template-columns:1.1fr 1fr .5fr;gap:10px;padding:10px 5px;border-bottom:1px solid #edf1f5;font-size:10px;color:#65758b}.tr.head{font-weight:700;color:#42536a}.tr em{font-style:normal;color:#14805e}.intro{color:#718096;font-size:12px;margin:0 0 16px}@media(max-width:650px){.shell{grid-template-columns:1fr}.side{padding:12px;display:flex;gap:5px;overflow:auto}.brand{display:none}.side a{white-space:nowrap}.main{padding:15px}.stats{grid-template-columns:repeat(2,1fr)}.top h1{font-size:20px}}</style></head><body><div class="shell"><aside class="side"><div class="brand"><span>✦</span> '+appEsc(name)+'</div>'+nav+'</aside><main class="main"><div class="top"><div><small>'+appEsc(model.label)+'</small><h1>'+appEsc(name)+'</h1><div class="user">Application workspace · Prototype preview</div></div><div class="user">Admin ▾</div></div><p class="intro">'+appEsc(prompt)+'</p><div class="stats">'+cards+'</div>'+tables+'</main></div></body></html>';
}
function setPreview(html,title){byId('appFrame').srcdoc=html;byId('appFrame').style.display='block';byId('appPreviewEmpty').style.display='none';byId('appPreviewLabel').textContent='PREVIEW · '+title.toUpperCase();byId('saveAppBtn').disabled=false;byId('exportAppBtn').disabled=false;}
byId('buildAppBtn')?.addEventListener('click',async()=>{
 const prompt=byId('appPrompt').value.trim();
 if(prompt.length<15){alert('Please describe the application in a little more detail.');return;}
 const name=byId('appName').value.trim()||'My application';
 const language=byId('appLanguage').value;
 const button=byId('buildAppBtn');
 button.disabled=true;button.textContent='✧ SEN AI is planning your application…';
 try{
  const ready=await checkAIEngine();
  if(!ready)throw new Error('The AI engine is not connected yet. Add your private OPENAI_API_KEY in Vercel Project Settings → Environment Variables, then redeploy this preview.');
  const {data:sessionData,error:sessionError}=await db.auth.getSession();
  if(sessionError||!sessionData?.session?.access_token)throw new Error('Please sign in to your SEN AI business workspace first.');
  const response=await fetch('/api/ai/generate',{
   method:'POST',
   headers:{'Content-Type':'application/json','Authorization':'Bearer '+sessionData.session.access_token},
   body:JSON.stringify({prompt,name,language})
  });
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'SEN AI could not generate the application plan.');
  const blueprint=result.blueprint;
  if(!blueprint||!Array.isArray(blueprint.entities)||!blueprint.entities.length)throw new Error('The AI returned an incomplete application blueprint. Please try again.');
  const model={
   type:blueprint.app_type||'custom',
   label:blueprint.label||'Business application',
   entities:blueprint.entities.slice(0,7).map(entity=>[
    String(entity.name||'Records').slice(0,60),
    (Array.isArray(entity.fields)?entity.fields:[]).slice(0,6).map(field=>String(field).slice(0,60)).join(', ')
   ]),
   roles:Array.isArray(blueprint.roles)?blueprint.roles.slice(0,4):['Admin','Member'],
   workflows:Array.isArray(blueprint.workflows)?blueprint.workflows.slice(0,6):[]
  };
  const schema={type:model.type,label:model.label,summary:String(blueprint.summary||''),language,model:result.model||'OpenAI',pages:Array.isArray(blueprint.pages)?blueprint.pages.slice(0,7):['Overview',...model.entities.map(e=>e[0])],entities:model.entities.map(e=>({name:e[0],fields:e[1].split(',').map(s=>s.trim()).filter(Boolean)})),roles:model.roles,workflows:model.workflows};
  const html=appHtml(name,prompt,language,model);
  activeApp={name,prompt,language,app_type:model.type,app_schema:schema,html_preview:html,status:'draft'};
  setPreview(html,name);
  const note=byId('aiEngineStatus');
  if(note)note.textContent='Real AI response received · '+(result.model||'OpenAI')+' · Blueprint generated. Preview data is sample data; database actions and publishing are not built yet.';
 }catch(error){
  const note=byId('aiEngineStatus');
  if(note)note.textContent=error.message||'SEN AI could not complete the request.';
 }finally{
  button.disabled=false;button.textContent='✧ Generate AI application blueprint';
 }
});
byId('exportAppBtn')?.addEventListener('click',()=>{
 if(!activeApp)return;
 const blob=new Blob([activeApp.html_preview],{type:'text/html'});
 const url=URL.createObjectURL(blob);const a=document.createElement('a');
 a.href=url;a.download=(activeApp.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'sen-ai-app')+'-prototype.html';
 a.click();URL.revokeObjectURL(url);
});
byId('saveAppBtn')?.addEventListener('click',async()=>{
 if(!activeApp)return;
 if(!currentUser){showAuth('Sign in to save your application.');return;}
 const btn=byId('saveAppBtn');btn.disabled=true;btn.textContent='Saving…';
 const payload={owner_id:currentUser.id,title:activeApp.name,prompt:activeApp.prompt,app_type:activeApp.app_type,app_schema:activeApp.app_schema,html_preview:activeApp.html_preview,status:'draft'};
 let result;
 if(activeApp.id)result=await db.from('app_projects').update(payload).eq('id',activeApp.id).select().single();
 else result=await db.from('app_projects').insert(payload).select().single();
 btn.disabled=false;
 if(result.error){btn.textContent='Save project';alert('Could not save app: '+result.error.message);return;}
 activeApp.id=result.data.id;btn.textContent='Saved ✓';window.renderApps();
});
window.renderApps=async function(){
 const el=byId('appProjectList');if(!el)return;
 if(!currentUser){el.innerHTML='<div class="projectempty">Sign in to view your saved applications.</div>';return;}
 el.innerHTML='<div class="projectempty">Loading your apps…</div>';
 const {data,error}=await db.from('app_projects').select('id,title,prompt,app_type,app_schema,html_preview,status,created_at').order('created_at',{ascending:false});
 if(error){el.innerHTML='<div class="projectempty">Could not load apps: '+appEsc(error.message)+'</div>';return;}
 if(!data?.length){el.innerHTML='<div class="projectempty">No saved applications yet. Create your first app prototype.</div>';return;}
 el.innerHTML=data.map(x=>'<div class="projectrow"><div><b>'+appEsc(x.title)+'</b><span class="muted">'+appEsc(x.app_type)+' · Saved '+appEsc(new Date(x.created_at).toLocaleString())+'</span></div><div class="app-project-actions"><button class="btn secondary" data-open-app="'+x.id+'">Open</button></div></div>').join('');
 el.querySelectorAll('[data-open-app]').forEach(button=>button.addEventListener('click',()=>{
  const item=data.find(x=>x.id===button.dataset.openApp);if(!item)return;
  activeApp={id:item.id,name:item.title,prompt:item.prompt,app_type:item.app_type,app_schema:item.app_schema,html_preview:item.html_preview,status:item.status};
  byId('appName').value=item.title;byId('appPrompt').value=item.prompt;byId('appLanguage').value=item.app_schema?.language||'English';
  setPreview(item.html_preview,item.title);showPage('appbuilder');
 }));
};
})();