import{CARDS,STACK,armCheckDue,armFeel,countBest,dayKey,db,easingIn,entries,exercises,fmtDay,fmtMin,goal,holdHard,inWeek,lastLift,lastOf,log,metrics,minutes,movements,nextSide,onSync,put,read,runSync,saveArm,setsText,title,todayLog,todayPlan,topRange,week,weekStart,working,write}from'./db.js'
import{$,chart,closeDialog,dialog,esc,exerciseDialog,metricPanel,noteDialog,noteText,settingsPanel,sharedActions,toast}from'./ui.js'
import{art,icon}from'./art.js'

const mmss=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s)

// ---------- Main views ----------
const stepRows=(c,s,full)=>`<ol class="rows">${movements(c,s).map((x,i)=>{
  const list=exercises(x),done=hasWork(drafts[c+s]?.data[x.id])
  return`<li><button data-act="start" data-c="${c}" data-s="${s}" data-i="${i}"><span class="num ${done?'on':''}">${done?'✓':i+1}</span><span>${esc(x.n)}${x.choose&&usual(x)?`<small>${esc(exercises(x,true).find(e=>e.id===drafts[c+s]?.data[x.id]?.v)?.n||usual(x).n)}</small>`:''}</span><span class="dose">${esc(x.d||(x.items?list.length+' drills':''))}</span></button>${full&&list.length&&!x.choose?`<p class="sub">${list.map(e=>esc(e.n+(e.d?' '+e.d:''))).join(' · ')}</p>`:''}</li>`
}).join('')}</ol>`
const tick=on=>`<span class="tick ${on?'on':''}" aria-hidden="true">${on?'✓':''}</span>`
const startLabel=(c,s)=>drafts[c+s]?'Resume workout':'Start workout'

// What the big card shows: his pick, else a workout in progress, else the next one in today's plan.
function upNext(){
  const open=Object.values(drafts).filter(d=>d.elapsed||d.since).sort((a,b)=>b.start-a.start)[0]
  const c=picked||open?.c||todayPlan().find(p=>!p.done)?.c
  if(!c)return null
  const started=sides(c).find(s=>drafts[c+s])
  return{c,s:pickedSide&&sides(c).includes(pickedSide)?pickedSide:started??nextSide(c),going:started!==undefined}
}
let picked=''
let pickedSide=''
const sides=c=>Object.keys(CARDS[c].sides)
const usualTime=(c,s)=>{const t=log().filter(q=>q.c===c&&q.s===s&&q.min).slice(-3);return t.length?`About ${Math.round(minutes(t)/t.length)} min`:''}
const NEEDS={throwing:'5–7',hitting:'5–7'}
const count=c=>goal(c)?`${week(c)} of ${NEEDS[c]||goal(c)} this week`:CARDS[c].about

function hero(){
  const up=upNext()
  if(!up)return`${planTabs()}<section class="hero"><div><h1>Done for today</h1><p>${todayLog().length} session${todayLog().length===1?'':'s'}, ${fmtMin(minutes(todayLog()))}</p></div>${art('done')}<div class="acts"><button data-act="chooser">Do something else</button></div></section>`
  const{c,s,going}=up,v=CARDS[c].sides[s],time=usualTime(c,s),choices=sides(c).filter(k=>!CARDS[c].sides[k].spare)
  return`${planTabs(c)}<section class="hero"><div>${going?'<p>In progress</p>':''}<h1>${title(c,s)}</h1><p>${v.focus||CARDS[c].about}</p>${time?`<p>${time}</p>`:''}</div>${art(c,s)}
  ${!going&&!CARDS[c].daily&&choices.length>1?`<div class="ab" role="group" aria-label="Choose a version">${choices.map(k=>`<button data-act="side" data-s="${k}" aria-pressed="${k===s}">${title(c,k)}</button>`).join('')}</div>`:''}
  <button class="go" data-act="start" data-c="${c}" data-s="${s}">${startLabel(c,s)}</button>
  <div class="acts"><button data-act="card" data-c="${c}" data-s="${s}">${CARDS[c].daily?'Other versions':'See what’s in it'}</button><button data-act="chooser">Something else</button></div></section>`
}
// Today's workouts, in any order he likes.
const planTabs=now=>`<div class="plantabs" role="group" aria-label="Today’s workouts, in any order">${todayPlan().map(({c,done})=>`<button data-act="pick-card" data-c="${c}" aria-pressed="${c===now}" class="${done?'over':''}">${icon(done?'check':CARDS[c].icon)}${CARDS[c].name}</button>`).join('')}</div>`
const cardRow=(c,sub,on)=>`<li><button data-act="card" data-c="${c}">${icon(CARDS[c].icon)}<span>${CARDS[c].name}<small>${sub}</small></span>${on?`<i class="did">${icon('check')}</i>`:icon('next')}</button></li>`
const cardList=()=>`<ul class="list">${Object.keys(CARDS).map(c=>cardRow(c,goal(c)?`${CARDS[c].daily?title(c,nextSide(c))+', ':''}${count(c)}`:CARDS[c].about,todayLog().some(x=>x.c===c))).join('')}</ul>`
function weekStrip(){
  const L=inWeek(log()),today=dayKey()
  return`<ul class="strip">${Array.from({length:7},(_,i)=>{
    const d=new Date(weekStart());d.setDate(d.getDate()+i)
    const done=[...new Set(L.filter(s=>dayKey(new Date(s.ts))===dayKey(d)).map(s=>s.c))].filter(c=>CARDS[c])
    return`<li class="${dayKey(d)===today?'today':''}" aria-label="${fmtDay(d)}: ${done.map(c=>CARDS[c].name).join(', ')||'nothing logged'}"><span>${'MTWTFSS'[i]}</span><div>${done.slice(0,6).map(c=>icon(CARDS[c].icon)).join('')}</div></li>`
  }).join('')}</ul>`
}

