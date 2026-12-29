import{CARDS,STACK,armCheckDue,armFeel,dayKey,db,describe,easingIn,exercises,fmtDay,fmtMin,goal,holdHard,inWeek,log,metrics,minutes,movements,nextSide,onSync,put,read,runSync,saveArm,tally,title,todayLog,todayPlan,week,weekStart,write}from'./db.js'
import{$,chart,closeDialog,dialog,esc,keepUpdated,metricPanel,settingsPanel,sharedActions,toast}from'./ui.js'
import{art,icon}from'./art.js'
import{RANGE,connect,drafts,feelButtons,hasWork,playerActions,playerInput,playing,usual,wakeAudio}from'./player.js'

// ---------- Main views ----------
const stepRows=(c,s,full)=>`<ol class="rows">${movements(c,s).map((x,i)=>{
  const list=exercises(x),done=hasWork(drafts[c+s]?.data[x.id])
  return`<li><button data-act="start" data-c="${c}" data-s="${s}" data-i="${i}"><span class="num ${done?'on':''}">${done?'✓':i+1}</span><span>${esc(x.n)}${x.choose&&usual(x)?`<small>${esc(exercises(x,true).find(e=>e.id===drafts[c+s]?.data[x.id]?.v)?.n||usual(x).n)}</small>`:''}</span><span class="dose">${esc(x.d||(x.items?list.length+' drills':''))}</span></button>${full&&list.length&&!x.choose?`<p class="sub">${list.map(e=>esc(e.n+(e.d?' '+e.d:''))).join(' · ')}</p>`:''}</li>`
}).join('')}</ol>`
const startLabel=(c,s)=>drafts[c+s]?'Resume workout':'Start workout'

// The suggestion: a workout in progress, else the next one in today's plan.
function upNext(){
  const open=Object.values(drafts).filter(d=>d.date||d.elapsed||d.since).sort((a,b)=>b.start-a.start)[0]
  if(open)return{c:open.c,s:open.s,date:open.date,going:true}
  const c=todayPlan().find(p=>!p.done)?.c
  return c&&{c,s:nextSide(c)}
}
const sides=c=>Object.keys(CARDS[c].sides)
const usualTime=(c,s)=>{const t=log().filter(q=>q.c===c&&q.s===s&&q.min).slice(-3);return t.length?`About ${Math.round(minutes(t)/t.length)} min`:''}

function hero(){
  const up=upNext()
  if(!up)return`<section class="hero"><div><h1>Done for today</h1><p>${todayLog().length} session${todayLog().length===1?'':'s'}, ${fmtMin(minutes(todayLog()))}</p></div>${art('done')}</section>`
  const{c,s,date,going}=up,time=usualTime(c,s),then=todayPlan().filter(p=>!p.done&&p.c!==c).map(p=>CARDS[p.c].name.toLowerCase())
  return`<section class="hero"><div><p>${date?'Filling in '+fmtDay(date+'T12:00'):going?'In progress':'Suggested'}</p><h1>${title(c,s)}</h1><p>${CARDS[c].sides[s].focus||CARDS[c].about}</p>${time?`<p>${time}</p>`:''}</div>${art(c,s)}
  <button class="go" data-act="start" data-c="${c}" data-s="${s}" ${date?`data-date="${date}"`:''}>${going?'Resume workout':'Start workout'}</button>
  <button class="quiet" data-act="card" data-c="${c}" data-s="${s}">See what’s in it</button></section>${then.length?`<p class="soft then">Still to do today: ${then.join(' and ')}</p>`:''}`
}
const tiles=(act='card',date=dayKey())=>`<div class="tiles">${Object.entries(CARDS).map(([c,o])=>{const did=onDay(date).some(x=>x.c===c);return`<button data-act="${act}" data-c="${c}" data-date="${date}">${icon(o.icon)}<span>${o.name}</span>${did?`<i class="did" aria-label="done">${icon('check')}</i>`:''}</button>`}).join('')}</div>`

