import{CARDS,STACK,armChecks,armFeel,db,dayKey,describe,exercises,fmtDay,fmtMin,goal,inWeek,listKind,log,metrics,minutes,movements,onSync,put,read,runSync,saveExercise,setsText,slug,sync,tally,title,weekStart,write}from'./db.js'
import{$,chart,closeDialog,dialog,esc,exerciseDialog,field,keepUpdated,metricPanel,noteDialog,settingsPanel,sharedActions,toast}from'./ui.js'

let metric=read('gt-metric',''),filter='',shown=40,card='strength.A',back=0
const WEEKS=12
const charted=()=>metrics().filter(m=>m.pts.length)
const sum=a=>a.reduce((x,y)=>x+y,0)

const VIEWS={
athlete(){
  const L=log()
  if(!L.length)return`<h1>Athlete</h1><section class="panel"><h2>No sessions yet</h2><p class="soft">${sync.token?'They show up here after he finishes a card and his phone syncs.':'Connect the database in <a href="#settings">Settings</a> to see his log.'}</p></section>`
  const list=charted(),lifts=metrics().filter(m=>m.all).sort((a,b)=>b.all.at(-1).ts-a.all.at(-1).ts)
  return`${armFeel()?`<section class="alert"><h2>Arm: ${armFeel()}</h2><p>That’s his latest answer.</p></section>`:''}${weekView(L)}
  <section class="panel"><h2>Last ${WEEKS} weeks</h2>${weekTable(L)}</section>
  <section class="panel"><h2>Trend</h2>${list.length?metricPanel(list,metric):'<p class="soft">Nothing measured yet.</p>'}</section>
  <section class="panel"><h2>Lifts</h2>${lifts.length?`<div class="scroll"><table><thead><tr><th>Exercise</th><th>Last session</th><th class="n">Best, lb</th><th class="n">Times</th><th>Last done</th></tr></thead><tbody>${lifts.map(m=>`<tr><td>${esc(m.name)}<br><span class="soft">${esc(m.movement)}</span></td><td>${setsText(m.all.at(-1).sets,m.lift)}</td><td class="n">${m.pts.length?Math.max(...m.pts.map(p=>p.v)):'BW'}</td><td class="n">${m.all.length}</td><td>${fmtDay(m.all.at(-1).ts)}</td></tr>`).join('')}</tbody></table></div>`:'<p class="soft">No lifts logged yet.</p>'}</section>`
},
log(){
  const L=log().reverse().filter(s=>!filter||s.c===filter)
  return`<h1>Log</h1><section class="panel"><label class="cue" for="filter">Card<select id="filter"><option value="">All cards</option>${Object.entries(CARDS).map(([c,o])=>`<option value="${c}" ${c===filter?'selected':''}>${o.name}</option>`).join('')}</select></label><button class="alt" data-act="newsession" style="margin-top:12px">Add a workout</button>
  ${L.slice(0,shown).map(s=>`<details><summary>${esc(title(s.c,s.s))}<small>${fmtDay(s.ts)}${s.min?` · ${+s.min} min`:''}</small></summary><label class="mins">Minutes<input data-min="${s.k}" id="min-${s.k}" class="field" inputmode="numeric" value="${+s.min||''}"></label><label class="mins">Date<input type="date" data-date="${s.k}" id="date-${s.k}" class="field" value="${dayKey(new Date(s.ts))}" max="${dayKey()}"></label><dl>${s.arm?`<dt>Arm after</dt><dd>${esc(s.arm)}</dd>`:''}${s.cue?`<dt>Cue</dt><dd>${esc(s.cue)}</dd>`:''}${describe(s).map(([n,t])=>`<dt>${esc(n)}</dt><dd>${esc(t)}</dd>`).join('')||'<dt>Marked done</dt><dd>No details logged</dd>'}</dl><button class="alt" data-act="del" data-k="${s.k}" style="margin-bottom:12px">Delete session</button></details>`).join('')||'<p class="soft" style="margin-top:16px">No sessions.</p>'}
  ${L.length>shown?'<button class="alt" data-act="more" style="margin-top:14px">Show more</button>':''}</section>`
},
exercises(){
  const[c,s='']=card.split('.'),used={}
  for(const q of log())for(const[id,d]of Object.entries(q.data||{}))for(const e of[d.v,...(d.pick||[]),...Object.keys(d.items||{})])if(e)used[id+'|'+e]=(used[id+'|'+e]||0)+1
  return`<h1>Exercises</h1><label class="cue" for="card">Card<select id="card">${Object.entries(CARDS).flatMap(([k,o])=>Object.keys(o.sides).map(q=>{const v=q?k+'.'+q:k;return`<option value="${v}" ${v===card?'selected':''}>${title(k,q)}</option>`})).join('')}</select></label>
  ${movements(c,s,true).map(x=>`<section class="panel"><div class="mhead"><h2>${esc(x.n)}${x.hidden?' <span class="soft">(hidden)</span>':''}</h2><span class="soft">${esc(x.d||'')}</span><button data-act="note" data-id="${x.id}">${db['n-'+x.id]?'Edit note':'Add note'}</button><button data-act="hidemove" data-id="${x.id}">${x.hidden?'Show':'Hide'}</button></div>
    ${exercises(x,true).map(e=>`<div class="exrow ${e.hidden?'off':''}"><span>${esc(e.n)}${used[x.id+'|'+e.id]?`<small>Done ${used[x.id+'|'+e.id]} time${used[x.id+'|'+e.id]>1?'s':''}</small>`:''}</span>${e.url?`<a href="${esc(e.url)}" target="_blank" rel="noopener">Video</a>`:''}<button data-act="edit" data-m="${x.id}" data-id="${e.id}">Edit</button><button data-act="hide" data-m="${x.id}" data-id="${e.id}">${e.hidden?'Show':'Hide'}</button></div>`).join('')}
    ${listKind(x)?`<button class="alt" data-act="add" data-m="${x.id}" style="margin-top:12px">Add exercise</button>`:''}</section>`).join('')}
  <button class="go" data-act="newmove">Add a movement to ${title(c,s)}</button><p class="soft">Hiding takes something off the card and keeps its history.</p>`
},
settings:()=>`<h1>Settings</h1><section class="panel"><div class="stk" style="display:grid;gap:12px;max-width:560px">${settingsPanel()}<a class="alt" href="../">Open the athlete app</a></div></section>`
}
const byDay=L=>L.reduce((o,s)=>((o[dayKey(new Date(s.ts))]??=[]).push(s),o),{})
const shortDay=(d,o={month:'short',day:'numeric'})=>new Date(d).toLocaleDateString(undefined,o)
const daysOf=b=>Array.from({length:7},(_,i)=>{const d=new Date(weekStart(b));d.setDate(d.getDate()+i);return d})
const goalsMet=W=>sum(STACK.map(c=>Math.min(tally(c,W),goal(c))))
const timeOf=a=>minutes(a)?fmtMin(minutes(a)):a.length?'No time':'–'