const VIEWS={
today(){
  const done=todayLog(),did=c=>done.some(x=>x.c===c),feel=armFeel()
  return`<div class="page"><div class="bar"><p class="soft">${new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p><button class="round" data-act="settings" aria-label="Settings">${icon('gear')}</button></div>
  ${feel==='pain'?`<section class="alert"><h2>Arm pain? No throwing.</h2><p>Stop and tell your dad or coach. Throwing, catching and infield are off until your arm feels good.</p><button data-act="armgood">It feels good now</button></section>`:''}
  ${armCheckDue()?`<section class="check-in"><h2>How’s your arm today?</h2><p class="soft">You threw hard recently, and soreness can show up late.</p><div>${FEELS.map(([v,l])=>`<button data-act="morning" data-v="${v}">${l}</button>`).join('')}</div></section>`:''}
  ${hero()}
  <ul class="list">${cardRow('warmup',CARDS.warmup.about,did('warmup'))}${done.some(x=>CARDS[x.c]?.recover)?cardRow('recovery','5–8 min after throwing or catching',did('recovery')):''}</ul>
  <section><h2>This week</h2>${weekStrip()}${weekBars()}</section></div>`
},
cards:()=>`<div class="page"><h1>Workouts</h1>${cardList()}<button class="alt" data-act="settings">Settings and backup</button></div>`,
progress(){
  const L=log(),thisWeek=inWeek(L),list=metrics().filter(m=>m.pts.length)
  return`<div class="page"><h1>Progress</h1><p class="soft">${fmtMin(minutes(thisWeek))} in ${thisWeek.length} session${thisWeek.length===1?'':'s'} this week</p><section>${list.length?metricPanel(list,metric):'<div class="empty"><b>Nothing measured yet</b><p>Lifts, the timed 60, quick-release throws, throws to second and hard line drives show up here once they’re logged.</p></div>'}</section><section><h2>Log</h2>${L.length?`<ul class="hist">${L.slice().reverse().slice(0,shown).map(s=>`<li><div>${esc(title(s.c,s.s))}<small>${fmtDay(s.ts)}${s.min?` · ${s.min} min`:''}${s.cue?' · '+esc(s.cue):''}</small></div><button data-act="del" data-k="${s.k}" aria-label="Delete ${esc(title(s.c,s.s))}, ${fmtDay(s.ts)}">Delete</button></li>`).join('')}</ul>${L.length>shown?'<button class="alt" data-act="more">Show more</button>':''}`:'<p class="soft">Finished cards are listed here.</p>'}</section></div>`
}}
const weekBars=()=>`<ul class="wk">${STACK.map(c=>{const n=week(c);return`<li><span>${CARDS[c].name}</span><span class="track"><i style="width:${Math.min(100,100*n/goal(c))}%"></i></span><span>${n} of ${NEEDS[c]||goal(c)}</span></li>`}).join('')}</ul>`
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