// ---------- The week, and what was done on one day ----------
const onDay=date=>log().filter(s=>dayKey(new Date(s.ts))===date)
let back=0
function weekPanel(){
  const L=inWeek(log(),back),today=dayKey(),first=new Date(weekStart(back))
  const day=i=>{
    const d=new Date(first);d.setDate(d.getDate()+i)
    const date=dayKey(d),done=[...new Set(L.filter(s=>dayKey(new Date(s.ts))===date).map(s=>s.c))].filter(c=>CARDS[c])
    return`<button data-act="day" data-date="${date}" ${date>today?'disabled':''} class="${date===today?'today':''}" aria-label="${fmtDay(d)}: ${done.map(c=>CARDS[c].name).join(', ')||'nothing logged'}"><span>${'MTWTFSS'[i]}<b>${d.getDate()}</b></span><div>${done.slice(0,6).map(c=>icon(CARDS[c].icon)).join('')}</div></button>`
  }
  return`<div class="weekhead"><h2>${back?'Week of '+first.toLocaleDateString(undefined,{month:'short',day:'numeric'}):'This week'}</h2><button data-act="week" data-d="1" aria-label="Week before">‹</button><button data-act="week" data-d="-1" aria-label="Week after" ${back?'':'disabled'}>›</button></div>
  <div class="strip">${Array.from({length:7},(_,i)=>day(i)).join('')}</div><p class="soft hint">Tap a day to see it or add a workout.</p>
  <ul class="wk">${STACK.map(c=>{const n=tally(c,L);return`<li><span>${CARDS[c].name}</span><span class="track"><i style="width:${Math.min(100,100*n/goal(c))}%"></i></span><span>${n} of ${RANGE[c]||goal(c)}</span></li>`}).join('')}</ul>`
}
function daySheet(date){
  const L=onDay(date),name=new Date(date+'T12:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})
  dialog(`<h1>${name}</h1><p class="soft">${L.length?`${L.length} workout${L.length===1?'':'s'}${minutes(L)?', '+fmtMin(minutes(L)):''}`:'Nothing logged.'}</p>
  ${L.map(s=>`<section class="done"><div>${icon(CARDS[s.c]?.icon)}<h2>${esc(title(s.c,s.s))}</h2><span class="soft">${s.min?s.min+' min':''}</span></div>
    <dl>${[...describe(s),...(s.cue?[['Cue',s.cue]]:[]),...(s.arm?[['Arm after',s.arm]]:[])].map(([n,t])=>`<dt>${esc(n)}</dt><dd>${esc(t)}</dd>`).join('')}</dl><button data-act="del" data-k="${s.k}" aria-label="Delete ${esc(title(s.c,s.s))}">Delete</button></section>`).join('')}
  <div class="stk foot"><button class="go" data-act="addto" data-date="${date}">Add a workout</button><button class="quiet" data-act="close">Close</button></div>`)
}
const addSheet=date=>dialog(`<h1>Add a workout</h1><p class="soft">${fmtDay(date+'T12:00')}</p>${tiles('mark',date)}<div class="stk"><button class="quiet" data-act="day" data-date="${date}">Back</button></div>`)

const VIEWS={
today(){
    return`<div class="page"><div class="bar"><p class="soft">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p><div class="round"><button data-act="theme" aria-label="${dark()?'Light screen, for outside':'Dark screen'}">${icon(dark()?'sun':'moon')}</button><button data-act="settings" aria-label="Settings">${icon('gear')}</button></div></div>
  ${armFeel()==='pain'?`<section class="alert"><h2>Arm pain? No throwing.</h2><p>Stop and tell your dad or coach. Throwing, catching and infield are off until your arm feels good.</p><button data-act="armgood">It feels good now</button></section>`:''}
  ${armCheckDue()?`<section class="check-in"><h2>How’s your arm today?</h2><p class="soft">You threw hard recently, and soreness can show up late.</p>${feelButtons('morning')}</section>`:''}
  ${hero()}
  <section><h2>Or pick one</h2>${tiles()}</section>
  <section>${weekPanel()}</section></div>`
},
progress(){
  const L=log(),thisWeek=inWeek(L),list=metrics().filter(m=>m.pts.length)
  return`<div class="page"><h1>Progress</h1><p class="soft">${fmtMin(minutes(thisWeek))} in ${thisWeek.length} session${thisWeek.length===1?'':'s'} this week</p><section>${list.length?metricPanel(list,metric):'<div class="empty"><b>Nothing measured yet</b><p>Lifts, the timed 60, quick-release throws, throws to second and hard line drives show up here once they’re logged.</p></div>'}</section><section><h2>Log</h2>${L.length?`<ul class="hist">${L.slice().reverse().slice(0,shown).map(s=>`<li><button data-act="day" data-date="${dayKey(new Date(s.ts))}">${esc(title(s.c,s.s))}<small>${fmtDay(s.ts)}${s.min?` · ${s.min} min`:''}${s.cue?' · '+esc(s.cue):''}</small></button></li>`).join('')}</ul>${L.length>shown?'<button class="alt" data-act="more">Show more</button>':''}`:'<p class="soft">Finished cards are listed here.</p>'}</section></div>`
}}
let metric=read('gt-metric',''),shown=20
function drawChart(){
  const list=metrics().filter(m=>m.pts.length)
  if($('#chart'))chart($('#chart'),list.find(m=>m.id===metric)||list[0])
}
const viewName=()=>VIEWS[location.hash.slice(1)]?location.hash.slice(1):'today'
function render(){
  const n=viewName()
  $('#view').innerHTML=VIEWS[n]()
  document.querySelectorAll('.tabs a').forEach(a=>a.hash==='#'+n?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))
  drawChart()
}

