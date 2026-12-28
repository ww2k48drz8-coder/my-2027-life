const $=s=>document.querySelector(s), main=$('#main');
const root=document.documentElement;
root.dataset.theme=localStorage.theme||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
$('#theme').onclick=()=>localStorage.theme=root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';
function el(tag,props={},...kids){const n=Object.assign(document.createElement(tag),props);n.append(...kids);return n}
const status=t=>$('#status').textContent=t;
const FOLDERS=[
['myself','Myself','Identity, growth and reflections'],
['calendar','Calendar & Daily Planning','Days, habits and reviews'],
['goals','Goals & Progress','Goals, vision and dreams'],
['finances','Finances & Savings','Savings, spending and wishlist'],
['career','Career & Opportunities','Pathways and skills'],
['education','Education & Learning','NCEA, study and courses'],
['wellness','Wellness & Faith','Routines, rest and prayer'],
['future','My Future','Dream life and letters']];

let db,user,data={},pending={},timer;
const draftKey=()=>'draft:'+user.id;
function keepDraft(){try{Object.keys(pending).length?localStorage[draftKey()]=JSON.stringify(pending):localStorage.removeItem(draftKey())}catch{}}
function save(key,value){data[key]=pending[key]=value;keepDraft();status('Saving…');clearTimeout(timer);timer=setTimeout(flush,700)}
let busy=null;
function flush(){return busy||=(async()=>{
  for(const [key,value] of Object.entries(pending)){
    const {error}=await (value===null?db.from('records').delete().eq('key',key):db.from('records').upsert({user_id:user.id,key,data:value,updated_at:new Date().toISOString()}));
    if(error){status('Not saved, will retry');clearTimeout(timer);timer=setTimeout(flush,10000);return}
    if(pending[key]===value)delete pending[key];
    keepDraft();
  }
  status('Saved');
})().finally(()=>{busy=null;if(Object.keys(pending).length&&$('#status').textContent==='Saved')flush()})}
addEventListener('online',()=>user&&flush());

async function fetchAll(){const rows=[];for(let i=0;;i+=1000){
  const {data:d,error}=await db.from('records').select('key,data').order('key').range(i,i+999);
  if(error)throw error;rows.push(...d);if(d.length<1000)return rows}}
async function load(){
  main.textContent='Loading…';
  try{
    const rows=await fetchAll();
    try{pending=JSON.parse(localStorage[draftKey()]||'{}')}catch{pending={}}
    data={...Object.fromEntries(rows.map(r=>[r.key,r.data])),...pending};
    render();if(Object.keys(pending).length)flush();
  }catch{main.replaceChildren(el('p',{textContent:'Could not load your information. Check your connection.'}),el('button',{textContent:'Try again',onclick:load}))}
}