// ---------- Session player ----------
// Unfinished sessions are kept per card, for the same day only.
let drafts=read('gt-drafts',{}),play=null,tm=null,wake=null
for(const k in drafts)if(!CARDS[drafts[k].c]?.sides[drafts[k].s]||dayKey(new Date(drafts[k].start))!==dayKey())delete drafts[k]
const saveDraft=()=>write('gt-drafts',drafts)
const steps=()=>movements(play.c,play.s)
const D=()=>play.data[steps()[play.i].id]??={}
function start(c,s,i){
  for(const k in drafts)if(k!==c+s)stopClock(drafts[k])
  play=drafts[c+s]??={c,s,i:null,start:Date.now(),elapsed:0,since:null,cue:'',data:{},auto:!!CARDS[c].auto}
  play.i=i===undefined?null:+i
  play.since??=Date.now()
  saveDraft();tm=null
  closeDialog();$('#toast').hidden=true;$('#play').hidden=false;$('#app').inert=true
  navigator.wakeLock?.request('screen').then(w=>wake=w).catch(()=>{})
  renderPlay()
}
// The clock runs from Start to Finish, phone locked or not. Only Pause, or starting another workout, stops it.
const elapsed=p=>p.elapsed+(p.since?Date.now()-p.since:0)
function stopClock(p){p.elapsed=elapsed(p);p.since=null}
const paintClock=()=>play&&document.querySelectorAll('.clock').forEach(e=>e.textContent=clockText(Math.floor(elapsed(play)/1000)))
const clockText=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
setInterval(paintClock,1000)
function leave(){
  stopCall()
  play=null;tm=null;wake?.release();wake=null
  $('#play').hidden=true;$('#app').inert=false;render()
}
const hasWork=d=>d&&(d.done||d.num||Object.keys(d.items||{}).length||d.sets?.some(q=>q===true||q?.done)||d.pick?.length||Object.keys(d.counts||{}).length)
// First drill not finished yet, looking forward from the current one and wrapping around. -1 if none.
function nextStep(){
  const n=steps().length,ahead=Array.from({length:n-1},(_,k)=>(play.i+1+k)%n)
  return ahead.find(i=>!play.data[steps()[i].id]?.done)??-1
}
// play.i is the open exercise, or null for the workout itself.
function renderPlay(){
  play.i===null?renderWorkout():renderExercise()
  $('#step').scrollTop=0
}
function renderWorkout(){
  const{c,s}=play,o=CARDS[c],lastCue=log().filter(q=>q.c===c&&q.cue).at(-1)?.cue
  $('#play header').innerHTML=`<div><button data-act="leave">‹ Home</button><b class="mid">${title(c,s)}</b><button data-act="pause">${play.since?'Pause':'Resume'}</button></div>`
  $('#play footer').innerHTML='<div><button class="go" data-act="finish">Finish workout</button></div>'
  $('#step').innerHTML=`<div><p class="total ${play.since?'':'paused'}"><span class="clock"></span></p>
  ${easingIn(c)?`<p class="tip">${easingIn(c)}</p>`:''}${o.cue?`<label class="cue" for="cue">Today’s cue<input id="cue" value="${esc(play.cue)}" maxlength="120" placeholder="${esc(lastCue?'Last time: '+lastCue:'One thing to think about')}"></label>`:''}
  ${o.list?readList():`<div class="list">${stepRows(c,s)}</div>`}
  <button class="quiet" data-act="discard">Cancel this workout</button>${tm?.rest?restBar():''}</div>`
  paintClock();paintTimer()
}
const readList=()=>steps().map(x=>{
  const list=exercises(x),row=(n,d)=>`<li><span>${esc(n)}</span><span class="dose">${esc(d||'')}</span></li>`
  return`${list.length?`<h3>${esc(x.n)}</h3>`:''}<ul class="read">${list.length?list.map(e=>row(e.n,e.d)).join(''):row(x.n,x.d)}</ul>${noteText(x)}`
}).join('')+steps().flatMap(x=>(x.counts||[]).map(q=>counter(x,q))).join('')
function renderExercise(){
  const st=steps(),to=nextStep()
  $('#play header').innerHTML=`<div><b>${title(play.c,play.s)}<small>Exercise ${play.i+1} of ${st.length} · <span class="clock"></span></small></b></div><div class="seg">${st.map((q,i)=>`<button data-act="jump" data-i="${i}" class="${i===play.i?'now':hasWork(play.data[q.id])?'on':''}" aria-label="Go to ${esc(q.n)}"><i></i></button>`).join('')}</div>`
  $('#play footer').innerHTML=`<div>${to<0?'<button class="go" data-act="workout">Back to workout</button>':`<button class="alt" data-act="workout">‹ Workout</button><button class="go" data-act="next">Next: ${esc(st[to].n)}</button>`}</div>`
  renderStep();paintClock()
}
function initTimer(x){
  if(tm?.rest||tm?.id===x.id)return
  tm=x.t?{id:x.id,rounds:x.r||[''],len:x.t,i:0,phase:'work',left:x.t,run:false}:null
}
function renderStep(){
  const x=steps()[play.i],d=D(),o=CARDS[play.c]
  initTimer(x)
  let h=`<div><h2>${esc(x.n)}</h2><p><span class="dose">${esc(x.d||'')}</span></p>${x.note?`<p class="soft">${esc(x.note)}</p>`:''}</div>`
  if(play.cue)h=`<p class="soft">Cue: ${esc(play.cue)}</p>`+h
  h+=noteText(x)
  if(tm&&!tm.rest)h+=timerBox()
  if(x.lift)h+=liftBox(x,d)
  if(x.call)h+=`<button class="caller" data-act="call" aria-live="assertive">${CALL_IDLE[x.call]}</button>`
  if(x.sets)h+=`<div class="boxes">${Array.from({length:x.sets},(_,i)=>`<button data-act="box" data-i="${i}" aria-pressed="${!!d.sets?.[i]}" aria-label="Set ${i+1}">${i+1}</button>`).join('')}</div>`
  const list=exercises(x)
  if(x.items)h+=`<div>${list.map(e=>checkRow('item',e,!!d.items?.[e.id],e.d)).join('')}</div>`
  if(x.pick)h+=`<div>${list.map(e=>checkRow('pick',e,!!d.pick?.includes(e.id),'10 swings')).join('')}</div>`
  if(x.items||x.pick)h+='<button class="alt" data-act="addexercise">Add a drill</button>'
  if(x.counts)h+=x.counts.map(q=>counter(x,q)).join('')
  if(x.num){const m=x.num,e=entries(x.id).map(e=>e.num).filter(Number.isFinite);h+=`<label class="cue" for="num">${m.label}<input id="num" inputmode="decimal" value="${d.num??''}" placeholder="0" style="font-size:30px;max-width:200px"></label><p class="soft">${e.length?`Best ${bestOf(m,e)} ${m.unit}, last ${e.at(-1)} ${m.unit}`:'Optional. First one sets the mark'}</p>`}
  if(o.foot)h+=`<p class="soft">${o.foot}</p>`
  h+=`<button class="alt" data-act="note">${db['n-'+x.id]?'Edit drill note':'Add a drill note or video link'}</button>`
  if(tm?.rest)h+=restBar()
  $('#step').innerHTML=`<div>${h}</div>`
  paintTimer()
}
const bestOf=(m,list)=>(m.low?Math.min:Math.max)(...list)
function counter(x,[k,label,max]){
  const b=countBest(x.id,k),attrs=`data-act="count" data-id="${x.id}" data-k="${k}" data-m="${max}"`
  return`<div class="count"><div><b>${label}</b><p class="soft">${b?`Last ${b.last}, best ${b.best}`:'Optional. First one sets the mark'}</p></div><div class="stepper"><button ${attrs} data-d="-1" aria-label="One fewer">−</button><output>${play.data[x.id]?.counts?.[k]??'–'}</output><button ${attrs} data-d="1" aria-label="One more">+</button></div></div>`
}
const checkRow=(act,e,on,dose)=>`<div class="checkrow"><button class="check" data-act="${act}" data-id="${e.id}" aria-pressed="${on}">${tick(on)}<span class="n">${esc(e.n)}</span>${dose?`<span class="dose">${esc(dose)}</span>`:''}</button>${video(e)}</div>`
const video=e=>e?.url?`<a class="video" href="${esc(e.url)}" target="_blank" rel="noopener">Video</a>`:''
const usual=x=>{const list=exercises(x),before=entries(x.id).at(-1)?.v;return list.find(e=>e.id===before)||list[0]}
// Start from last time's sets. Once every set reached the top of the range, go up 5 lb and back to the bottom.
const STEP_UP=5
function planSets(x,last){
  const L=x.lift,up=last&&topRange(x,last),had=working(last?.sets)
  const warm=(last?.sets||[]).filter(q=>q?.warm).map(({w,r})=>({w,r,warm:true}))
  return[...warm,...Array.from({length:L.sets},(_,i)=>{
    const q=had[i]||had.at(-1)
    return{w:q?.w?q.w+(up?STEP_UP:0):null,r:!L.lo?1:q?(up?L.lo:q.r):L.lo}
  })]
}
// Warm-ups climb toward the working weight.
const WARMUP_SHARE=[.5,.7,.85]
function warmupSet(sets,lift){
  const warm=sets.filter(q=>q.warm),top=working(sets)[0]?.w,share=WARMUP_SHARE[Math.min(warm.length,2)]
  return{w:top?Math.max(Math.round(top*share/5)*5,warm.at(-1)?.w||0):null,r:lift.lo||1,warm:true}
}
function liftBox(x,d){
  const L=x.lift,list=exercises(x)
  d.v??=usual(x)?.id||''
  const chosen=exercises(x,true).find(e=>e.id===d.v),last=lastLift(x.id,d.v)
  d.sets??=planSets(x,last)
  const up=last&&topRange(x,last)&&last.sets.some(q=>q.w)
  // Line up warm-ups with last time's warm-ups, and working sets with working sets.
  const before={true:(last?.sets||[]).filter(q=>q?.warm),false:working(last?.sets)},seen={true:0,false:0}
  const rows=d.sets.map(q=>{const k=!!q.warm,n=seen[k]++;return{q,label:k?'W':n+1,had:before[k][n]}})
  return`<div class="cue"><label for="ex">Exercise</label><div class="choose"><select id="ex">${chosen?'':'<option value="">Choose one</option>'}${(chosen?.hidden?[chosen,...list]:list).map(e=>`<option value="${e.id}" ${e.id===d.v?'selected':''}>${esc(e.n)}</option>`).join('')}<option value="+">Add new exercise…</option></select>${video(chosen)}</div></div>
  ${up?`<p class="tip">You hit the top of the range on every set last time, so this is up ${STEP_UP} lb. Change it if that’s not the right jump.</p>`:''}
  <div class="sets ${L.lo?'':'noreps'}"><div class="setrow head"><span>Set</span><span>Last time</span><span>lb</span>${L.lo?'<span>Reps</span>':''}<span></span></div>
  ${rows.map(({q,label,had},i)=>`<div class="setrow ${q.done?'done':''} ${q.warm?'warm':''}"><button class="setno" data-act="warm" data-i="${i}" aria-pressed="${!!q.warm}" aria-label="${q.warm?'Warm-up set. Make it a working set':'Working set '+label+'. Make it a warm-up'}">${label}</button><span class="soft">${had?setsText([{w:had.w,r:had.r}],L):'–'}</span>
    <input data-set="${i}" data-f="w" id="w${i}" inputmode="decimal" placeholder="BW" value="${q.w??''}" aria-label="Set ${i+1} weight, blank for bodyweight">
    ${L.lo?`<input data-set="${i}" data-f="r" id="r${i}" inputmode="numeric" value="${q.r??''}" aria-label="Set ${i+1} reps">`:''}
    <button class="tickset" data-act="log" data-i="${i}" aria-pressed="${!!q.done}" aria-label="Set ${i+1} done">✓</button></div>`).join('')}
  <div class="setbtns"><button data-act="addset">+ Set</button><button data-act="addwarm">+ Warm-up</button>${d.sets.length>1?'<button data-act="dropset">Remove</button>':''}<button data-act="logall">Check all</button></div></div>
  <p class="soft hint">Tap a set’s number to make it a warm-up (W). Warm-ups don’t count toward adding weight.</p>`
}
const restBar=()=>`<div class="timer rest" id="timer"><p class="lab"></p><output aria-live="off"></output><button data-act="tstop">Skip</button><div class="fillbar"></div></div>`
function chooseExercise(v){
  const x=steps()[play.i],p=play,old=D()
  p.data[x.id]={v};redraw()
  if(old.sets?.some(q=>q.done))toast('Exercise changed, so the checked sets were cleared.',()=>{p.data[x.id]=old;if(play)redraw()})
}
function editSet(input){
  const sets=D().sets,i=+input.dataset.set,f=input.dataset.f,n=parseFloat(input.value.replace(',','.')),old=sets[i][f]
  const v=n>0&&n<2000?(f==='r'?Math.round(n):n):null
  // Carry a new weight down to the sets still to come that had the same one.
  const same=f==='w'?sets.map((_,j)=>j).filter(j=>j>i&&!sets[j].done&&!sets[j].warm===!sets[i].warm&&sets[j].w===old):[]
  sets[i][f]=v
  for(const j of same){sets[j].w=v;$('#w'+j).value=v??''}
  saveDraft()
}

