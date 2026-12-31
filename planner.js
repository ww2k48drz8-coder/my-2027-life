const iso=d=>[d.getFullYear(),d.getMonth()+1,d.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
const at=s=>new Date(s+'T12:00'), plus=(s,n)=>{const d=at(s);d.setDate(d.getDate()+n);return iso(d)};
const monday=s=>plus(s,-((at(s).getDay()+6)%7));
const nice=s=>at(s).toLocaleDateString('en-NZ',{weekday:'short',day:'numeric',month:'short'});
const list=p=>Object.entries(data).filter(([k,v])=>k.startsWith(p)&&v);
const btn=(t,fn)=>el('button',{type:'button',textContent:t,onclick:fn});
const TYPES=['Personal','Appointment','Birthday','Important date','School event','Deadline','Reminder'];
let tab='Day',day=iso(new Date());
const eventsOn=s=>list('event:').filter(([,e])=>e.type==='Birthday'?e.date.slice(5)===s.slice(5):e.date===s);
const upcoming=n=>Array.from({length:n},(_,i)=>plus(iso(new Date()),i)).flatMap(s=>eventsOn(s).map(([,e])=>el('p',{textContent:nice(s)+': '+e.title+' ('+e.type+')'})));

function dayFields(k){return [
    ...['Today’s energy','Intention','Joy','Affirmation','Verse of the day'].map((l,i)=>field(k,['energy','intention','joy','affirmation','verse'][i],l,i===4)),
  el('h2',{textContent:'Priorities'}),
  ...['Responsibility','Body','Mind','Enjoyable','Soul','Environment'].map(c=>{
    const box=el('input',{type:'checkbox',checked:!!data[k]?.['done'+c],ariaLabel:c+' done'});
    const row=el('div',{className:box.checked?'prio done':'prio'},field(k,c,c),el('label',{className:'tick'},box));
    box.onchange=()=>{row.classList.toggle('done',box.checked);save(k,{...data[k],['done'+c]:box.checked})};
    return row}),
  el('h2',{textContent:'Journal'}),field(k,'journal','Write about your day',true)]}

function input(type,value,label,onchange){const i=el('input',{type,value,ariaLabel:label,placeholder:label});if(onchange)i.onchange=()=>onchange(i.value);return i}
function select(options,value,label,onchange){const s=el('select',{ariaLabel:label},...options.map(o=>el('option',{textContent:o})));s.value=value;if(onchange)s.onchange=()=>onchange(s.value);return s}
function editor(key,item,extra){
  const set=(n,v)=>{if(v){save(key,{...data[key],[n]:v})}calendar()};
  return el('div',{className:'row'},input('text',item.title,'Title',v=>set('title',v)),input('date',item.date,'Date',v=>set('date',v)),...(extra?[extra(set)]:[]),
    btn('Delete',()=>{if(confirm('Delete “'+item.title+'”?')){save(key,null);calendar()}}));
}
function adder(prefix,date,types){
  const t=input('text','','Title'),d=input('date',date,'Date'),s=types&&select(types,types[0],'Type');
  return el('div',{className:'row'},t,d,...(s?[s]:[]),btn('Add',()=>{
    if(!t.value.trim()||!d.value)return alert('Add a title and a date.');
    save(prefix+crypto.randomUUID(),{title:t.value.trim(),date:d.value,...(s&&{type:s.value})});calendar()}));
}
const open=s=>{day=s;tab='Day';calendar()};
const dayButton=s=>btn(nice(s)+(eventsOn(s).length?': '+eventsOn(s).map(([,e])=>e.title).join(', '):''),()=>open(s));

function habits(){
  const h=data.habits||{list:[]},now=iso(new Date()),done=(id,s)=>!!data['habit:'+s]?.[id];
  const put=x=>{save('habits',{...data.habits,...x});calendar()};
  const streak=id=>{let s=done(id,now)?now:plus(now,-1),n=0;while(done(id,s)){n++;s=plus(s,-1)}return n};
  const month=id=>{const d=+now.slice(8);let n=0;for(let i=0;i<d;i++)n+=done(id,plus(now,-i));return n+' of '+d+' days this month'};
  const name=input('text','','New habit'),group=select(['Daily','Morning','Evening'],'Daily','Routine');
  const show=el('input',{type:'checkbox',checked:!!h.streaks});show.onchange=()=>put({streaks:show.checked});
  return [...['Daily','Morning','Evening'].flatMap(g=>{
    const items=h.list.filter(x=>x.group===g);if(!items.length)return [];
    return [el('h2',{textContent:g}),...items.map(x=>el('div',{className:'card'},
      input('text',x.name,'Habit name',v=>v&&put({list:h.list.map(y=>y.id===x.id?{...y,name:v}:y)})),
      el('div',{className:'week'},...Array.from({length:7},(_,i)=>{const s=plus(monday(now),i),b=btn('MTWTFSS'[i],()=>{save('habit:'+s,{...data['habit:'+s],[x.id]:!done(x.id,s)});calendar()});
        b.ariaPressed=done(x.id,s);b.ariaLabel=x.name+' '+nice(s);b.disabled=s>now;return b})),
      el('small',{textContent:month(x.id)+(h.streaks?'. Streak: '+streak(x.id):'')}),
      btn('Remove',()=>confirm('Remove this habit?')&&put({list:h.list.filter(y=>y.id!==x.id)}))))]}),
    ...(h.list.length?[el('label',{},show,' Show streaks')]:[el('p',{textContent:'No habits yet. Add one below.'})]),
    el('div',{className:'row'},name,group,btn('Add habit',()=>name.value.trim()&&put({list:[...h.list,{id:crypto.randomUUID(),name:name.value.trim(),group:group.value}]})))];
}
const VIEWS={
  Day:()=>[input('date',day,'Choose a day',v=>v&&open(v)),el('h2',{textContent:nice(day)}),
    ...eventsOn(day).map(([k,e])=>editor(k,e,set=>select(TYPES,e.type,'Type',v=>set('type',v)))),
    adder('event:',day,TYPES),...dayFields('day:'+day)],
  Week:()=>[btn('Previous week',()=>{day=plus(day,-7);calendar()}),btn('Next week',()=>{day=plus(day,7);calendar()}),
    el('div',{className:'row'},...Array.from({length:7},(_,i)=>dayButton(plus(monday(day),i))))],
  Month:()=>{const first=day.slice(0,8)+'01',start=monday(first),move=n=>{const d=at(first);d.setMonth(d.getMonth()+n);day=iso(d);calendar()};
    return [btn('Previous',()=>move(-1)),btn('Next',()=>move(1)),el('h2',{textContent:at(first).toLocaleDateString('en-NZ',{month:'long',year:'numeric'})}),
      el('div',{className:'month'},...Array.from({length:42},(_,i)=>{const s=plus(start,i),b=btn(+s.slice(8)+(eventsOn(s).length?' •':''),()=>open(s));
        b.ariaLabel=nice(s);if(s.slice(0,7)!==first.slice(0,7))b.className='faded';return b}))]},
  Habits:habits,
  Review:()=>{const k='review:'+monday(day);return [el('h2',{textContent:'Week of '+nice(monday(day))}),
    ...['What went well','What did not go to plan','What I’m proud of','What needs attention','Next week’s priorities','Upcoming events and deadlines','New weekly intention'].map(q=>field(k,q,q,true))]},
  Countdowns:()=>[...list('count:').sort((a,b)=>a[1].date.localeCompare(b[1].date)).map(([k,c])=>{
      const n=Math.round((at(c.date)-at(iso(new Date())))/864e5);
      return el('div',{className:'card'},el('b',{textContent:n>0?n+' days to go':n?'Passed':'Today'}),editor(k,c))}),adder('count:','')],
  Notes:()=>{const cat=input('text','','Category (your own)');
    const groups=[...new Set(list('qnote:').map(([,n])=>n.cat))].sort();
    return [el('div',{className:'row'},cat,btn('New note',()=>{save('qnote:'+crypto.randomUUID(),{cat:cat.value.trim()||'Uncategorised',text:''});calendar()})),
      ...groups.flatMap(g=>[el('h2',{textContent:g}),...list('qnote:').filter(([,n])=>n.cat===g).map(([k])=>el('div',{},field(k,'text','Note',true),btn('Delete note',()=>{if(confirm('Delete this note?')){save(k,null);calendar()}})))]),
      el('h2',{textContent:'Folder notes'}),field('folder:calendar','text','Folder notes',true)]}
};
function calendar(){
  main.replaceChildren(el('a',{href:'#home',textContent:'Back to home'}),el('h1',{textContent:'Calendar & Daily Planning'}),
    el('nav',{},...Object.keys(VIEWS).map(t=>{const b=btn(t,()=>{tab=t;calendar()});b.ariaPressed=t===tab;return b})),...VIEWS[tab]());
}