const dark=()=>document.documentElement.dataset.theme!=='light'
function showTheme(){$('meta[name=theme-color]').content=getComputedStyle(document.body).backgroundColor}

// ---------- Sheets and actions ----------
function cardDialog(c,s=nextSide(c)){
  const o=CARDS[c],v=o.sides[s],list=sides(c),pain=o.arm&&armFeel()==='pain',hold=v.hard&&holdHard()
  dialog(`<h2>${title(c,s)}</h2><p class="soft">${v.focus||o.about}</p>${list.length>1?`<div class="chips versions">${list.map(k=>`<button data-act="card" data-c="${c}" data-s="${k}" aria-pressed="${k===s}">${title(c,k)}<small>${o.sides[k].name?'':o.sides[k].focus}</small></button>`).join('')}</div>`:''}
  ${hold?`<p class="tip">${hold}</p>`:''}${easingIn(c)?`<p class="tip">${easingIn(c)}</p>`:''}${stepRows(c,s,true)}${o.foot?`<p class="soft">${o.foot}</p>`:''}
  <div class="stk foot">${pain?`${hold?'':'<p class="tip">You logged arm pain. Stop throwing and tell your dad or coach.</p>'}<button class="go" data-act="armgood">My arm feels good now</button>`:`<button class="go" data-act="start" data-c="${c}" data-s="${s}">${startLabel(c,s)}</button><button class="quiet" data-act="mark" data-c="${c}" data-s="${s}">Already did it</button>`}<button class="alt" data-act="close">Close</button></div>`)
}
const settings=()=>dialog(`<h2>Settings</h2><div class="stk">${settingsPanel()}<a class="alt" href="admin/">Open the admin site</a><button class="alt" data-act="close">Close</button></div>`)
const ACT={
  ...sharedActions(()=>{settings();render()}),
  ...playerActions,
  settings,
  theme:()=>{const next=dark()?'light':'dark';document.documentElement.dataset.theme=next;write('gt-theme',next);showTheme();render()},
  card:b=>cardDialog(b.c,b.s),
  armgood:()=>{saveArm('good');closeDialog();render()},
  morning:b=>{saveArm(b.v);render()},
  more:()=>{shown+=40;render()},
  week:b=>{back+=+b.d;render()},
  day:b=>daySheet(b.date),
  addto:b=>addSheet(b.date),
  del:b=>{const v=db[b.k];put(b.k,null);closeDialog();render();toast('Deleted.',()=>{put(b.k,v);render()})}
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(!b||b.disabled)return
  wakeAudio();ACT[b.dataset.act](b.dataset)
})
document.addEventListener('input',e=>{if(playing())playerInput(e.target)})
document.addEventListener('change',e=>{if(e.target.id==='metric'){metric=e.target.value;write('gt-metric',metric);render()}})
connect(render,b=>cardDialog(b.c,b.s||undefined),daySheet)
onSync(()=>{if(!playing()&&!$('#dlg').open)render()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;runSync();if(!playing())render()})
addEventListener('hashchange',()=>{if(!playing()){render();$('#view').scrollTop=0}})
let rw=innerWidth
addEventListener('resize',()=>{if(innerWidth!==rw){rw=innerWidth;drawChart()}})

$('.tabs').innerHTML=[['today','sun','Today'],['progress','chart','Progress']].map(([h,i,l])=>`<a href="#${h}">${icon(i)}${l}</a>`).join('')
showTheme();render()
runSync()
addEventListener('online',runSync)
keepUpdated('sw.js',()=>playing()||$('#dlg').open)
navigator.storage?.persist?.()