// ---------- Timer ----------
const timerBox=()=>`<div class="timer" id="timer"><p class="lab"></p><output aria-live="off"></output><div class="btns"><button data-act="tgo"></button><button data-act="treset">Reset</button></div>${CARDS[play.c].auto?`<button data-act="auto" aria-pressed="${play.auto}">Hands-free: ${play.auto?'on, rolls to the next drill':'off'}</button>`:''}<div class="fillbar"></div></div>`
function paintTimer(){
  const b=$('#timer')
  if(!b||!tm)return
  const s=Math.ceil(tm.left)
  b.className='timer'+(tm.rest?' rest':'')+(tm.phase==='ready'?' ready':tm.run?' run':'')
  b.querySelector('output').textContent=mmss(s)
  const name=tm.rounds[tm.i]
  b.querySelector('.lab').textContent=tm.rest?'Rest, 2–3 min':tm.phase==='done'?'Done':tm.phase==='ready'?'Get set'+(name?': '+name:''):name
  const g=b.querySelector('[data-act=tgo]')
  if(g)g.textContent=tm.phase==='done'?'Again':tm.run?'Pause':tm.left<tm.len?'Resume':'Start'
  b.querySelector('.fillbar').style.width=100*(1-tm.left/(tm.phase==='ready'?5:tm.len))+'%'
}
let ac
function beep(f,ms){
  try{
    const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
    o.frequency.value=f;g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+ms/1000)
    o.connect(g).connect(ac.destination);o.start(t);o.stop(t+ms/1000)
  }catch{}
}
const setPhase=(phase,s)=>{tm.phase=phase;tm.left=s;tm.end=Date.now()+s*1000;tm.run=phase!=='done'}
function phaseEnd(){
  if(tm.phase==='ready'){setPhase('work',tm.len);beep(1320,350);return}
  beep(660,900);navigator.vibrate?.([200,100,200])
  if(tm.i<tm.rounds.length-1){tm.i++;setPhase('ready',5);return}
  if(tm.rest){tm=null;redraw();return}
  D().done=1;saveDraft()
  const to=nextStep(),nx=steps()[to],here=steps()[play.i]
  if(play.auto&&nx?.t&&!here.counts){play.i=to;tm=null;saveDraft();renderPlay();setPhase('ready',5);paintTimer();return}
  setPhase('done',0)
}
setInterval(()=>{
  if(!tm?.run)return
  const was=Math.ceil(tm.left)
  tm.left=Math.max(0,(tm.end-Date.now())/1000)
  const now=Math.ceil(tm.left)
  if(now<was&&now>0&&now<=3)beep(880,120)
  if(tm.left<=0)phaseEnd()
  paintTimer()
},100)

