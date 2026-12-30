// A workout in progress: one page, one card per movement, one button at the bottom.
import{CARDS,armCheckDue,armFeel,countBest,dayKey,db,easingIn,entries,exercises,fmtDay,goal,inWeek,lastLift,log,movements,put,read,saveArm,setsText,tally,title,topRange,working,write}from'./db.js'
import{VIDEOS}from'./cards.js'
import{$,closeDialog,dialog,esc,exerciseDialog,noteDialog,noteText,toast}from'./ui.js'
import{icon}from'./art.js'

// Unfinished workouts are kept per card and version until the day ends.
// One being filled in for an earlier day has a date and no clock.
export const drafts=read('gt-drafts',{})
for(const k in drafts)if(!CARDS[drafts[k].c]?.sides[drafts[k].s]||dayKey(new Date(drafts[k].start))!==dayKey())delete drafts[k]
const saveDraft=()=>write('gt-drafts',drafts)
const draftKey=(c,s,date)=>c+s+(date?'@'+date:'')
export const RANGE={throwing:'5–7',hitting:'5–7'}

let play=null,wake=null,onLeave=()=>{},onHold=()=>{},onSaved=()=>{}
export const playing=()=>!!play
export const connect=(leaving,hold,saved)=>{onLeave=leaving;onHold=hold;onSaved=saved}
const steps=()=>movements(play.c,play.s)
const move=n=>{const x=steps()[n];return{x,d:play.data[x.id]??={}}}
const keepAwake=()=>navigator.wakeLock?.request('screen').then(w=>wake=w).catch(()=>{})
export function start(c,s,i,date){
  const key=draftKey(c,s,date)
  for(const k in drafts)if(k!==key)stopClock(drafts[k])
  play=drafts[key]??={c,s,date,i:0,start:Date.now(),elapsed:0,since:null,cue:'',data:{},auto:!!CARDS[c].auto}
  if(!date)play.since??=Date.now()
  tm=null
  play.i=i!==undefined?+i:Math.max(0,steps().findIndex((_,n)=>pending(n)))
  saveDraft();closeDialog()
  $('#toast').hidden=true;$('#play').hidden=false;$('#app').inert=true
  keepAwake();render();toCurrent(true)
}
function leave(){
  stopCall();play=null;tm=null;wake?.release();wake=null
  $('#play').hidden=true;$('#app').inert=false;onLeave()
}

// ---------- Clock: runs from Start to Finish, phone locked or not. Only Pause, or starting another workout, stops it ----------
const elapsed=p=>p.elapsed+(p.since?Date.now()-p.since:0)
function stopClock(p){p.elapsed=elapsed(p);p.since=null}
const clockText=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
const paintClock=()=>{if(play&&!play.date)$('#clock').textContent=clockText(Math.floor(elapsed(play)/1000))}
setInterval(paintClock,1000)

// ---------- What is left ----------
export const hasWork=d=>d&&(d.done||d.num||Object.keys(d.items||{}).length||d.sets?.some(q=>q===true||q?.done)||d.pick?.length||Object.keys(d.counts||{}).length)
const repsLeft=(x,d)=>Array.from({length:x.sets||0},(_,i)=>!!d.sets?.[i]).indexOf(false)
// The bottom button for a movement, or null when it is finished.
function pending(n){
  const{x,d}=move(n)
  if(d.done)return null
  if(x.lift){
    const i=d.sets?d.sets.findIndex(q=>!q.done):0
    return i<0?null:{act:'log',i,label:'Log '+(d.sets?.[i].warm?'warm-up':'set')}
  }
  if(x.sets&&repsLeft(x,d)>=0){
    const i=repsLeft(x,d)
    return x.call?{act:'call',label:calling?'Stop':x.call==='cones'?'Start the calls':'Call rep '+(i+1)}:{act:'box',i,label:(/rep/.test(x.d)?'Rep ':'Set ')+(i+1)+' done'}
  }
  if(x.sets&&!x.num&&!x.counts)return null
  if(x.t&&!d.timed)return{act:'timer',label:tm?.id===x.id&&tm.run?'Pause':tm?.id===x.id&&tm.left<tm.len?'Resume':'Start timer'}
  return{act:'next',label:'Next'}
}
// The next unfinished movement after the current one, wrapping around. -1 if none.
function nextOpen(){
  const n=steps().length
  return Array.from({length:n},(_,k)=>(play.i+1+k)%n).find(i=>pending(i))??-1
}
function advance(){
  if(pending(play.i))return
  const to=nextOpen()
  if(to>=0){play.i=to;return true}
}

