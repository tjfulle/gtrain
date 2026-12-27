import{CARDS,STACK,db,describe,exercises,fmtDay,goal,listKind,log,metrics,movements,onSync,put,read,runSync,saveExercise,setsText,slug,sync,title,week,weekStart,write}from'./db.js'
import{$,chart,closeDialog,dialog,esc,exerciseDialog,field,metricPanel,settingsPanel,sharedActions,toast}from'./ui.js'

let metric=read('gt-metric',''),filter='',shown=40,card='strength.A'
const DAY=864e5
const charted=()=>metrics().filter(m=>m.pts.length)
const sum=a=>a.reduce((x,y)=>x+y,0)

const VIEWS={
athlete(){
  const L=log(),last=L.at(-1),recent=L.filter(s=>s.ts>Date.now()-30*DAY)
  if(!L.length)return`<h1>Athlete</h1><section class="panel"><h2>No sessions yet</h2><p class="soft">${sync.token?'They show up here after he finishes a card and his phone syncs.':'Connect the database in <a href="#settings">Settings</a> to see his log.'}</p></section>`
  const done=sum(STACK.map(c=>Math.min(week(c).length,goal(c)))),due=sum(STACK.map(goal))
  const weeks=Array.from({length:12},(_,i)=>11-i).map(b=>({from:weekStart(b),n:L.filter(s=>STACK.includes(s.c)&&s.ts>=weekStart(b)&&(!b||s.ts<weekStart(b-1))).length}))
  const top=Math.max(...weeks.map(w=>w.n),1),list=charted(),lifts=metrics().filter(m=>m.all).sort((a,b)=>b.all.at(-1).ts-a.all.at(-1).ts)
  return`<h1>Athlete</h1>
  <section class="panel stats"><div><b>${done} of ${due}</b>cards toward this week’s goals</div><div><b>${recent.length}</b>sessions in 30 days</div><div><b>${new Set(recent.map(s=>new Date(s.ts).toDateString())).size}</b>days trained in 30</div><div><b>${fmtDay(last.ts)}</b>last session, ${esc(title(last.c,last.s))}</div></section>
  <div class="cols"><section class="panel"><h2>This week by card</h2><ul class="wk">${STACK.map(c=>{const n=week(c).length;return`<li><span>${CARDS[c].name.split(' ')[0]}</span><span class="pips">${Array.from({length:Math.max(goal(c),n)},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span><span>${n} of ${goal(c)}</span></li>`}).join('')}</ul></section>
  <section class="panel"><h2>Cards per week</h2><div class="weeks">${weeks.map((w,i)=>`<div>${w.n||''}<i style="height:${110*w.n/top}px"></i><span>${i%3===2?new Date(w.from).toLocaleDateString(undefined,{month:'numeric',day:'numeric'}):'&nbsp;'}</span></div>`).join('')}</div></section></div>
  <section class="panel"><h2>Trend</h2>${list.length?metricPanel(list,metric):'<p class="soft">Nothing measured yet.</p>'}</section>
  <section class="panel"><h2>Lifts</h2>${lifts.length?`<div class="scroll"><table><thead><tr><th>Exercise</th><th>Last session</th><th class="n">Best, lb</th><th class="n">Times</th><th>Last done</th></tr></thead><tbody>${lifts.map(m=>`<tr><td>${esc(m.name)}<br><span class="soft">${esc(m.movement)}</span></td><td>${setsText(m.all.at(-1).sets,m.lift)}</td><td class="n">${m.pts.length?Math.max(...m.pts.map(p=>p.v)):'BW'}</td><td class="n">${m.all.length}</td><td>${fmtDay(m.all.at(-1).ts)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="soft">No lifts logged yet.</p>'}</section>`
},
log(){
  const L=log().reverse().filter(s=>!filter||s.c===filter)
  return`<h1>Log</h1><section class="panel"><label class="cue" for="filter">Card<select id="filter"><option value="">All cards</option>${Object.entries(CARDS).map(([c,o])=>`<option value="${c}" ${c===filter?'selected':''}>${o.name}</option>`).join('')}</select></label>
  ${L.slice(0,shown).map(s=>`<details><summary>${esc(title(s.c,s.s))}<small>${fmtDay(s.ts)}${s.min?` · ${+s.min} min`:''}</small></summary><dl>${s.cue?`<dt>Cue</dt><dd>${esc(s.cue)}</dd>`:''}${describe(s).map(([n,t])=>`<dt>${esc(n)}</dt><dd>${esc(t)}</dd>`).join('')||'<dt>Marked done</dt><dd>No details logged</dd>'}</dl><button class="alt" data-act="del" data-k="${s.k}" style="margin-bottom:12px">Delete session</button></details>`).join('')||'<p class="soft" style="margin-top:16px">No sessions.</p>'}
  ${L.length>shown?'<button class="alt" data-act="more" style="margin-top:14px">Show more</button>':''}</section>`
},
exercises(){
  const[c,s='']=card.split('.'),used={}
  for(const q of log())for(const[id,d]of Object.entries(q.data||{}))for(const e of[d.v,...(d.pick||[]),...Object.keys(d.items||{})])if(e)used[id+'|'+e]=(used[id+'|'+e]||0)+1
  return`<h1>Exercises</h1><label class="cue" for="card">Card<select id="card">${Object.entries(CARDS).flatMap(([k,o])=>Object.keys(o.sides).map(q=>{const v=q?k+'.'+q:k;return`<option value="${v}" ${v===card?'selected':''}>${title(k,q)}</option>`})).join('')}</select></label>
  ${movements(c,s,true).map(x=>`<section class="panel"><div class="mhead"><h2>${esc(x.n)}${x.hidden?' <span class="soft">(hidden)</span>':''}</h2><span class="soft">${esc(x.d||'')}</span><button data-act="hidemove" data-id="${x.id}">${x.hidden?'Show':'Hide'}</button></div>
    ${exercises(x,true).map(e=>`<div class="exrow ${e.hidden?'off':''}"><span>${esc(e.n)}${used[x.id+'|'+e.id]?`<small>Done ${used[x.id+'|'+e.id]} time${used[x.id+'|'+e.id]>1?'s':''}</small>`:''}</span>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener">Video</a>`:''}<button data-act="edit" data-m="${x.id}" data-id="${e.id}">Edit</button><button data-act="hide" data-m="${x.id}" data-id="${e.id}">${e.hidden?'Show':'Hide'}</button></div>`).join('')}
    ${listKind(x)?`<button class="alt" data-act="add" data-m="${x.id}" style="margin-top:12px">Add exercise</button>`:''}</section>`).join('')}
  <button class="go" data-act="newmove">Add a movement to ${title(c,s)}</button><p class="soft">Hiding takes something off the card and keeps its history.</p>`
},
settings:()=>`<h1>Settings</h1><section class="panel"><div class="stk" style="display:grid;gap:12px;max-width:560px">${settingsPanel()}<a class="alt" href="../">Open the athlete app</a></div></section>`
}
const viewName=()=>VIEWS[location.hash.slice(1)]?location.hash.slice(1):'athlete'
function render(){
  $('#view').innerHTML=VIEWS[viewName()]()
  document.querySelectorAll('header nav a').forEach(a=>a.hash==='#'+viewName()?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))
  showStatus()
  drawChart()
}
function showStatus(){
  $('#status').textContent=!sync.token?'Not connected':sync.error?'Sync problem, see Settings':Object.keys(sync.dirty).length?'Saving…':'Synced'
}
function drawChart(){const list=charted();if($('#chart'))chart($('#chart'),list.find(m=>m.id===metric)||list[0])}

const here=()=>{const[c,s='']=card.split('.');return{c,s}}
const move=id=>{const{c,s}=here();return movements(c,s,true).find(x=>x.id===id)}

function newMovement(){
  const{c,s}=here()
  dialog(`<h2>Add a movement</h2><p class="soft">${title(c,s)}</p><div class="stk">${field('mname','Name','','maxlength="60" autocomplete="off"')}
  <label class="cue" for="mtype">What gets logged<select id="mtype"><option value="lift">Weight and reps, with an exercise dropdown</option><option value="timed">A timer</option><option value="sets">Sets to tap off</option><option value="check">Nothing, just do it</option></select></label>
  <div class="pair" data-for="lift sets">${field('msets','Sets',3,'inputmode="numeric"')}<div data-for="lift">${field('mlo','Reps from',6,'inputmode="numeric"')}</div><div data-for="lift">${field('mhi','Reps to',8,'inputmode="numeric"')}</div></div>
  <div data-for="timed" hidden>${field('mt','Seconds',30,'inputmode="numeric"')}</div>
  ${field('mdose','Dose as printed, optional','','maxlength="40" placeholder="3 × 6–8 / side"')}
  <button class="go" data-act="savemove">Save</button><button class="alt" data-act="close">Cancel</button></div>`)
}
function saveMovement(){
  const{c,s}=here(),n=$('#mname').value.trim(),id=slug(n),type=$('#mtype').value,num=q=>Math.round(+$(q).value)
  const m={c,s,id,n,type},between=(v,lo,hi)=>v>=lo&&v<=hi
  if(!id)return toast('Give it a name.')
  if(move(id))return toast('That movement is already on this card. Show it if it’s hidden.')
  if(type==='lift'||type==='sets'){m.sets=num('#msets');if(!between(m.sets,1,10))return toast('Sets should be 1 to 10.')}
  if(type==='lift'){m.lo=num('#mlo');m.hi=num('#mhi');if(!between(m.lo,1,50)||!between(m.hi,m.lo,m.lo+15))return toast('Check the rep range.')}
  if(type==='timed'){m.t=num('#mt');if(!between(m.t,5,3600))return toast('Seconds should be 5 to 3600.')}
  const d=$('#mdose').value.trim();if(d)m.d=d
  put(['m-'+c,s,id].join('.'),m)
  closeDialog();render();toast(n+' added.')
}

const ACT={
  ...sharedActions(render),
  more:()=>{shown+=60;render()},
  del:b=>{const v=db[b.k];put(b.k,null);render();toast('Deleted.',()=>{put(b.k,v);render()})},
  add:b=>exerciseDialog(move(b.m),null,render),
  edit:b=>{const x=move(b.m);exerciseDialog(x,exercises(x,true).find(e=>e.id===b.id),render)},
  hide:b=>{const x=move(b.m),e=exercises(x,true).find(q=>q.id===b.id);saveExercise(x,{...e,hidden:!e.hidden});render()},
  hidemove:b=>{
    const{c,s}=here(),x=move(b.id),k=['m-'+c,s,b.id].join('.')
    if(!x.hidden&&movements(c,s).length===1)return toast('A card needs at least one movement.')
    put(k,{...(db[k]||{c,s,id:b.id}),hidden:!x.hidden});render()
  },
  newmove:newMovement,savemove:saveMovement
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(b)ACT[b.dataset.act](b.dataset)})
document.addEventListener('change',e=>{
  const v=e.target.value
  if(e.target.id==='metric'){metric=v;write('gt-metric',v);render()}
  if(e.target.id==='filter'){filter=v;render()}
  if(e.target.id==='card'){card=v;render()}
  if(e.target.id==='mtype')document.querySelectorAll('[data-for]').forEach(q=>q.hidden=!q.dataset.for.split(' ').includes(v))
})
// Hold the redraw while a session is open for reading or a field is in use.
onSync(()=>{
  const busy=$('#dlg').open||$('details[open]')||document.activeElement?.matches('input,textarea,select')
  busy?showStatus():render()
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)runSync()})
addEventListener('hashchange',()=>{render();scrollTo(0,0)})
addEventListener('online',runSync)
addEventListener('resize',drawChart)
render();runSync()
