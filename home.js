const PROMPTS=['What made you smile today?','What are you grateful for?','What felt hard, and what helped?','What did you learn?','Where did you show kindness?','What would make tomorrow gentle?','What are you proud of?'];
const ICONS=['✿','📅','🎯','🐷','💼','📚','🕊️','✨'];
const recentKey=()=>'recent:'+user.id;
const getRecent=()=>{try{return JSON.parse(localStorage[recentKey()]||'[]')}catch{return []}};
addEventListener('hashchange',()=>{const id=location.hash.slice(1);if(user&&FOLDERS.some(f=>f[0]===id))try{localStorage[recentKey()]=JSON.stringify([id,...getRecent().filter(x=>x!==id)].slice(0,3))}catch{}});

async function getJSON(u){const r=await fetch(u);if(!r.ok)throw 0;return r.json()}
function weather(){
  const box=el('div',{className:'card'}),out=el('p',{role:'status'}),q=input('text','','City or town'),found=el('div'),w=data.weather;
  const change=el('details',{open:!w},el('summary',{textContent:w?'Change location':'Set your weather location'}),q,
    btn('Search',async()=>{try{
      const r=await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=5&name='+encodeURIComponent(q.value.trim()));
      found.replaceChildren(...(r.results||[]).map(p=>{const name=[p.name,p.admin1,p.country].filter(Boolean).join(', ');return btn(name,()=>{save('weather',{name,lat:p.latitude,lon:p.longitude});home()})}));
      if(!r.results)found.textContent='No places found. Try another spelling.';
    }catch{found.textContent='Could not search. Check your connection.'}}),found);
  if(w){out.textContent=w.name+': loading…';
    getJSON('https://api.open-meteo.com/v1/forecast?latitude='+w.lat+'&longitude='+w.lon+'&current=temperature_2m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=1')
      .then(r=>out.textContent=w.name+': '+Math.round(r.current.temperature_2m)+'°C now, '+Math.round(r.daily.temperature_2m_min[0])+' to '+Math.round(r.daily.temperature_2m_max[0])+'°C, '+r.daily.precipitation_probability_max[0]+'% chance of rain')
      .catch(()=>out.textContent=w.name+': weather is unavailable right now.')}
  box.append(out,change,el('a',{href:'https://open-meteo.com/',textContent:'Weather data by Open-Meteo',target:'_blank',rel:'noopener'}));
  return box;
}
const back=()=>el('a',{href:'#home',textContent:'Back to home'});
const card=(title,items,empty,href)=>el('section',{className:'card'},el('h3',{},href?el('a',{href,textContent:title+' ›'}):title),...(items.length?items:[el('small',{textContent:empty})]));
const fold=(title,...x)=>el('details',{className:'card'},el('summary',{textContent:title}),...x);
function home(){
  const now=iso(new Date()),name=data.profile?.name;
  if(location.hash==='#today'){main.replaceChildren(back(),el('h1',{textContent:'Today'}),...dayFields(today()));return scrollTo(0,0)}
  if(location.hash==='#settings'){main.replaceChildren(back(),el('h1',{textContent:'Settings'}),field('profile','name','Name for your welcome'),
    el('button',{textContent:'Export backup',onclick:exportData}),restoreControl(),
    el('button',{textContent:'Sign out',onclick:signOut}),el('button',{textContent:'Delete my account',onclick:deleteAccount}));return scrollTo(0,0)}
  const habits=(data.habits?.list||[]).map(h=>{const box=el('input',{type:'checkbox',checked:!!data['habit:'+now]?.[h.id]});
    box.onchange=()=>save('habit:'+now,{...data['habit:'+now],[h.id]:box.checked});return el('label',{},box,' '+h.name)});
  const k='journal:prompt-'+now,q=PROMPTS[new Date().getDay()],note=el('textarea',{value:data[k]?.text||''});
  note.oninput=()=>save(k,{name:q,date:now,tags:'daily prompt',text:note.value});
  const recent=getRecent().map(id=>el('p',{},el('a',{href:'#'+id,textContent:FOLDERS.find(f=>f[0]===id)[1]})));
  main.replaceChildren(
    el('h1',{textContent:name?'Welcome, '+name:'Welcome'}),
    el('p',{textContent:new Date().toLocaleDateString('en-NZ',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}),
    weather(),
    el('a',{href:'#today',className:'today',textContent:'Today: intention and priorities ›'}),
    el('nav',{className:'tiles'},...FOLDERS.map(([id,t],i)=>el('a',{href:'#'+id},el('span',{textContent:ICONS[i],ariaHidden:'true'}),el('b',{textContent:t})))),
    el('div',{className:'dash'},
      card('Habits',habits,'No habits yet','#calendar'),card('Next 7 days',upcoming(7),'Nothing coming up','#calendar'),
      card('Goals',goalSummary(),'No current goals','#goals'),card('Savings',savingsSummary(),'No savings goals','#finances'),
      card('Deadlines',deadlines(),'Nothing due soon','#education'),card('Recent',recent,'No folders opened yet')),
    fold('Journal prompt',el('label',{},q,note)),fold('Brain dump',field('notes','text','Quick notes',true)),
    el('p',{},el('a',{href:'#settings',textContent:'⚙ Settings and backup'})));
}
let shownDate=new Date().toDateString();
async function newDay(){
  if(!user||new Date().toDateString()===shownDate)return;
  shownDate=new Date().toDateString();day=iso(new Date());await flush();render();
}
setInterval(newDay,30000);document.addEventListener('visibilitychange',()=>document.hidden||newDay());
addEventListener('offline',()=>status('Offline. Changes are kept on this device until you reconnect.'));