function field(key,name,label,area){
  const input=el(area?'textarea':'input',{value:data[key]?.[name]||''});
  input.oninput=()=>save(key,{...data[key],[name]:input.value});
  return el('label',{},label,input);
}
function today(){const d=new Date();return 'day:'+[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-')}

function home(){
  const k=today(),name=data.profile?.name;
  main.replaceChildren(
    el('h1',{textContent:name?'Welcome, '+name:'Welcome'}),
    el('p',{textContent:new Date().toLocaleDateString('en-NZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}),
    el('button',{textContent:'Go to folders',onclick:()=>$('.tiles').scrollIntoView()}),
    ...dayFields(k),
    el('h2',{textContent:'Next 7 days'}),...(upcoming(7).length?upcoming(7):[el('p',{textContent:'Nothing coming up yet.'})]),
    el('a',{href:'#calendar',textContent:'Open calendar and habits'}),
    el('h2',{textContent:'Current goals'}),...(goalSummary().length?goalSummary():[el('p',{textContent:'No current goals yet.'})]),
    el('h2',{textContent:'Savings'}),...(savingsSummary().length?savingsSummary():[el('p',{textContent:'No savings goals yet.'})]),
    el('h2',{textContent:'Study deadlines'}),...(deadlines().length?deadlines():[el('p',{textContent:'Nothing due in the next 30 days.'})]),
    el('h2',{textContent:'Brain dump'}),field('notes','text','Quick notes',true),
    el('nav',{className:'tiles'},...FOLDERS.map(([id,t,d])=>el('a',{href:'#'+id},el('b',{textContent:t}),el('small',{textContent:d})))),
    el('h2',{textContent:'Your account'}),field('profile','name','Name for your welcome'),
    el('button',{textContent:'Export backup',onclick:exportData}),restoreControl(),
    el('button',{textContent:'Sign out',onclick:signOut}),
    el('button',{textContent:'Delete my account',onclick:deleteAccount}));
  extras();
}
function render(){
  if(!user)return;
  const f=FOLDERS.find(x=>'#'+x[0]===location.hash);
  if(!f)return home();
  if(PAGES[f[0]]){page(f[0]);return scrollTo(0,0)}
  if(f[0]==='goals'){goals();return}
  if(f[0]==='calendar'){calendar();return scrollTo(0,0)}
  main.replaceChildren(el('a',{href:'#home',textContent:'Back to home'}),el('h1',{textContent:f[1]}),
    el('p',{textContent:'The full tools for this folder arrive in a later stage. Anything you write here is saved.'}),
    field('folder:'+f[0],'text','Folder notes',true));
  scrollTo(0,0);
}
addEventListener('hashchange',render);

async function exportData(){
  await flush();
  try{const rows=await fetchAll();
    const a=el('a',{href:URL.createObjectURL(new Blob([JSON.stringify({app:'life-os',version:1,records:Object.fromEntries(Object.entries({...Object.fromEntries(rows.map(r=>[r.key,r.data])),...pending}).filter(e=>e[1]))},null,2)],{type:'application/json'})),download:'life-os-backup-'+today().slice(4)+'.json'});
    a.click();
  }catch{alert('Export failed. Check your connection and try again.')}
}
function restoreControl(){
  const input=el('input',{type:'file',accept:'.json'});
  input.onchange=async()=>{
    try{const b=JSON.parse(await input.files[0].text());
      if(b.app!=='life-os'||!b.records)throw 0;
      if(!confirm('Restore this backup? Matching entries will be replaced.'))return;
      for(const [k,v] of Object.entries(b.records))if(v)save(k,v);
      await flush();render();
    }catch{alert('That is not a valid Life OS backup.')}
  };
  return el('label',{},'Restore a backup',input);
}
async function signOut(){
  await flush();
  if(Object.keys(pending).length&&!confirm('Some changes are not saved and will be lost. Sign out anyway?'))return;
  clearTimeout(timer);localStorage.removeItem(draftKey());pending={};await db.auth.signOut();
}
async function deleteAccount(){
  if(prompt('This permanently deletes your account and entries. Export first. Type DELETE to continue.')!=='DELETE')return;
  clearTimeout(timer);
  const bucket=db.storage.from('uploads');
  for(;;){const {data:f,error:e}=await bucket.list(user.id);if(e)return alert('Could not delete your pictures.');if(!f.length)break;
    const r=await bucket.remove(f.map(x=>user.id+'/'+x.name));if(r.error||!r.data.length)return alert('Could not delete your pictures.')}
  const {error}=await db.rpc('delete_my_account');
  if(error)return alert('Could not delete the account.');
  localStorage.removeItem(draftKey());pending={};await db.auth.signOut({scope:'local'});
}

const here=location.origin+location.pathname;
function signIn(){
  const email=el('input',{type:'email',autocomplete:'email'}),pass=el('input',{type:'password',autocomplete:'current-password'}),msg=el('p',{role:'status'});
  const run=(label,fn,ok)=>el('button',{textContent:label,onclick:async()=>{msg.textContent='Please wait…';const {error}=await fn();msg.textContent=error?error.message:ok||''}});
  const creds=()=>({email:email.value.trim(),password:pass.value});
  main.replaceChildren(el('h1',{textContent:'Your private space'}),el('label',{},'Email',email),el('label',{},'Password',pass),
    run('Sign in',()=>db.auth.signInWithPassword(creds())),
    run('Create account',()=>db.auth.signUp({...creds(),options:{emailRedirectTo:here}}),'Check your email to confirm.'),
    run('Continue with Google',()=>db.auth.signInWithOAuth({provider:'google',options:{redirectTo:here}})),
    run('Reset password',()=>db.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:here}),'Check your email for a reset link.'),msg);
}
function newPassword(){
  const p=el('input',{type:'password',autocomplete:'new-password'});
  main.replaceChildren(el('label',{},'New password',p),el('button',{textContent:'Save new password',onclick:async()=>{
    const {error}=await db.auth.updateUser({password:p.value});error?alert(error.message):load()}}));
}
if(!CONFIG.url||!CONFIG.key)main.textContent='Setup needed: add your Supabase URL and publishable key to config.js (see README).';
else{
  db=supabase.createClient(CONFIG.url,CONFIG.key,{auth:{flowType:'pkce'}});
  db.auth.onAuthStateChange((event,session)=>setTimeout(()=>{
    const next=session?.user||null;
    if(event==='PASSWORD_RECOVERY'){user=next;return newPassword()}
    if(!next){user=null;data={};pending={};status('');return signIn()}
    if(next.id!==user?.id){user=next;load()}
  }));
  document.addEventListener('visibilitychange',()=>{if(!user)return;if(document.hidden)flush();else if(!Object.keys(pending).length&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName))load()});
}
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