function weekView(L){
  const W=inWeek(L,back),before=inWeek(L,back+1),days=daysOf(back),of=byDay(W),untimed=W.filter(s=>!s.min).length
  const longest=Math.max(60,...days.map(d=>minutes(of[dayKey(d)]||[]))),change=minutes(W)-minutes(before)
  const cards=Object.keys(CARDS).filter(c=>goal(c)||W.some(s=>s.c===c))
  return`<div class="weekbar"><h1>${back===0?'This week':back===1?'Last week':'Week of '+shortDay(days[0])}</h1><span class="soft">${shortDay(days[0])} – ${shortDay(days[6])}</span><button class="alt" data-act="week" data-d="1" aria-label="Earlier week">‹</button><button class="alt" data-act="week" data-d="-1" aria-label="Later week" ${back?'':'disabled'}>›</button></div>
  <section class="panel stats"><div><b>${fmtMin(minutes(W))}</b>total time${before.length&&back?`, ${change>=0?'up':'down'} ${fmtMin(Math.abs(change))}`:''}</div><div><b>${W.length}</b>session${W.length===1?'':'s'}</div><div><b>${Object.keys(of).length} of 7</b>days trained</div><div><b>${goalsMet(W)} of ${sum(STACK.map(goal))}</b>cards toward weekly goals</div></section>
  <div class="cols wide"><section class="panel"><h2>By day</h2><ul class="days">${days.map(d=>{const S=of[dayKey(d)]||[];return`<li class="${dayKey(d)===dayKey()?'today':''}"><b>${shortDay(d,{weekday:'short'})}<small>${d.getMonth()+1}/${d.getDate()}</small></b><div><div class="dayhead"><span class="track"><i style="width:${100*minutes(S)/longest}%"></i></span><span>${timeOf(S)}</span></div><p>${S.map(s=>`<span>${esc(title(s.c,s.s))}${s.min?` <em>${+s.min}</em>`:''}${s.arm&&s.arm!=='good'?` <strong>arm ${esc(s.arm)}</strong>`:''}</span>`).join('')||(d>Date.now()?'':'Off')}${armChecks().filter(a=>dayKey(new Date(a.ts))===dayKey(d)).map(a=>`<span>Arm check: ${a.v==='good'?'good':`<strong>${esc(a.v)}</strong>`}</span>`).join('')}</p></div></li>`}).join('')}</ul>${untimed?`<p class="soft">${untimed} session${untimed>1?'s have':' has'} no time. Add it in the <a href="#log">log</a>.</p>`:''}</section>
  <section class="panel"><h2>By card</h2><table><thead><tr><th>Card</th><th class="n">Sessions</th><th class="n">Time</th></tr></thead><tbody>${cards.map(c=>{const S=W.filter(s=>s.c===c);return`<tr><td>${CARDS[c].name}</td><td class="n">${goal(c)?`${tally(c,S)} of ${goal(c)}${CARDS[c].daily?' days':''}`:S.length}</td><td class="n">${timeOf(S)}</td></tr>`}).join('')}</tbody></table></section></div>`
}
function weekTable(L){
  const rows=Array.from({length:WEEKS},(_,b)=>({b,S:inWeek(L,b)})),longest=Math.max(1,...rows.map(w=>minutes(w.S)))
  return`<div class="scroll"><table class="weeks"><thead><tr><th>Week of</th><th>Time</th><th class="n">Sessions</th><th class="n">Days</th><th class="n">Throw days</th><th class="n">Hard</th><th class="n">Hit days</th><th class="n">Goals</th></tr></thead><tbody>${rows.map(({b,S})=>`<tr class="${b===back?'on':''}"><td><button data-act="week" data-b="${b}">${shortDay(weekStart(b))}</button></td><td><span class="track"><i style="width:${100*minutes(S)/longest}%"></i></span>${timeOf(S)}</td><td class="n">${S.length||'–'}</td><td class="n">${Object.keys(byDay(S)).length||'–'}</td><td class="n">${tally('throwing',S)||'–'}</td><td class="n">${S.filter(s=>CARDS[s.c]?.sides[s.s]?.hard).length||'–'}</td><td class="n">${tally('hitting',S)||'–'}</td><td class="n">${goalsMet(S)} of ${sum(STACK.map(goal))}</td></tr>`).join('')}</tbody></table></div>`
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

// Moves a time to another day, keeping the time of day.
const onDay=(ts,date)=>+new Date(date+'T'+new Date(ts).toTimeString().slice(0,8))
function newSession(){
  dialog(`<h2>Add a workout</h2><p class="soft">To add weights and drills, use the athlete app: tap the day under This week.</p><div class="stk"><label class="cue" for="scard">Workout<select id="scard">${Object.entries(CARDS).flatMap(([c,o])=>Object.keys(o.sides).map(q=>`<option value="${c}.${q}">${title(c,q)}</option>`)).join('')}</select></label>${field('sdate','Date',dayKey(),`type="date" max="${dayKey()}"`)}${field('smin','Minutes, optional','','inputmode="numeric"')}<button class="go" data-act="savesession">Save</button><button class="alt" data-act="close">Cancel</button></div>`)
}
function saveSession(){
  const[c,s]=$('#scard').value.split('.'),date=$('#sdate').value,v=$('#smin').value.trim(),min=Math.round(+v)
  if(!date||date>dayKey())return toast('Pick today or an earlier day.')
  if(v&&!(min>=1&&min<=600))return toast('Minutes should be 1 to 600.')
  put('s-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),{ts:onDay(Date.now(),date),c,s,cue:'',data:{},...(v?{min}:{})})
  closeDialog();render();toast(`${title(c,s)} added.`)
}

const ACT={
  newsession:newSession,savesession:saveSession,
  ...sharedActions(render),
  week:b=>{back=b.b!==undefined?+b.b:Math.max(0,back+ +b.d);render();if(b.b!==undefined)scrollTo(0,0)},
  note:b=>noteDialog(move(b.id),render),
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
  if(e.target.dataset.min){
    const k=e.target.dataset.min,n=Math.round(+v),{min,...rest}=db[k]
    if(v&&!(n>=1&&n<=600)){e.target.value=min||'';return toast('Minutes should be 1 to 600.')}
    put(k,v?{...rest,min:n}:rest);toast('Time saved.')
  }
  if(e.target.dataset.date){
    const k=e.target.dataset.date,s=db[k]
    if(!v||v>dayKey()){e.target.value=dayKey(new Date(s.ts));return toast('Pick today or an earlier day.')}
    put(k,{...s,ts:onDay(s.ts,v)});toast('Date saved.')
  }
  if(e.target.id==='metric'){metric=v;write('gt-metric',v);render()}
  if(e.target.id==='filter'){filter=v;render()}
  if(e.target.id==='card'){card=v;render()}
  if(e.target.id==='mtype')document.querySelectorAll('[data-for]').forEach(q=>q.hidden=!q.dataset.for.split(' ').includes(v))
})
// Hold the redraw while a session is open for reading or a field is in use.
const busy=()=>$('#dlg').open||$('details[open]')||document.activeElement?.matches('input,textarea,select')
onSync(()=>{
  busy()?showStatus():render()
})
document.addEventListener('visibilitychange',()=>{if(!document.hidden)runSync()})
addEventListener('hashchange',()=>{render();scrollTo(0,0)})
addEventListener('online',runSync)
addEventListener('resize',drawChart)
render();runSync()
keepUpdated('../sw.js',busy)