// ---------- Calling reps: time to get set, a random wait, then the call ----------
const CALL_IDLE={go:'Tap, get set, react to the call',cones:'Tap, get set, run to the number'}
const SET_MS=4000,WAIT_MS=[2000,5000]
let calling
const say=text=>{try{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(text))}catch{}}
function stopCall(){clearTimeout(calling);calling=null}
function callRep(){
  if(calling){stopCall();return redraw()}
  const x=steps()[play.i],box=$('.caller'),show=(text,cls)=>{box.textContent=text;box.className='caller '+cls}
  show('Get set','set');say('Get set')
  calling=setTimeout(()=>{
    show(x.call==='go'?'Wait for it':'Listen','set')
    calling=setTimeout(()=>{
      const word=x.call==='go'?'Go':String(1+Math.floor(Math.random()*4))
      beep(1500,500);if(x.call==='cones')say(word)
      navigator.vibrate?.(300);show(word+(x.call==='go'?'!':''),'now')
      const d=D(),n=Array.from({length:x.sets},(_,i)=>!!d.sets?.[i]).indexOf(false)
      if(n>=0){(d.sets??=[])[n]=true;saveDraft();document.querySelectorAll('.boxes button')[n]?.setAttribute('aria-pressed','true')}
      calling=setTimeout(()=>{calling=null;show(CALL_IDLE[x.call],'')},4000)
    },WAIT_MS[0]+Math.random()*(WAIT_MS[1]-WAIT_MS[0]))
  },SET_MS)
}

