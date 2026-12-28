const CATS=['Personal growth','Education','Career','Finances','Health & wellbeing','Faith','Lifestyle & experiences'];
let gtab='Goals';const opened=new Set();
const progress=g=>g.steps?.length?Math.round(100*g.steps.filter(s=>s.done).length/g.steps.length):+g.progress||0;
const bar=g=>el('progress',{max:100,value:progress(g),ariaLabel:'Progress'});
const goalSummary=()=>list('goal:').filter(([,g])=>g.status!=='Completed').map(([,g])=>el('div',{},el('small',{textContent:(g.title||'Untitled goal')+' ('+progress(g)+'%)'}),bar(g)));
const labelled=(t,n)=>el('label',{},t,n);
const newId=p=>p+crypto.randomUUID();
const removeBtn=k=>btn('Delete',()=>{if(confirm('Delete this?')){save(k,null);goals()}});

function goalCard(k,g){
  const set=(n,v)=>{save(k,{...data[k],[n]:v});goals()};
  const pick=(t,n,o)=>labelled(t,select(o,g[n]||o[0],t,v=>set(n,v)));
  const steps=g.steps||[],step=input('text','','New action step');
  const slider=input('range',String(progress(g)),'Progress',v=>set('progress',+v));
  const d=el('details',{className:'card',open:opened.has(k)},
    el('summary',{textContent:(g.title||'Untitled goal')+' ('+(g.status||'Not started')+')'}),
    field(k,'title','Title'),field(k,'why','Why it matters',true),
    pick('Category','category',CATS),
    pick('Timeline','timeline',['Short-term (this month)','Medium-term (3–6 months)','Long-term (6–12+ months)']),
    pick('Status','status',['Not started','In progress','Completed']),
    labelled('Target date (optional)',input('date',g.date||'','Target date',v=>set('date',v))),
    ...steps.map(s=>{const box=el('input',{type:'checkbox',checked:s.done});
      box.onchange=()=>set('steps',steps.map(x=>x.id===s.id?{...x,done:box.checked}:x));
      return el('div',{},el('label',{},box,' '+s.t),btn('Remove step',()=>set('steps',steps.filter(x=>x.id!==s.id))))}),
    step,btn('Add step',()=>step.value.trim()&&set('steps',[...steps,{id:crypto.randomUUID(),t:step.value.trim(),done:false}])),
    ...(steps.length?[]:[labelled('Progress',slider)]),
    field(k,'notes','Notes',true),field(k,'reflections','Reflections',true),removeBtn(k));
  d.ontoggle=()=>d.open?opened.add(k):opened.delete(k);
  return el('div',{},d,bar(g));
}
async function shrink(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>15e6)throw Error('Choose a JPG, PNG or WebP picture under 15 MB.');
  const img=await createImageBitmap(file),r=Math.min(1,1200/Math.max(img.width,img.height));
  const c=el('canvas',{width:img.width*r,height:img.height*r});c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  return new Promise(ok=>c.toBlob(ok,'image/jpeg',.8));
}
const ordered=()=>list('vision:').sort((a,b)=>a[1].order-b[1].order);
function move(i,n){const a=ordered(),x=a[i],y=a[i+n];if(!y)return;save(x[0],{...x[1],order:y[1].order});save(y[0],{...y[1],order:x[1].order});goals()}
function vision(){
  const cat=select(CATS,CATS[0],'Category'),file=el('input',{type:'file',accept:'image/jpeg,image/png,image/webp',ariaLabel:'Picture'}),msg=el('p',{role:'status'});
  const add=extra=>{save(newId('vision:'),{category:cat.value,caption:'',order:Date.now(),...extra});goals()};
  file.onchange=async()=>{try{
    msg.textContent='Uploading…';
    const blob=await shrink(file.files[0]),path=user.id+'/'+crypto.randomUUID()+'.jpg';
    const {error}=await db.storage.from('uploads').upload(path,blob,{contentType:'image/jpeg'});
    if(error)throw error;add({path});
  }catch(e){msg.textContent='Could not upload: '+e.message}};
  return [cat,file,btn('Add quote or affirmation',()=>add({})),msg,
    el('p',{textContent:'Pictures are not included in backup files, so keep your originals.'}),
    ...ordered().map(([k,v],i)=>{
      const img=v.path&&el('img',{alt:v.caption||'Vision board picture'});
      if(img)db.storage.from('uploads').createSignedUrl(v.path,3600).then(({data:d})=>d&&(img.src=d.signedUrl));
      return el('div',{className:'card'},el('small',{textContent:v.category}),...(img?[img]:[]),
        field(k,'caption',v.path?'Caption':'Quote or affirmation',true),
        btn('Move up',()=>move(i,-1)),btn('Move down',()=>move(i,1)),
        btn('Delete',async()=>{if(!confirm('Delete this?'))return;
          if(v.path){const {error}=await db.storage.from('uploads').remove([v.path]);if(error)return alert('Could not delete the picture.')}
          save(k,null);goals()}))})];
}
const GVIEWS={
  Goals:()=>[btn('New goal',()=>{const k=newId('goal:');opened.add(k);save(k,{title:''});goals()}),
    ...(list('goal:').length?list('goal:').map(([k,g])=>goalCard(k,g)):[el('p',{textContent:'No goals yet.'})])],
  'Vision board':vision,
  Reviews:()=>{const now=iso(new Date()),m=+now.slice(5,7);
    return [['Weekly check-in',monday(now)],['Monthly review',now.slice(0,7)],['Quarterly reflection',now.slice(0,4)+'-Q'+Math.ceil(m/3)],['End-of-year review',now.slice(0,4)]]
      .map(([t,p])=>{const k='greview:'+t+':'+p;const past=list('greview:'+t+':').filter(x=>x[0]!==k).sort().reverse();
        return el('div',{},field(k,'text',t,true),...past.map(([pk])=>field(pk,'text',t+' from '+pk.split(':')[2],true)))})},
  Dreams:()=>{const kind=select(['Achievement','Place','Experience','Own or create','Lifestyle','Dream'],'Dream','Kind');
    return [kind,btn('Add dream',()=>{save(newId('dream:'),{kind:kind.value,text:''});goals()}),
      ...list('dream:').map(([k,d])=>el('div',{},field(k,'text',d.kind,true),removeBtn(k))),
      field('folder:goals','text','Folder notes',true)]}
};
function goals(){
  main.replaceChildren(el('a',{href:'#home',textContent:'Back to home'}),el('h1',{textContent:'Goals & Progress'}),
    el('nav',{},...Object.keys(GVIEWS).map(t=>{const b=btn(t,()=>{gtab=t;goals()});b.ariaPressed=t===gtab;return b})),...GVIEWS[gtab]());
}
