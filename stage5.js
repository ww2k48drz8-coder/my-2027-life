const T=s=>s.split('|'), area=(n,l=n)=>[n,l,'area'], title=(l='Title')=>['name',l], when=['date','Date','date'];
const boxes=(key,labels)=>T(labels).map(l=>field(key,l,l,true));
const section=(h,...x)=>[el('h2',{textContent:h}),...x.flat()];
const journal=(prefix,noun,extra=[])=>records(prefix,[title(),when,...extra,area('text','Write here')],noun);
const picture=k=>wish(k).slice(0,3);
const board=()=>records('fboard:',[title('Caption, quote or idea')],'board item',picture);
function searchBox(){const s=input('search','','Search entries');s.oninput=()=>main.querySelectorAll('details').forEach(d=>{
  const text=[...d.querySelectorAll('input,textarea')].map(i=>i.value).join(' ').toLowerCase();d.hidden=!text.includes(s.value.toLowerCase())});return s}
function identity(){
  data.identity||={qualities:'Disciplined, hardworking, kind, loving, humble, resilient, independent, positive, self-respecting, intentional',
    values:'Faith, kindness, patience, gratitude, growth, happiness, discipline, hard work',
    code:'I use my voice for kindness\nI say no when it’s a no\nI make room for my Lord\nI am kind to everything and everyone\nI don’t take disrespect lightly, but I respond kindly\nI make time for myself'};
  return [field('identity','profile','Who I am',true),field('identity','qualities','Future-self qualities',true),field('identity','values','My values',true),field('identity','code','My personal code',true),
    ...section('Self-concept journal',journal('self:','entry'))];
}
function routines(){
  const base={morning:'Morning',evening:'Evening',preshower:'Pre-shower',postshower:'Post-shower',selfcare:'Self-care day'};
  const keys=[...new Set([...Object.keys(base).map(k=>'routine:'+k),...list('routine:').map(x=>x[0])])].filter(k=>data[k]!==null);
  const now=iso(new Date());
  return [...keys.map(k=>{
    const r=data[k]||{name:base[k.slice(8)],steps:[]},put=x=>{save(k,{...r,...x});redraw()},step=input('text','','New step');
    const d=el('details',{className:'card',open:opened.has(k)},el('summary',{textContent:r.name}),
      input('text',r.name,'Routine name',v=>v&&put({name:v})),
      ...r.steps.map(s=>{const box=el('input',{type:'checkbox',checked:s.done===now,ariaLabel:'Done today'});
        box.onchange=()=>put({steps:r.steps.map(x=>x.id===s.id?{...x,done:box.checked?now:''}:x)});
                return el('div',{},
          el('div',{className:'prio'+(box.checked?' done':'')},
            el('label',{},input('text',s.t,'Step',v=>v&&put({steps:r.steps.map(x=>x.id===s.id?{...x,t:v}:x)}))),
            el('label',{className:'tick'},box)),
          btn('Remove step',()=>put({steps:r.steps.filter(x=>x.id!==s.id)})))}),
      step,btn('Add step',()=>step.value.trim()&&put({steps:[...r.steps,{id:crypto.randomUUID(),t:step.value.trim()}]})),
      btn('Delete routine',()=>{if(confirm('Delete this routine?')){save(k,null);redraw()}}));
    d.ontoggle=()=>d.open?opened.add(k):opened.delete(k);return d}),
    btn('New routine',()=>{const k=newId('routine:');opened.add(k);save(k,{name:'My routine',steps:[]});redraw()})];
}
const thisMonth=()=>iso(new Date()).slice(0,7);
Object.assign(PAGES,{
myself:['Myself',{
  'Self-concept':identity,
  Growth:()=>[...section('Weekly reflection',boxes('reflect:'+monday(iso(new Date())),'What did I learn about myself?|Where did I show the qualities I value?|What do I want to try next week?')),
    ...section('Growth notes',boxes('growth','Lessons learned|Working on now|Confidence and self-discovery|Boundaries and reminders|Favourite affirmations')),
    ...section('Check-ins, milestones, letters and memories',records('growth:',[title(),when,['kind','Type',T('Monthly check-in|Milestone|Letter to future self|2027 memory')],area('text','Write here')],'entry'))],
  Interests:()=>boxes('interests','Beauty, hair and fashion|Language and culture|New skills|Cuteifying life'),
  Biography:()=>records('bio:',[title('Month'),when,...T('Age|Current interests|Favourite colour|Favourite YouTubers and creators|Favourite foods|Songs and artists|Hobbies|Learning|Current goals|Favourite activities|Current obsessions|Highlights|Note to future self|Height (optional)').map(l=>area(l))],'month'),
  Achievements:()=>records('win:',[title(),when,['kind','Type',['Achievement','Small win']],['cat','Category'],area('text','Description or memory'),area('why','Why it mattered')],'achievement'),
  Reflections:()=>[el('p',{textContent:'Prompts, if you want one: What is on my mind? What felt good today? What do I need?'}),searchBox(),...journal('journal:','reflection',[['tags','Tags']])]}],
career:['Career & Opportunities',{
  Explore:()=>records('career:',[title('Career or job'),['status','Status',T('Curious|Researching|Interested|Not for me')],area('Job description'),area('Qualifications and training'),area('Skills needed'),area('Study pathways'),area('Pros and cons'),area('My thoughts')],'career'),
  Skills:()=>records('skill:',[title('Skill, course or project'),['kind','Type',T('Current skill|To develop|Practising|Course or certificate|Project')],area('Evidence, achievements and feedback')],'skill'),
  Roadmap:()=>boxes('roadmap','Careers to explore|Possible qualifications|Skills to develop|Short-term aspirations|Long-term aspirations|Steps towards a first job|Progress and reflections'),
  Documents:()=>[...boxes('career:notes','Career interests and pathways|Jobs I’m interested in|Work experience and volunteering|Career goals'),
    ...section('CVs, cover letters and certificates',records('cv:',[title(),['kind','Type',T('CV|Cover letter|Certificate or qualification')],area('text','Paste the text or note where it’s kept')],'document'))]}],
wellness:['Wellness & Faith',{
  Routines:routines,
  Wellbeing:()=>[...records('well:',[title('Day or note'),when,['Sleep or rest'],['Energy and mood'],['Water'],['Movement'],area('Self-care')],'check-in'),
    ...section('Plans and notes',boxes('wellnotes','Skincare routine notes|Haircare routine notes|Sleep and rest habits|Exercise and movement plan')),field('wellmonth:'+thisMonth(),'text','This month’s reflection',true)],
  Faith:()=>[...records('faith:',[title(),when,['kind','Type',T('Prayer journal|Prayer intention|Bible reading|Scripture|Bible study|Gratitude|Spiritual reflection')],area('text','Write here')],'faith entry'),
    field('faithmonth:'+thisMonth(),'text','Monthly faith check-in',true)]}],
future:['My Future',{
  Board:board,
  Journal:()=>journal('flog:','entry'),
  'Dream life':()=>boxes('dreamlife','A day in my future life|Dream home and lifestyle|Places and experiences'),
  Milestones:()=>records('mile:',[title('Milestone'),['stage','Life stage'],['when','Roughly when'],area('Notes')],'milestone'),
  Letters:()=>journal('letter:','letter')}]});
Object.assign(tabs,{myself:'Self-concept',career:'Explore',wellness:'Routines',future:'Board'});