// ---------- The page ----------
function render(){
  const{c,s}=play,o=CARDS[c],lastCue=log().filter(q=>q.c===c&&q.cue).at(-1)?.cue
  $('#play header').innerHTML=`<div><button data-act="leave">‹ Home</button>${play.date?`<div class="clock"><b>${fmtDate(play.date)}</b><small>${title(c,s)}</small></div>`:`<button class="clock" data-act="pause" aria-label="${play.since?'Pause':'Resume'} the clock"><b id="clock"></b><small>${play.since?title(c,s):'Paused'}</small></button>`}<button data-act="finish">Finish</button></div>`
  $('#step').innerHTML=`<div>${easingIn(c)?`<p class="tip">${easingIn(c)}</p>`:''}
  ${o.cue?`<label class="cue" for="cue">Today’s cue<input id="cue" value="${esc(play.cue)}" maxlength="120" placeholder="${esc(lastCue?'Last time: '+lastCue:'One thing to think about')}"></label>`:''}
  ${o.list?readList():steps().map((_,n)=>card(n)).join('')}
  ${o.foot?`<p class="soft center">${o.foot}</p>`:''}<button class="quiet" data-act="discard">Cancel this workout</button></div>`
  renderDock();paintClock();paintTimer()
}
function renderDock(){
  const list=CARDS[play.c].list,p=list?null:pending(play.i),more=!list&&nextOpen()>=0
  const main=p?`<button class="go" data-act="${p.act}" data-n="${play.i}" data-i="${p.i??''}">${p.label}</button>`:`<button class="go" data-act="finish">Finish workout</button>`
  $('#play footer').innerHTML=`${tm?.rest?'<div class="rest" id="rest"><output></output><button data-act="morerest">+30 s</button><button data-act="skiprest">Skip</button><i></i></div>':''}<div class="dock">${main}${p&&p.act!=='next'&&more?'<button class="alt" data-act="next">Next</button>':''}</div>`
}
function redraw(){saveDraft();const t=$('#step').scrollTop;render();$('#step').scrollTop=t}
function toCurrent(jump){
  const box=$('#step'),el=$('#m-'+play.i)
  if(!el||play.i===0){box.scrollTo({top:0});return}
  box.scrollTo({top:el.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop-12,behavior:jump||matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'})
}
function go(n){play.i=n;stopCall();redraw();toCurrent()}
function after(){const moved=advance();redraw();if(moved||hidden())toCurrent()}
function hidden(){
  const c=$('#m-'+play.i)?.getBoundingClientRect(),b=$('#step').getBoundingClientRect()
  return c&&(c.top>b.top+b.height*.6||c.bottom<b.top+60)
}

const readList=()=>steps().map(x=>{
  const list=exercises(x),row=(n,d)=>`<li><span>${esc(n)}</span><span class="dose">${esc(d||'')}</span></li>`
  return`${list.length?`<h3 class="group">${esc(x.n)}</h3>`:''}<ul class="read">${list.length?list.map(e=>row(e.n,e.d)).join(''):row(x.n,x.d)}</ul>${noteText(x)}`
}).join('')+steps().flatMap(x=>(x.counts||[]).map(q=>counter(x,q))).join('')

function card(n){
  const{x,d}=move(n),now=n===play.i,list=exercises(x)
  if(x.lift)planLift(x,d)
  const lift=x.lift&&exercises(x,true).find(e=>e.id===d.v),finished=!pending(n)
  let body=''
  if(x.lift)body=liftRows(x,d,n)
  else{
    if(x.note||video(x))body+=`<p class="why">${esc(x.note||'')} ${video(x)}</p>`
    if(x.t)body+=timerBox(x,n)
    if(x.call==='cones')body+=coneSteps(x.sets)
    if(x.call)body+=`<div class="caller" id="call-${n}">${CALL_IDLE[x.call]}</div>`
    if(x.sets)body+=`<div class="boxes">${Array.from({length:x.sets},(_,i)=>`<button data-act="box" data-n="${n}" data-i="${i}" aria-pressed="${!!d.sets?.[i]}" aria-label="${i+1} of ${x.sets}">${i+1}</button>`).join('')}</div>`
    if(x.items)body+=list.map(e=>checkRow('item',n,e,!!d.items?.[e.id],e.d,x.n==='Ladder'?videoOrSearch(e,'agility ladder'):video(e))).join('')
    if(x.pick)body+=list.map(e=>checkRow('pick',n,e,!!d.pick?.includes(e.id),'10 swings',video(e))).join('')
    if(x.counts)body+=x.counts.map(q=>counter(x,q)).join('')
    if(x.num)body+=numberBox(x,d,n)
  }
  const tools=x.lift?`<div class="tools"><button data-act="addset" data-n="${n}">Add set</button><button data-act="addwarm" data-n="${n}">Warm-up</button><button data-act="swap" data-n="${n}">Swap</button></div>`:''
  return`<section class="card ${now?'now':''} ${finished?'finished':''}" id="m-${n}"><div class="cardhead"><button data-act="open" data-n="${n}"><h2>${esc(lift?lift.n:x.n)}</h2><small>${lift?esc(x.n)+', ':''}${esc(x.d||'')}</small></button>${finished?`<i class="did">${icon('check')}</i>`:''}<button class="dots" data-act="menu" data-n="${n}" aria-label="More for ${esc(x.n)}">⋯</button></div>${noteText(x)}${body}${now?tools:''}</section>`
}
function menu(n){
  const{x,d}=move(n)
  dialog(`<h2>${esc(x.n)}</h2><div class="stk">${x.lift?`<p class="soft">Tap a set’s number to switch it between a warm-up (W) and a working set. Warm-ups don’t count toward adding weight.</p><button class="alt" data-act="swap" data-n="${n}">Swap the exercise</button><button class="alt" data-act="logall" data-n="${n}">Check off every set</button>${d.sets.length>1?`<button class="alt" data-act="dropset" data-n="${n}">Remove the last set</button>`:''}`:''}${x.items||x.pick?`<button class="alt" data-act="addexercise" data-n="${n}">Add a drill</button>`:''}<button class="alt" data-act="note" data-n="${n}">${db['n-'+x.id]?'Edit the note':'Add a note or video link'}</button><button class="quiet" data-act="close">Close</button></div>`)
}
const videoLink=(url,label)=>`<a class="video" href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`
const video=e=>e.url?videoLink(e.url,'Video'):VIDEOS[e.n]?videoLink('https://youtu.be/'+VIDEOS[e.n],'Video'):''
// Lifts and ladder patterns without a picked video get a YouTube search instead.
const videoOrSearch=(e,kind)=>video(e)||videoLink('https://www.youtube.com/results?search_query='+encodeURIComponent(`how to ${e.n} ${kind}`),'Find a video')
const checkRow=(act,n,e,on,dose,link)=>`<div class="checkrow"><button class="check" data-act="${act}" data-n="${n}" data-id="${e.id}" aria-pressed="${on}"><span class="tick ${on?'on':''}" aria-hidden="true">${on?'✓':''}</span><span class="n">${esc(e.n)}</span>${dose?`<span class="dose">${esc(dose)}</span>`:''}</button>${link}</div>`
function counter(x,[k,label,max]){
  const b=countBest(x.id,k),attrs=`data-act="count" data-id="${x.id}" data-k="${k}" data-m="${max}"`
  return`<div class="count"><div><b>${label}</b><p class="soft">${b?`Last ${b.last}, best ${b.best}`:'Optional. First one sets the mark'}</p></div><div class="stepper"><button ${attrs} data-d="-1" aria-label="One fewer">−</button><output>${play.data[x.id]?.counts?.[k]??'–'}</output><button ${attrs} data-d="1" aria-label="One more">+</button></div></div>`
}
const numbers=id=>entries(id).map(e=>e.num).filter(Number.isFinite)
const bestOf=(m,list)=>(m.low?Math.min:Math.max)(...list)
function numberBox(x,d,n){
  const m=x.num,before=numbers(x.id)
  return`<div class="count"><label for="num-${n}"><b>${m.label}</b><p class="soft">${before.length?`Best ${bestOf(m,before)}, last ${before.at(-1)}`:'Optional. First one sets the mark'}</p></label><input class="number" id="num-${n}" data-num="${n}" inputmode="decimal" value="${d.num??''}" placeholder="–"></div>`
}

// ---------- Lifts ----------
export const usual=x=>{const list=exercises(x),before=entries(x.id).at(-1)?.v;return list.find(e=>e.id===before)||list[0]}
// Start from last time's sets. Once every set reached the top of the range, go up 5 lb and back to the bottom.
const STEP_UP=5
function planLift(x,d){
  d.v??=usual(x)?.id||''
  if(d.sets)return
  const L=x.lift,last=lastLift(x.id,d.v),up=last&&topRange(x,last),had=working(last?.sets)
  const warm=(last?.sets||[]).filter(q=>q?.warm).map(({w,r})=>({w,r,warm:true}))
  d.sets=[...warm,...Array.from({length:L.sets},(_,i)=>{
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
function liftRows(x,d,n){
  const L=x.lift,last=lastLift(x.id,d.v),up=last&&topRange(x,last)&&last.sets.some(q=>q.w),chosen=exercises(x,true).find(e=>e.id===d.v)
  let k=0
  return`<p class="why">${x.note?esc(x.note)+' ':''}${last?`Last time ${setsText(working(last.sets),L)}.${up?` Every set hit the top, so this is up ${STEP_UP} lb.`:''}`:'First time logging this one.'} ${videoOrSearch(chosen,'exercise')}</p>
  <div class="set head ${L.lo?'':'noreps'}"><span>Set</span><span>lb</span>${L.lo?'<span>Reps</span>':''}<span></span></div>
  ${d.sets.map((q,i)=>`<div class="set ${q.done?'done':''} ${q.warm?'warm':''} ${L.lo?'':'noreps'}"><button class="setno" data-act="warm" data-n="${n}" data-i="${i}" aria-pressed="${!!q.warm}" aria-label="${q.warm?'Warm-up set. Make it a working set':`Working set ${k+1}. Make it a warm-up`}">${q.warm?'W':++k}</button>
    <input id="w-${n}-${i}" data-n="${n}" data-set="${i}" data-f="w" inputmode="decimal" placeholder="BW" value="${q.w??''}" aria-label="Set ${i+1} weight, blank for bodyweight">
    ${L.lo?`<input id="r-${n}-${i}" data-n="${n}" data-set="${i}" data-f="r" inputmode="numeric" value="${q.r??''}" aria-label="Set ${i+1} reps">`:''}
    <button class="tickset" data-act="log" data-n="${n}" data-i="${i}" aria-pressed="${!!q.done}" aria-label="Set ${i+1} done">${icon('check')}</button></div>`).join('')}`
}
function editSet(input){
  const n=+input.dataset.n,sets=move(n).d.sets,i=+input.dataset.set,f=input.dataset.f,v0=parseFloat(input.value.replace(',','.')),old=sets[i][f]
  const v=v0>0&&v0<2000?(f==='r'?Math.round(v0):v0):null
  // Carry a new weight down to the sets still to come that had the same one.
  const same=f==='w'?sets.map((_,j)=>j).filter(j=>j>i&&!sets[j].done&&!sets[j].warm===!sets[i].warm&&sets[j].w===old):[]
  sets[i][f]=v
  for(const j of same){sets[j].w=v;$(`#w-${n}-${j}`).value=v??''}
  saveDraft()
}
function swapSheet(n){
  const{x,d}=move(n)
  dialog(`<h2>${esc(x.n)}</h2><ul class="list flat">${exercises(x).map(e=>{const last=lastLift(x.id,e.id);return`<li><button data-act="choose" data-n="${n}" data-id="${e.id}"><span>${esc(e.n)}<small>${last?'Last time '+setsText(working(last.sets),x.lift):'Not done yet'}</small></span>${e.id===d.v?`<i class="did">${icon('check')}</i>`:''}</button></li>`}).join('')}</ul><div class="stk"><button class="alt" data-act="addexercise" data-n="${n}">Add a new exercise</button><button class="quiet" data-act="close">Close</button></div>`)
}
function choose(n,v){
  const p=play,{x,d:old}=move(n)
  if(old.v===v)return redraw()
  p.data[x.id]={v};play.i=n;redraw()
  if(old.sets?.some(q=>q.done))toast('Exercise changed, so the checked sets were cleared.',()=>{p.data[x.id]=old;if(play)redraw()})
}

// ---------- Timers: one for the movement being timed, or a rest ----------
let tm=null
const mmss=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s)
const newTimer=x=>({id:x.id,rounds:x.r||[''],len:x.t,i:0,phase:'work',left:x.t,run:false})
const setPhase=(phase,s)=>{tm.phase=phase;tm.left=s;tm.end=Date.now()+s*1000;tm.run=true}
const REST=150
const startRest=()=>{tm={rest:1,rounds:[''],len:REST,i:0};setPhase('work',REST)}
const timerBox=(x,n)=>`<div class="timer" id="timer-${n}" data-id="${x.id}"><p class="lab"></p><output aria-live="off">${mmss(x.t)}</output>${CARDS[play.c].auto?`<button data-act="auto" aria-pressed="${play.auto}">Hands-free ${play.auto?'on':'off'}</button>`:''}<i></i></div>`
function paintTimer(){
  if(!tm||!play)return
  const text=mmss(Math.ceil(tm.left))
  if(tm.rest){
    const box=$('#rest')
    if(box){box.querySelector('output').textContent='Rest '+text;box.querySelector('i').style.width=100*(1-tm.left/tm.len)+'%'}
    return
  }
  const box=$(`.timer[data-id="${tm.id}"]`)
  if(!box)return
  const name=tm.rounds[tm.i]
  box.className='timer'+(tm.phase==='ready'?' ready':tm.run?' run':'')
  box.querySelector('output').textContent=text
  box.querySelector('.lab').textContent=tm.phase==='ready'?'Get set'+(name?': '+name:''):name
  box.querySelector('i').style.width=100*(1-tm.left/(tm.phase==='ready'?5:tm.len))+'%'
}
let ac
function beep(f,ms){
  try{
    const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime
    o.frequency.value=f;g.gain.setValueAtTime(.35,t);g.gain.exponentialRampToValueAtTime(.001,t+ms/1000)
    o.connect(g).connect(ac.destination);o.start(t);o.stop(t+ms/1000)
  }catch{}
}
export function wakeAudio(){try{ac??=new AudioContext();ac.resume()}catch{}}
function timerTap(n){
  const{x}=move(n)
  if(tm?.id!==x.id)tm=newTimer(x)
  if(tm.run)tm.run=false
  else setPhase(tm.left===tm.len&&tm.i===0&&tm.len<=60?'ready':tm.phase,tm.left===tm.len&&tm.i===0&&tm.len<=60?5:tm.left)
  renderDock();paintTimer();if(hidden())toCurrent()
}
function phaseEnd(){
  if(tm.phase==='ready'){setPhase('work',tm.len);beep(1320,350);return}
  beep(660,900);navigator.vibrate?.([200,100,200])
  if(tm.i<tm.rounds.length-1){tm.i++;setPhase('ready',5);return}
  if(tm.rest){tm=null;renderDock();return}
  const x=steps().find(q=>q.id===tm.id),d=play.data[x.id]??={}
  d.timed=1;if(!x.counts)d.done=1
  tm=null;after()
  const next=steps()[play.i]
  if(play.auto&&next.t&&pending(play.i)){tm=newTimer(next);setPhase('ready',5);renderDock();paintTimer()}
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
const CALL_IDLE={go:'Get set, then react to the call',cones:'The number shows here'}
// Seen from above, facing the phone. The cone being called lights up.
const conePicture=()=>`<svg class="cones" viewBox="0 0 260 196" role="img" aria-label="Seen from above. You’re in the middle, facing the phone. Cone 1 is front left, 2 front right, 3 back right, 4 back left."><rect x="106" y="3" width="48" height="22" rx="5"/><text class="phone" x="130" y="18">Phone</text>${[[1,46,60],[2,214,60],[3,214,166],[4,46,166]].map(([n,x,y])=>`<path class="way" d="M130 108L${x} ${y}"/><g class="c${n}"><path d="M${x} ${y-28}l22 44h-44z"/><text x="${x}" y="${y+10}">${n}</text></g>`).join('')}<circle cx="130" cy="108" r="21"/><text class="you" x="130" y="113">You</text></svg>`
const coneSteps=reps=>`<ol class="steps"><li>Set 4 cones in a square around you, each 5 big steps from the middle.</li><li>Prop the phone up in front of you, sound on.</li><li>Tap Start and stand in the middle. When it calls a number, sprint to that cone, touch it and get back to the middle.</li><li>Rest until the next call. It calls all ${reps} for you.</li></ol>${conePicture()}`
const SET_MS=4000,WAIT_MS=[2000,5000]
let calling=null
const say=text=>{try{speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(text))}catch{}}
function stopCall(){clearTimeout(calling);calling=null}
function callRep(n){
  if(calling){stopCall();return redraw()}
  const{x,d}=move(n)
  if(x.call==='cones')return callCones(n)
  const show=(text,cls)=>{const b=$('#call-'+n);b.textContent=text;b.className='caller '+cls}
  play.i=n;redraw();toCurrent(true);show('Get set','set');say('Get set')
  calling=setTimeout(()=>{
    show('Wait for it','set')
    calling=setTimeout(()=>{
      const i=repsLeft(x,d)
      beep(1500,500)
      navigator.vibrate?.(300);show('Go!','now')
      if(i>=0)(d.sets??=[])[i]=true
      saveDraft()
      calling=setTimeout(()=>{calling=null;after()},4000)
    },WAIT_MS[0]+Math.random()*(WAIT_MS[1]-WAIT_MS[0]))
  },SET_MS)
  renderDock()
}
// One tap calls every rep, so he can stay out on the cones.
const CONES={first:8,back:5,rest:12}
function callCones(n,last){
  const wait=(s,then)=>calling=setTimeout(()=>$('#call-'+n)?then():stopCall(),s*1000)
  const show=(text,cls,cone)=>{const b=$('#call-'+n);b.textContent=text;b.className='caller '+cls;b.closest('.card').classList.add('calling');if(cone)b.closest('.card').querySelector('.c'+cone).classList.add('lit')}
  play.i=n;calling=1;redraw();toCurrent(true)
  show(last?'Back to the middle, then rest':'Go stand in the middle','set');say(last?'Back to the middle':'Stand in the middle')
  wait(last?CONES.rest:CONES.first,()=>{
    show('Get set','set');say('Get set')
    wait(2+Math.random()*3,()=>{
      // Never the same cone twice in a row.
      const cone=[1,2,3,4].filter(k=>k!==last)[Math.floor(Math.random()*(last?3:4))]
      beep(1500,300);say(String(cone));navigator.vibrate?.(300);show(cone,'now',cone);{const{x,d}=move(n),i=repsLeft(x,d);if(i>=0)(d.sets??=[])[i]=true;saveDraft()}
      wait(CONES.back,()=>{if(repsLeft(move(n).x,move(n).d)>=0)return callCones(n,cone);calling=null;say('Done');after()})
    })
  })
}

// ---------- Finishing ----------
// Keep only what was done: checked sets, without the plan around them.
function doneData(data){
  const out={}
  for(const[id,d]of Object.entries(data))if(hasWork(d))
    out[id]=d.sets?.[0]&&typeof d.sets[0]==='object'?{...d,sets:d.sets.filter(q=>q.done).map(({w,r,warm})=>warm?{w,r,warm}:{w,r})}:d
  return out
}
function newBests(c,s,data){
  const wins=[]
  for(const x of movements(c,s)){
    const d=data[x.id]
    if(!d)continue
    if(x.num&&d.num){const before=numbers(x.id);if(bestOf(x.num,[...before,d.num])===d.num&&!before.includes(d.num))wins.push(`${x.n}: ${d.num} ${x.num.unit}`)}
    for(const[k,l]of x.counts||[]){const b=countBest(x.id,k);if(d.counts?.[k]>0&&(!b||d.counts[k]>b.best))wins.push(`${l}: ${d.counts[k]}`)}
    if(x.lift){
      const top=q=>Math.max(0,...working(q.sets).map(o=>o.w||0)),before=Math.max(0,...entries(x.id,d.v).map(top)),now=top(d)
      if(before&&now>before)wins.push(`${exercises(x,true).find(e=>e.id===d.v)?.n||x.n}: ${now} lb, up from ${before}`)
      if(topRange(x,d))wins.push(`${x.n}: top of the range on every set, so more weight next time`)
    }
  }
  return wins
}
const FEELS=[['good','Good'],['tired','Tired'],['sore','Sore'],['pain','Pain']]
export const feelButtons=(act,on)=>`<div class="four">${FEELS.map(([v,l])=>`<button data-act="${act}" data-v="${v}" aria-pressed="${v===on}">${l}</button>`).join('')}</div>`
const fmtDate=date=>fmtDay(date+'T12:00')
let ending
// Ends the workout in progress.
function endSheet(){
  const{c,s,date}=play,ran=Math.round(elapsed(play)/60000)
  // Under a minute means it wasn't timed. Over two hours, it was probably left open.
  const timed=!date&&ran>=1&&ran<=120
  ending={c,s,date,live:true,timed,min:timed?ran:undefined,data:doneData(play.data)}
  drawEnd()
}
// Logs a workout already done: today, or on the date given.
export function pastSheet(c,s,date){
  ending={...(ending?.c===c&&!ending.live?ending:{}),c,s,date,live:false,timed:false}
  drawEnd()
}
function drawEnd(){
  const{c,s,date,live,min,timed,arm}=ending,sides=Object.keys(CARDS[c].sides),now=live&&!date
  dialog(`<h1>${live?'Workout done':title(c,s)}</h1><p class="soft">${[live&&title(c,s),date&&fmtDate(date)].filter(Boolean).join(', ')}</p>${live?summary():''}
  ${!live&&sides.length>1?`<section><h2>Which one?</h2><div class="chips">${sides.map(k=>`<button data-act="version" data-s="${k}" aria-pressed="${k===s}">${title(c,k)}</button>`).join('')}</div></section>`:''}
  ${timed?'':`<section><h2>How many minutes?</h2><div class="chips">${[5,10,15,20,30,45,60,90].map(m=>`<button data-act="minutes" data-v="${m}" aria-pressed="${m===min}">${m}</button>`).join('')}</div></section>`}
  ${CARDS[c].arm?`<section><h2>How ${now?'does your arm feel':'did your arm feel after'}?</h2>${feelButtons('feel',arm)}</section>`:''}
  <div class="stk"><button class="go" data-act="save" ${live&&CARDS[c].arm&&!arm?'disabled':''}>${live?'Done':'Save'}</button>${live||CARDS[c].list?'':'<button class="alt" data-act="details">Add weights and drills</button>'}<button class="quiet" data-act="close">${live?'Go back to this workout':'Cancel'}</button></div>`)
}
function summary(){
  const{c,s,date,min,data}=ending,sets=Object.values(data).flatMap(d=>d.sets||[]),lifted=sets.reduce((t,q)=>t+(q.w||0)*(q.r||1),0)
  const all=movements(c,s),did=all.filter(x=>data[x.id]).length,wins=date?[]:newBests(c,s,data)
  const facts=[...(min?[[min,min===1?'minute':'minutes']]:[]),...(CARDS[c].list||!did?[]:lifted?[[sets.length,'sets'],[lifted.toLocaleString(),'pounds lifted']]:[[`${did} of ${all.length}`,'drills']])]
  if(goal(c)&&!date)facts.push([`${tally(c,[...inWeek(log()),{c,s,ts:Date.now()}])} of ${RANGE[c]||goal(c)}`,'this week'])
  return`<div class="facts">${facts.slice(0,3).map(([n,l])=>`<div><b>${n}</b>${l}</div>`).join('')}</div>
  ${wins.length?`<section><h2>New marks</h2><ul class="wins">${wins.map(w=>`<li>${icon('check')}${esc(w)}</li>`).join('')}</ul></section>`:''}`
}
function save(){
  const{c,s,date,live,min,arm}=ending,past=date&&date!==dayKey()
  // Marking today's workout done also saves what was already checked off in it.
  const dk=draftKey(c,s,live||past?date:''),p=drafts[dk],k='s-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)
  if(p)stopClock(p)
  put(k,{ts:past?+new Date(date+'T'+new Date().toTimeString().slice(0,8)):Date.now(),c,s,min,arm,cue:p?.cue.trim()||'',data:doneData(p?.data||{})})
  delete drafts[dk];saveDraft();closeDialog();ending=null
  if(live){location.hash='today';leave();$('#view').scrollTop=0}else onLeave()
  if(date)return onSaved(date)
  toast(`${title(c,s)} saved.`,()=>{put(k,null);if(p){drafts[dk]=p;saveDraft()}onLeave()})
}

export const playerActions={
  leave,
  start:b=>{
    const begin=()=>start(b.c,b.s||'',CARDS[b.c].list?undefined:b.i,b.date)
    if(b.date||!CARDS[b.c].arm||!armCheckDue()||drafts[b.c+(b.s||'')])return begin()
    asked={card:b,begin}
    dialog(`<h2>How does your arm feel?</h2><p class="soft">You threw hard recently, and soreness can show up late.</p>${feelButtons('beforethrow')}<div class="stk"><button class="quiet" data-act="close">Cancel</button></div>`)
  },
  // A tired, sore or painful arm goes back to the card, which says what to do about it.
  beforethrow:b=>{saveArm(b.v);closeDialog();onLeave();armFeel()?onHold(asked.card):asked.begin()},
  mark:b=>pastSheet(b.c,b.s??Object.keys(CARDS[b.c].sides)[0],b.date),
  version:b=>{ending.s=b.s;drawEnd()},
  details:()=>start(ending.c,ending.s,undefined,ending.date||dayKey()),
  finish:endSheet,
  minutes:b=>{ending.min=+b.v;drawEnd()},
  feel:b=>{ending.arm=b.v;drawEnd()},
  save,
  pause:()=>{play.since?stopClock(play):play.since=Date.now();redraw()},
  discard:()=>{
    const p=play,k=draftKey(p.c,p.s,p.date)
    delete drafts[k];saveDraft();leave()
    toast('Workout canceled.',()=>{drafts[k]=p;saveDraft();onLeave()})
  },
  open:b=>go(+b.n),
  next:()=>{move(play.i).d.done=1;if(tm&&!tm.rest)tm=null;stopCall();after()},
  menu:b=>menu(+b.n),
  timer:b=>timerTap(+b.n),
  auto:()=>{play.auto=!play.auto;redraw()},
  call:b=>callRep(+b.n),
  skiprest:()=>{tm=null;renderDock()},
  morerest:()=>{tm.end+=30000;tm.len+=30},
  item:b=>{const q=move(b.n).d.items??={};q[b.id]?delete q[b.id]:q[b.id]=true;play.i=+b.n;redraw()},
  box:b=>{const{d}=move(b.n);d.sets??=[];d.sets[b.i]=!d.sets[b.i];play.i=+b.n;after()},
  pick:b=>{
    const p=move(b.n).d.pick??=[],i=p.indexOf(b.id)
    if(i>=0)p.splice(i,1)
    else if(b.id!=='swing-away'&&p.filter(q=>q!=='swing-away').length>=4)return toast('Four drills is the limit. Untick one first.')
    else p.push(b.id)
    play.i=+b.n;redraw()
  },
  count:b=>{const c=(play.data[b.id]??={}).counts??={};c[b.k]=Math.min(+b.m,Math.max(0,(c[b.k]??0)+ +b.d));redraw()},
  log:b=>{
    const{x,d}=move(b.n),q=d.sets[b.i]
    if(!q.done&&!q.r)return toast('Enter the reps first.')
    q.done=!q.done;play.i=+b.n
    if(x.lift.rest&&!q.warm&&q.done&&!play.date)startRest()
    after()
  },
  logall:b=>{
    const{d}=move(b.n)
    if(d.sets.some(q=>!q.r))return toast('Enter the reps for every set first.')
    d.sets.forEach(q=>q.done=true);play.i=+b.n;closeDialog();after()
  },
  addset:b=>{const{d}=move(b.n),{w,r}=d.sets.at(-1);d.sets.push({w,r});play.i=+b.n;redraw()},
  addwarm:b=>{const{x,d}=move(b.n);d.sets.splice(d.sets.filter(q=>q.warm).length,0,warmupSet(d.sets,x.lift));redraw()},
  dropset:b=>{move(b.n).d.sets.pop();closeDialog();redraw()},
  // Marking a planned set as a warm-up adds a working set, so the card's number of working sets still stands.
  warm:b=>{
    const{x,d}=move(b.n),q=d.sets[b.i]
    if(q.warm)delete q.warm
    else{
      q.warm=true
      if(working(d.sets).length<x.lift.sets)d.sets.push({w:d.sets.at(-1).w,r:d.sets.at(-1).r})
    }
    d.sets=[...d.sets.filter(o=>o.warm),...working(d.sets)]
    redraw()
  },
  swap:b=>swapSheet(+b.n),
  choose:b=>{closeDialog();choose(+b.n,b.id)},
  addexercise:b=>{const n=+b.n,{x}=move(n);exerciseDialog(x,null,id=>x.lift?choose(n,id):redraw())},
  note:b=>noteDialog(move(b.n).x,redraw)
}
let asked
export function playerInput(el){
  if(el.id==='cue'){play.cue=el.value;saveDraft()}
  if(el.dataset.set)editSet(el)
  if(el.dataset.num){
    const{x,d}=move(el.dataset.num),v=parseFloat(el.value.replace(',','.'))
    if(v>=x.num.min&&v<=x.num.max)d.num=v;else delete d.num
    saveDraft()
  }
}
document.addEventListener('focusin',e=>{if(e.target.dataset.set)e.target.select()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&play)keepAwake()})
