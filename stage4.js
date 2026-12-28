const money=n=>'$'+(+n||0).toFixed(2), sum=(a,f)=>a.reduce((t,x)=>t+Math.round((+f(x)||0)*100),0)/100;
const tabs={finances:'Savings',education:'NCEA'};let month=iso(new Date()).slice(0,7),calcs=[];
const redraw=()=>page(location.hash.slice(1));
const calc=(tag,fn)=>{const n=el(tag);const f=()=>fn(n);calcs.push(f);f();return n};
const line=fn=>calc('p',n=>n.textContent=fn());
function control(k,[name,label,type='text']){
  const v=data[k]?.[name]??'';
  const i=Array.isArray(type)?select(type,v||type[0],label):type==='area'?el('textarea',{value:v}):input(type,v,label);
  if(type==='number'){i.min=0;i.step='0.01';i.inputMode='decimal'}
  i.oninput=()=>{save(k,{...data[k],[name]:i.value});calcs.forEach(f=>f())};
  return el('label',{},label,i);
}
function records(prefix,fields,noun,extra){
  const items=list(prefix);
  return [btn('Add '+noun,()=>{const k=newId(prefix);opened.add(k);const d={};
      for(const [n,,t] of fields){if(Array.isArray(t))d[n]=t[0];if(n==='date')d[n]=iso(new Date())}
      save(k,d);redraw()}),
    ...(items.length?[]:[el('p',{textContent:'Nothing added yet.'})]),
    ...items.sort((a,b)=>(b[1].date||'').localeCompare(a[1].date||'')).map(([k])=>{
      const d=el('details',{className:'card',open:opened.has(k)},calc('summary',n=>n.textContent=data[k]?.[fields[0][0]]||'New '+noun),
        ...fields.map(f=>control(k,f)),...(extra?extra(k):[]),
        btn('Delete '+noun,async()=>{if(!confirm('Delete this?'))return;const p=data[k].path;
          if(p){const {error}=await db.storage.from('uploads').remove([p]);if(error)return alert('Could not delete the picture.')}
          save(k,null);redraw()}));
      d.ontoggle=()=>d.open?opened.add(k):opened.delete(k);return d})];
}
const savedTotal=g=>sum(g.adds||[],a=>a.amount);
function contributions(k){
  const amt=input('number','','Amount to add');amt.step='0.01';const adds=data[k].adds||[];
  const put=a=>{save(k,{...data[k],adds:a});redraw()};
  return [line(()=>money(savedTotal(data[k]||{}))+' saved of '+money(data[k]?.target)),
    calc('progress',p=>{p.max=+data[k]?.target||1;p.value=savedTotal(data[k]||{})}),
    amt,btn('Add contribution',()=>+amt.value&&put([...adds,{id:crypto.randomUUID(),date:iso(new Date()),amount:+amt.value}])),
    ...adds.map(a=>el('div',{},nice(a.date)+': '+money(a.amount)+' ',btn('Remove',()=>put(adds.filter(x=>x.id!==a.id)))))];
}
function wish(k){
  const w=data[k],file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',ariaLabel:'Picture'}),msg=el('p',{role:'status'});
  const img=el('img',{alt:w.name||'Wishlist item',hidden:!w.path});
  if(w.path)db.storage.from('uploads').createSignedUrl(w.path,3600).then(({data:d})=>d&&(img.src=d.signedUrl));
  file.onchange=async()=>{try{msg.textContent='Uploading…';
    const blob=await shrink(file.files[0]),path=user.id+'/'+crypto.randomUUID()+'.jpg';
    const {error}=await db.storage.from('uploads').upload(path,blob,{contentType:'image/jpeg'});if(error)throw error;
    const old=data[k].path;save(k,{...data[k],path});if(old)await db.storage.from('uploads').remove([old]);redraw();
  }catch(e){msg.textContent='Could not upload: '+e.message}};
  return [img,file,msg,btn('Open link',()=>{const u=data[k].link||'';/^https?:\/\//i.test(u)?open_(u):alert('Add a link starting with https://')})];
}
const open_=u=>window.open(u,'_blank','noopener,noreferrer');
function budget(){
  const k='budget:'+month,b=()=>data[k]||{};
  const spent=c=>sum(list('spend:').filter(([,s])=>s.date?.startsWith(month)&&(!c||(s.cat||'').trim().toLowerCase()===c.toLowerCase())),x=>x[1].amount);
  const prev=new Date(month+'-15T12:00');prev.setMonth(prev.getMonth()-1);const carried=data['budget:'+iso(prev).slice(0,7)]?.notes;
  const cat=input('text','','Category');
  return [input('month',month,'Month',v=>{if(v){month=v;redraw()}}),
    ...(carried?[el('p',{textContent:'Notes from last month: '+carried})]:[]),
    control(k,['income','Money you expect','number']),control(k,['savings','Planned savings','number']),
    line(()=>'Spent: '+money(spent())+'. Left after savings and spending: '+money((+b().income||0)-(+b().savings||0)-spent())),
    el('h2',{textContent:'Category limits'}),
    ...Object.keys(b().limits||{}).map(c=>el('div',{className:'card'},el('b',{textContent:c}),
      line(()=>money(spent(c))+' spent of '+money(b().limits?.[c])),
      btn('Remove limit',()=>{const l={...b().limits};delete l[c];save(k,{...b(),limits:l});redraw()}))),
    cat,(()=>{const amt=input('number','','Limit');return el('div',{},amt,btn('Set limit',()=>{if(!cat.value.trim()||!amt.value)return alert('Add a category and a limit.');
      save(k,{...b(),limits:{...b().limits,[cat.value.trim()]:+amt.value}});redraw()}))})(),
    control(k,['notes','Notes for next month','area'])];
}
const notes=['notes','Notes','area'];
const PAGES={
finances:['Finances & Savings',{
  Savings:()=>records('save:',[['name','Saving for'],['target','Target amount','number'],['date2','Target date (optional)','date'],notes],'savings goal',contributions),
  Received:()=>records('income:',[['name','From (allowance, gift, earnings)'],['amount','Amount','number'],['date','Date','date'],notes],'money received'),
  Spending:()=>[line(()=>'This month: '+money(sum(list('spend:').filter(([,s])=>s.date?.startsWith(iso(new Date()).slice(0,7))),x=>x[1].amount))),
    ...records('spend:',[['name','Item'],['amount','Amount','number'],['date','Date','date'],['cat','Category'],notes],'spending')],
  Budget:budget,
  Wishlist:()=>records('wish:',[['name','Item'],['price','Estimated price','number'],['priority','Priority',['Medium','High','Low']],['link','Source link','url'],['have','Saved so far (optional)','number'],notes],'wish',wish)}],
education:['Education & Learning',{
  NCEA:()=>[line(()=>{const s=list('ncea:').map(x=>x[1]);return 'Credits achieved: '+sum(s,x=>x.got)+' of '+sum(s,x=>x.credits)+' entered'}),
    ...records('ncea:',[['name','Standard or assessment title'],['subject','Subject'],['credits','Credits available','number'],['got','Credits achieved','number'],['status','Status',['Not started','In progress','Submitted','Completed']],['kind','Type',['Internal','External']],['due','Due date','date'],['grade','Result or grade']],'standard')],
  Subjects:()=>records('subject:',[['name','Subject'],['info','Teacher, room and class information','area']],'subject'),
  Assignments:()=>records('task:',[['name','Assignment'],['subject','Subject'],['due','Due date','date'],['status','Status',['Not started','In progress','Completed']],notes],'assignment'),
  Timetable:()=>records('study:',[['name','Subject'],['date','Date','date'],['time','Time','time'],['work','Planned work','area'],['status','Status',['Planned','Completed']],notes],'study session'),
  Revision:()=>records('revise:',[['name','Topic'],['text','Revision notes and resources','area']],'note'),
  Courses:()=>records('course:',[['name','Course, certificate or skill'],['kind','Type',['Course outside school','Certificate or qualification','Self-taught skill']],['status','Status',['Planned','In progress','Completed']],notes],'entry')}]};
function page(id){
  const [title,views]=PAGES[id];calcs=[];
  main.replaceChildren(el('a',{href:'#home',textContent:'Back to home'}),el('h1',{textContent:title}),
    el('nav',{},...Object.keys(views).map(t=>{const b=btn(t,()=>{tabs[id]=t;redraw()});b.ariaPressed=t===tabs[id];return b})),
    ...views[tabs[id]](),
    ...(id==='education'?[el('a',{href:'#goals',textContent:'Study goals live in Goals & Progress'})]:[]),
    field('folder:'+id,'text','Folder notes',true));
}
const savingsSummary=()=>list('save:').map(([,g])=>el('p',{textContent:(g.name||'Savings goal')+': '+money(savedTotal(g))+' of '+money(g.target)}));
const deadlines=()=>[...list('ncea:'),...list('task:')].map(x=>x[1]).filter(x=>x.due&&x.status!=='Completed'&&x.status!=='Submitted'&&x.due<=plus(iso(new Date()),30))
  .sort((a,b)=>a.due.localeCompare(b.due)).map(x=>el('p',{textContent:(x.due<iso(new Date())?'Overdue, ':'')+nice(x.due)+': '+(x.name||'Untitled')}));
