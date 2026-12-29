import{CARDS,CARDS_PER_DAY,STACK,countBest,dayKey,db,deal,entries,exercises,fmtDay,fmtMin,goal,lastLift,lastOf,log,metrics,minutes,movements,nextSide,onSync,put,read,runSync,setsText,title,todayLog,topRange,week,weekStart,working,write}from'./db.js'
import{$,chart,closeDialog,dialog,esc,exerciseDialog,metricPanel,noteDialog,noteText,settingsPanel,sharedActions,toast}from'./ui.js'

const mmss=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s)

// ---------- Main views ----------
const stepRows=(c,s,full)=>`<ol class="rows">${movements(c,s).map((x,i)=>{
  const list=exercises(x),done=hasWork(drafts[c+s]?.data[x.id])
  return`<li><button data-act="start" data-c="${c}" data-s="${s}" data-i="${i}"><span class="num ${done?'on':''}">${done?'✓':i+1}</span><span>${esc(x.n)}${x.choose&&usual(x)?`<small>${esc(exercises(x,true).find(e=>e.id===drafts[c+s]?.data[x.id]?.v)?.n||usual(x).n)}</small>`:''}</span><span class="dose">${esc(x.d||(x.items?list.length+' drills':''))}</span></button>${full&&list.length&&!x.choose?`<p class="sub">${list.map(e=>esc(e.n+(e.d?' '+e.d:''))).join(' · ')}</p>`:''}</li>`
}).join('')}</ol>`
const tick=on=>`<span class="tick ${on?'on':''}" aria-hidden="true">${on?'✓':''}</span>`
const startLabel=(c,s)=>drafts[c+s]?'Resume workout':'Start workout'