// ---------- Actions ----------
function saveSession(o){picked=pickedSide='';const k='s-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);put(k,{ts:Date.now(),...o});return k}
function cardDialog(c,s=nextSide(c)){
  const o=CARDS[c],v=o.sides[s],list=sides(c),pain=o.arm&&armFeel()==='pain',hold=v.hard&&holdHard()
  dialog(`<h2>${title(c,s)}</h2><p class="soft">${v.focus||o.about}</p>${list.length>1?`<div class="chips versions">${list.map(k=>`<button data-act="card" data-c="${c}" data-s="${k}" aria-pressed="${k===s}">${title(c,k)}<small>${o.sides[k].name?'':o.sides[k].focus}</small></button>`).join('')}</div>`:''}
  ${hold?`<p class="tip">${hold}</p>`:''}${easingIn(c)?`<p class="tip">${easingIn(c)}</p>`:''}${stepRows(c,s,true)}${o.foot?`<p class="soft">${o.foot}</p>`:''}
  <div class="stk foot">${pain?`${hold?'':'<p class="tip">You logged arm pain. Stop throwing and tell your dad or coach.</p>'}<button class="go" data-act="armgood">My arm feels good now</button>`:`<button class="go" data-act="start" data-c="${c}" data-s="${s}">${startLabel(c,s)}</button><button class="quiet" data-act="mark" data-c="${c}" data-s="${s}">Already did it</button>`}<button class="alt" data-act="close">Close</button></div>`)
}
const chooser=()=>dialog(`<h2>Pick a workout</h2><div class="stk">${cardList()}<button class="alt" data-act="close">Close</button></div>`)
const FEELS=[['good','Good'],['tired','Tired'],['sore','Sore'],['pain','Pain']]
let gotFeel
function askArm(c,done){
  if(!CARDS[c].arm)return done()
  gotFeel=done
  dialog(`<h2>How does your arm feel?</h2><div class="stk">${FEELS.map(([v,l])=>`<button class="alt" data-act="feel" data-v="${v}">${l}</button>`).join('')}</div>`)
}
const settings=()=>dialog(`<h2>Settings</h2><div class="stk">${settingsPanel()}<a class="alt" href="admin/">Open the admin site</a><button class="alt" data-act="close">Close</button></div>`)
let gotMinutes
function askMinutes(name,done){
  gotMinutes=done
  dialog(`<h2>How long?</h2><p class="soft">${name}</p><div class="stk"><div class="chips">${[5,10,15,20,30,45,60,90].map(m=>`<button data-act="minutes" data-v="${m}">${m} min</button>`).join('')}</div><button class="alt" data-act="minutes">Skip</button></div>`)
}
const ACT={
  ...sharedActions(()=>{settings();render()}),
  settings,leave,
  card:b=>cardDialog(b.c,b.s),
  start:b=>{
    if(play)return openStep(+b.i)
    const go=()=>start(b.c,b.s||'',CARDS[b.c].list?undefined:b.i)
    if(!CARDS[b.c].arm||!armCheckDue()||drafts[b.c+b.s])return go()
    askArm(b.c,v=>{saveArm(v);render();armFeel()?cardDialog(b.c):go()})
  },
  mark:b=>askMinutes(title(b.c,b.s),min=>askArm(b.c,arm=>{
    const id=b.c+(b.s||''),k=saveSession({c:b.c,s:b.s||'',min,arm,data:doneData(drafts[id]?.data||{})})
    delete drafts[id];saveDraft();render()
    toast(title(b.c,b.s)+' logged.',()=>{put(k,null);render()})
  })),
  feel:b=>{closeDialog();gotFeel(b.v)},
  armgood:()=>{saveArm('good');closeDialog();render()},
  morning:b=>{saveArm(b.v);render()},
  chooser,
  minutes:b=>{closeDialog();gotMinutes(+b.v||undefined)},
  pause:()=>{play.since?stopClock(play):play.since=Date.now();redraw()},
  side:b=>{picked=upNext().c;pickedSide=b.s;render()},
  'pick-card':b=>{picked=b.c;pickedSide='';render()},
  more:()=>{shown+=40;render()},
  del:b=>{const v=db[b.k];put(b.k,null);render();toast('Deleted.',()=>{put(b.k,v);render()})},
  jump:b=>{const i=+b.i;if(i<0||i>=steps().length)return;openStep(i)},
  next:()=>{D().done=1;openStep(nextStep())},
  workout:()=>{if(nextStep()<0)D().done=1;openStep(null)},
  discard:()=>{
    const p=play,k=p.c+p.s
    delete drafts[k];saveDraft();leave()
    toast('Workout canceled.',()=>{drafts[k]=p;saveDraft();render()})
  },
  item:b=>{const q=D().items??={};q[b.id]?delete q[b.id]:q[b.id]=true;redraw()},
  box:b=>{const d=D();d.sets??=[];d.sets[b.i]=!d.sets[b.i];redraw()},
  pick:b=>{
    const p=D().pick??=[],i=p.indexOf(b.id)
    if(i>=0)p.splice(i,1)
    else if(b.id!=='swing-away'&&p.filter(q=>q!=='swing-away').length>=4)return toast('Four drills is the limit. Untick one first.')
    else p.push(b.id)
    redraw()
  },
  addexercise:()=>exerciseDialog(steps()[play.i],null,()=>redraw()),
  call:callRep,
  count:b=>{const c=(play.data[b.id]??={}).counts??={};c[b.k]=Math.min(+b.m,Math.max(0,(c[b.k]??0)+ +b.d));redraw()},
  log:b=>{
    const x=steps()[play.i],sets=D().sets,q=sets[b.i]
    if(!q.done&&!q.r)return toast('Enter the reps first.')
    q.done=!q.done
    if(x.lift.rest&&!q.warm&&q.done&&sets.some(o=>!o.done)){tm={id:x.id,rest:1,rounds:[''],len:150,i:0};setPhase('work',150)}
    redraw()
  },
  logall:()=>{
    const sets=D().sets
    if(sets.some(q=>!q.r))return toast('Enter the reps for every set first.')
    sets.forEach(q=>q.done=true);redraw()
  },
  addset:()=>{const sets=D().sets,{w,r}=sets.at(-1);sets.push({w,r});redraw()},
  addwarm:()=>{
    const sets=D().sets,n=sets.filter(q=>q.warm).length
    sets.splice(n,0,warmupSet(sets,steps()[play.i].lift));redraw()
  },
  // Marking a planned set as a warm-up adds a working set, so the card's number of working sets still stands.
  warm:b=>{
    const d=D(),x=steps()[play.i],q=d.sets[b.i]
    if(q.warm)delete q.warm
    else{
      q.warm=true
      if(working(d.sets).length<x.lift.sets)d.sets.push({w:d.sets.at(-1).w,r:d.sets.at(-1).r})
    }
    d.sets=[...d.sets.filter(o=>o.warm),...working(d.sets)]
    redraw()
  },
  dropset:()=>{D().sets.pop();redraw()},
  tgo:()=>{if(tm.phase==='done'){tm.i=0;setPhase('ready',5)}else if(tm.run)tm.run=false;else if(tm.left===tm.len&&tm.i===0&&tm.len<=60)setPhase('ready',5);else setPhase(tm.phase,tm.left);paintTimer()},
  treset:()=>{tm=null;renderStep()},
  tstop:()=>{tm=null;redraw()},
  auto:()=>{play.auto=!play.auto;redraw()},
  note:()=>noteDialog(steps()[play.i],redraw),
  finish:()=>{
    const min=Math.round(elapsed(play)/60000)
    // Under a minute means it wasn't timed. Over two hours, it was probably left open.
    const save=m=>askArm(play.c,arm=>finish(m,arm))
    if(min<1||min>120)askMinutes(title(play.c,play.s),save)
    else save(min)
  }
}
// Keep only what was done: checked sets, without the plan around them.
function doneData(data){
  const out={}
  for(const[id,d]of Object.entries(data))if(hasWork(d))
    out[id]=d.sets?.[0]&&typeof d.sets[0]==='object'?{...d,sets:d.sets.filter(q=>q.done).map(({w,r,warm})=>warm?{w,r,warm}:{w,r})}:d
  return out
}
function finish(min,arm){
  stopClock(play)
  const p=play,data=doneData(p.data),wins=[]
  for(const x of steps()){
    const d=data[x.id]
    if(!d)continue
    if(x.num&&d.num){const e=entries(x.id).map(e=>e.num).filter(Number.isFinite);if(bestOf(x.num,[...e,d.num])===d.num&&!e.includes(d.num))wins.push(`${x.n} ${d.num} ${x.num.unit}`)}
    for(const[k,l]of x.counts||[]){const b=countBest(x.id,k);if(d.counts?.[k]>0&&(!b||d.counts[k]>b.best))wins.push(`${l} ${d.counts[k]}`)}
    if(x.lift?.hi&&topRange(x,d))wins.push(`${x.n}: add weight next time`)
  }
  const k=saveSession({c:p.c,s:p.s,min,arm,cue:p.cue.trim(),data})
  delete drafts[p.c+p.s];saveDraft();location.hash='today';leave();scrollTo(0,0)
  toast(`${title(p.c,p.s)} finished.${wins.length?' New marks: '+wins.join('; ')+'.':''}`,()=>{put(k,null);drafts[p.c+p.s]=p;saveDraft();render()})
}
function openStep(i){
  stopCall()
  play.i=i
  if(!tm?.rest)tm=null
  saveDraft();renderPlay()
}
function redraw(){saveDraft();const t=$('#step').scrollTop;play.i===null?renderWorkout():renderStep();$('#step').scrollTop=t}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(!b||b.disabled)return
  try{ac??=new AudioContext();ac.resume()}catch{}
  ACT[b.dataset.act](b.dataset)
})
document.addEventListener('input',e=>{
  const v=e.target.value
  if(e.target.id==='cue'){play.cue=v;saveDraft()}
  if(e.target.dataset.set)editSet(e.target)
  if(e.target.id==='num'){const n=parseFloat(v.replace(',','.'));const m=steps()[play.i].num;if(n>=m.min&&n<=m.max)D().num=n;else delete D().num;saveDraft()}
})
document.addEventListener('focusin',e=>{if(e.target.dataset.set)e.target.select()})
document.addEventListener('change',e=>{
  if(e.target.id==='metric'){metric=e.target.value;write('gt-metric',metric);render()}
  if(e.target.id==='ex'){
    if(e.target.value!=='+')return chooseExercise(e.target.value)
    e.target.value=D().v
    exerciseDialog(steps()[play.i],null,chooseExercise)
  }
})
onSync(()=>{if(!play&&!$('#dlg').open)render()})
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;runSync();if(play)navigator.wakeLock?.request('screen').then(w=>wake=w).catch(()=>{});else render()})
addEventListener('hashchange',()=>{if(!play){render();scrollTo(0,0)}})
let rw=innerWidth
addEventListener('resize',()=>{if(innerWidth!==rw){rw=innerWidth;drawChart()}})

$('.tabs').innerHTML=[['today','sun','Today'],['cards','cards','Workouts'],['progress','chart','Progress']].map(([h,i,l])=>`<a href="#${h}">${icon(i)}${l}</a>`).join('')
render()
runSync()
addEventListener('online',runSync)
navigator.serviceWorker?.register('sw.js')
navigator.storage?.persist?.()