const VIEWS={
today(){
  const done=todayLog(),dealt=done.filter(x=>STACK.includes(x.c)),did=c=>done.some(x=>x.c===c)
  const c=picked||deal()[0],s=c&&(pickedSide||startedSide(c)||nextSide(c))
  const finished=!c||dealt.length>=CARDS_PER_DAY&&!picked&&!extra
  const hour=new Date().getHours(),when=hour<12?'This morning':hour<17?'This afternoon':'This evening'
  const strip=!did('warmup')?['warmup','Warm up first']:done.some(x=>CARDS[x.c].recover)&&!did('recovery')?['recovery','Recovery, 5–8 min']:null
  return`<div class="top"><div class="wrap"><h1>gtrain</h1>
  ${strip?`<button class="strip" data-act="start" data-c="${strip[0]}" data-s="">${strip[1]}<span>${drafts[strip[0]]?'Resume':'Start'}</span></button>`:''}
  ${finished?`<article class="paper" style="margin-top:18px"><div class="head"><h2>Done for today</h2></div><p>${dealt.map(x=>title(x.c,x.s)).join(', ')}</p><button class="alt" data-act="extra">Pick another card</button></article>`
  :`<div class="pickcard" role="group" aria-label="Choose a card">${STACK.map(k=>`<button data-act="choose" data-c="${k}" aria-pressed="${k===c}">${CARDS[k].name.split(' ')[0]}${did(k)?' ✓':''}</button>`).join('')}</div>
  <article class="paper"><div class="head"><p class="soft">${when}</p><h2>${title(c,s)}</h2>${s?`<div class="sides" role="group" aria-label="Choose a version">${Object.entries(CARDS[c].sides).map(([k,v])=>`<button data-act="side" data-c="${c}" data-s="${k}" aria-pressed="${k===s}"><b>${k}</b>${v.focus}</button>`).join('')}</div>`:`<p class="soft">${CARDS[c].about}</p>`}</div>${stepRows(c,s)}
  <div class="act"><button class="go" data-act="start" data-c="${c}" data-s="${s}">${startLabel(c,s)}</button></div><button class="quiet" data-act="mark" data-c="${c}" data-s="${s}">Already did it</button></article>`}
  <p class="small">Arm pain? Stop and tell your coach.</p></div></div>`
},
cards(){
  return`<div class="wrap body"><section><h2>All cards</h2><div class="cards">${Object.entries(CARDS).map(([c,o])=>{const l=lastOf(c),s=nextSide(c);return`<button data-act="card" data-c="${c}"><b>${o.name}</b><span>${s?`Next: ${s}, ${o.sides[s].focus.toLowerCase()}`:o.about}</span><span class="soft">${l?'Last done '+fmtDay(l.ts):'Not done yet'}</span></button>`}).join('')}</div></section><button class="alt" data-act="settings">Settings and backup</button></div>`
},
progress(){
  const L=log(),thisWeek=L.filter(s=>s.ts>=weekStart()),list=metrics().filter(m=>m.pts.length)
  return`<div class="wrap body two"><section><h2>This week</h2><p class="soft" style="margin-bottom:12px">${fmtMin(minutes(thisWeek))} in ${thisWeek.length} session${thisWeek.length===1?'':'s'}</p>${weekBars()}</section><section><h2>Progress</h2>${list.length?metricPanel(list,metric):'<div class="empty"><b>Nothing measured yet</b><p>Lifts, the timed 60, quick-release throws, throws to second and hard line drives show up here once they’re logged.</p></div>'}</section><section><h2>Log</h2>${L.length?`<ul class="hist">${L.slice().reverse().slice(0,shown).map(s=>`<li><div>${esc(title(s.c,s.s))}<small>${fmtDay(s.ts)}${s.min?` · ${s.min} min`:''}${s.cue?' · '+esc(s.cue):''}</small></div><button data-act="del" data-k="${s.k}" aria-label="Delete ${esc(title(s.c,s.s))}, ${fmtDay(s.ts)}">Delete</button></li>`).join('')}</ul>${L.length>shown?'<button class="alt" data-act="more">Show more</button>':''}`:'<p class="soft">Finished cards are listed here.</p>'}</section></div>`
}}
const weekBars=()=>`<ul class="wk">${STACK.map(c=>{const n=week(c).length;return`<li><span>${CARDS[c].name.split(' ')[0]}</span><span class="pips">${Array.from({length:Math.max(goal(c),n)},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span><span>${n} of ${goal(c)}</span></li>`}).join('')}</ul>`
let picked='',pickedSide='',extra=false
const startedSide=c=>Object.keys(CARDS[c].sides).find(s=>drafts[c+s])
let metric=read('gt-metric',''),shown=20
function drawChart(){
  const list=metrics().filter(m=>m.pts.length)
  if($('#chart'))chart($('#chart'),list.find(m=>m.id===metric)||list[0])
}
const viewName=()=>VIEWS[location.hash.slice(1)]?location.hash.slice(1):'today'
function render(){
  const n=viewName()
  $('#view').innerHTML=VIEWS[n]()
  document.querySelectorAll('nav a').forEach(a=>a.hash==='#'+n?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'))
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
  ${o.cue?`<label class="cue" for="cue">Today’s cue<input id="cue" value="${esc(play.cue)}" maxlength="120" placeholder="${esc(lastCue?'Last time: '+lastCue:'One thing to think about')}"></label>`:''}
  ${o.list?readList():`<div class="paper">${stepRows(c,s)}</div>`}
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
  if(x.sets)h+=`<div class="boxes">${Array.from({length:x.sets},(_,i)=>`<button data-act="box" data-i="${i}" aria-pressed="${!!d.sets?.[i]}" aria-label="Set ${i+1}">${i+1}</button>`).join('')}</div>`
  const list=exercises(x)
  if(x.items)h+=`<div>${list.map(e=>checkRow('item',e,!!d.items?.[e.id],e.d)).join('')}</div>`
  if(x.pick)h+=`<div>${list.map(e=>checkRow('pick',e,!!d.pick?.includes(e.id),'10 swings')).join('')}</div>`
  if(x.items||x.pick)h+='<button class="alt" data-act="addexercise">Add a drill</button>'
  if(x.counts)h+=x.counts.map(q=>counter(x,q)).join('')
  if(x.num){const e=entries(x.id).map(e=>e.num).filter(Number.isFinite);h+=`<label class="cue" for="num">${x.num}<input id="num" inputmode="decimal" value="${d.num??''}" placeholder="0.00" style="font-size:34px;max-width:200px"></label><p class="soft">${e.length?`Best ${Math.min(...e)} s, last ${e.at(-1)} s`:'No time logged yet'}</p>`}
  if(o.foot)h+=`<p class="soft">${o.foot}</p>`
  h+=`<button class="alt" data-act="note">${db['n-'+x.id]?'Edit drill note':'Add a drill note or video link'}</button>`
  if(tm?.rest)h+=restBar()
  $('#step').innerHTML=`<div>${h}</div>`
  paintTimer()
}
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

// ---------- Actions ----------
function saveSession(o){picked=pickedSide='';extra=false;const k='s-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);put(k,{ts:Date.now(),...o});return k}
function cardDialog(c,s=nextSide(c)){
  const o=CARDS[c],e=o.sides[s],both=!('' in o.sides)
  dialog(`<h2>${title(c,s)}</h2><p class="soft">${e.focus||o.about}</p>${both?`<div class="chips" style="margin-top:12px">${Object.keys(o.sides).map(v=>`<button data-act="card" data-c="${c}" data-s="${v}" aria-pressed="${v===s}">Side ${v}${v===nextSide(c)?', next up':''}</button>`).join('')}</div>`:''}${stepRows(c,s,true)}${o.foot?`<p class="soft" style="margin-top:10px">${o.foot}</p>`:''}
  <div class="stk"><button class="go" data-act="start" data-c="${c}" data-s="${s}">${startLabel(c,s)}</button><button class="quiet" data-act="mark" data-c="${c}" data-s="${s}">Already did it</button><button class="alt" data-act="close">Close</button></div>`)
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
  start:b=>play?openStep(+b.i):start(b.c,b.s||'',CARDS[b.c].list?undefined:b.i),
  mark:b=>askMinutes(title(b.c,b.s),min=>{
    const id=b.c+(b.s||''),k=saveSession({c:b.c,s:b.s||'',min,data:doneData(drafts[id]?.data||{})})
    delete drafts[id];saveDraft();render()
    toast(title(b.c,b.s)+' logged.',()=>{put(k,null);render()})
  }),
  minutes:b=>{closeDialog();gotMinutes(+b.v||undefined)},
  pause:()=>{play.since?stopClock(play):play.since=Date.now();redraw()},
  choose:b=>{picked=b.c;pickedSide='';render()},
  side:b=>{picked=b.c;pickedSide=b.s;render()},
  extra:()=>{extra=true;pickedSide='';picked=deal()[0]||STACK[0];render()},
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
    if(min<1||min>120)askMinutes(title(play.c,play.s),finish)
    else finish(min)
  }
}
// Keep only what was done: checked sets, without the plan around them.
function doneData(data){
  const out={}
  for(const[id,d]of Object.entries(data))if(hasWork(d))
    out[id]=d.sets?.[0]&&typeof d.sets[0]==='object'?{...d,sets:d.sets.filter(q=>q.done).map(({w,r,warm})=>warm?{w,r,warm}:{w,r})}:d
  return out
}
function finish(min){
  stopClock(play)
  const p=play,data=doneData(p.data),wins=[]
  for(const x of steps()){
    const d=data[x.id]
    if(!d)continue
    if(x.num){const e=entries(x.id).map(e=>e.num).filter(Number.isFinite);if(d.num&&(!e.length||d.num<Math.min(...e)))wins.push(`${x.n} ${d.num} s`)}
    for(const[k,l]of x.counts||[]){const b=countBest(x.id,k);if(d.counts?.[k]>0&&(!b||d.counts[k]>b.best))wins.push(`${l} ${d.counts[k]}`)}
    if(x.lift?.hi&&topRange(x,d))wins.push(`${x.n}: add weight next time`)
  }
  const k=saveSession({c:p.c,s:p.s,min,cue:p.cue.trim(),data})
  delete drafts[p.c+p.s];saveDraft();location.hash='today';leave();scrollTo(0,0)
  toast(`${title(p.c,p.s)} finished.${wins.length?' New marks: '+wins.join('; ')+'.':''}`,()=>{put(k,null);drafts[p.c+p.s]=p;saveDraft();render()})
}
function openStep(i){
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
  if(e.target.id==='num'){const n=parseFloat(v.replace(',','.'));if(n>=4&&n<=20)D().num=n;else delete D().num;saveDraft()}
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

render()
runSync()
addEventListener('online',runSync)
navigator.serviceWorker?.register('sw.js')
navigator.storage?.persist?.()
