import{CARDS,CARDS_PER_DAY,STACK,countBest,dayKey,db,deal,entries,exercises,fmtDay,goal,lastLift,lastOf,log,metrics,movements,nextSide,onSync,put,read,runSync,setsText,title,todayLog,topRange,week,write}from'./db.js'
import{$,chart,closeDialog,dialog,esc,exerciseDialog,metricPanel,settingsPanel,sharedActions,toast}from'./ui.js'

const mmss=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s)

// ---------- Main views ----------
const stepRows=(c,s,full)=>`<ol class="rows">${movements(c,s).map((x,i)=>{
  const list=exercises(x),done=hasWork(drafts[c+s]?.data[x.id])
  return`<li><button data-act="start" data-c="${c}" data-s="${s}" data-i="${i}"><span class="num ${done?'on':''}">${done?'✓':i+1}</span><span>${esc(x.n)}</span><span class="dose">${esc(x.d||(x.items?list.length+' drills':''))}</span></button>${full&&list.length?`<p class="sub">${list.map(e=>esc(e.n+(e.d?' '+e.d:''))).join(' · ')}</p>`:''}</li>`
}).join('')}</ol>`
const tick=on=>`<span class="tick ${on?'on':''}" aria-hidden="true">${on?'✓':''}</span>`
const resumeLabel=(c,s,label)=>drafts[c+s]?'Resume':label

const VIEWS={
today(){
  const done=todayLog(),dealt=done.filter(x=>STACK.includes(x.c)),did=c=>done.some(x=>x.c===c)
  const c=picked||deal()[0],s=c&&nextSide(c)
  const finished=!c||dealt.length>=CARDS_PER_DAY&&!picked&&!extra
  const hour=new Date().getHours(),when=hour<12?'This morning':hour<17?'This afternoon':'This evening'
  const strip=!did('warmup')?['warmup','Warm up first']:done.some(x=>CARDS[x.c].recover)&&!did('recovery')?['recovery','Recovery, 5–8 min']:null
  return`<div class="top"><div class="wrap"><h1>gtrain</h1>
  ${strip?`<button class="strip" data-act="start" data-c="${strip[0]}" data-s="">${strip[1]}<span>Go</span></button>`:''}
  ${finished?`<article class="paper" style="margin-top:18px"><div class="head"><h2>Done for today</h2></div><p>${dealt.map(x=>title(x.c,x.s)).join(', ')}</p><button class="alt" data-act="extra">Pick another card</button></article>`
  :`<div class="pickcard" role="group" aria-label="Choose a card">${STACK.map(k=>`<button data-act="choose" data-c="${k}" aria-pressed="${k===c}">${CARDS[k].name.split(' ')[0]}${did(k)?' ✓':''}</button>`).join('')}</div>
  <article class="paper"><div class="head"><p class="soft">${when}</p><h2>${title(c,s)}</h2><p class="soft">${CARDS[c].sides[s].focus||CARDS[c].about}</p></div>${stepRows(c,s)}
  <div class="act"><button class="alt" data-act="mark" data-c="${c}" data-s="${s}">Done</button><button class="go" data-act="start" data-c="${c}" data-s="${s}">${resumeLabel(c,s,'Go')}</button></div></article>`}
  <p class="small">Arm pain? Stop and tell your coach.</p></div></div>`
},
cards(){
  return`<div class="wrap body"><section><h2>All cards</h2><div class="cards">${Object.entries(CARDS).map(([c,o])=>{const l=lastOf(c),s=nextSide(c);return`<button data-act="card" data-c="${c}"><b>${o.name}</b><span>${s?`Next: ${s}, ${o.sides[s].focus.toLowerCase()}`:o.about}</span><span class="soft">${l?'Last done '+fmtDay(l.ts):'Not done yet'}</span></button>`}).join('')}</div></section><button class="alt" data-act="settings">Settings and backup</button></div>`
},
progress(){
  const L=log(),list=metrics().filter(m=>m.pts.length)
  return`<div class="wrap body two"><section><h2>This week</h2>${weekBars()}</section><section><h2>Progress</h2>${list.length?metricPanel(list,metric):'<div class="empty"><b>Nothing measured yet</b><p>Lifts, the timed 60, quick-release throws, throws to second and hard line drives show up here once they’re logged.</p></div>'}</section><section><h2>Log</h2>${L.length?`<ul class="hist">${L.slice().reverse().slice(0,shown).map(s=>`<li><div>${esc(title(s.c,s.s))}<small>${fmtDay(s.ts)}${s.min?` · ${s.min} min`:''}${s.cue?' · '+esc(s.cue):''}</small></div><button data-act="del" data-k="${s.k}" aria-label="Delete ${esc(title(s.c,s.s))}, ${fmtDay(s.ts)}">Delete</button></li>`).join('')}</ul>${L.length>shown?'<button class="alt" data-act="more">Show more</button>':''}`:'<p class="soft">Finished cards are listed here.</p>'}</section></div>`
}}
const weekBars=()=>`<ul class="wk">${STACK.map(c=>{const n=week(c).length;return`<li><span>${CARDS[c].name.split(' ')[0]}</span><span class="pips">${Array.from({length:Math.max(goal(c),n)},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</span><span>${n} of ${goal(c)}</span></li>`}).join('')}</ul>`
let picked='',extra=false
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
  play=drafts[c+s]??={c,s,i:0,start:Date.now(),cue:'',data:{},auto:!!CARDS[c].auto}
  if(i!==undefined)play.i=+i
  play.i=Math.min(play.i,steps().length-1)
  saveDraft();tm=null
  closeDialog();$('#toast').hidden=true;$('#play').hidden=false;$('#app').inert=true
  navigator.wakeLock?.request('screen').then(w=>wake=w).catch(()=>{})
  renderPlay()
}
function leave(){
  play=null;tm=null;wake?.release();wake=null
  $('#play').hidden=true;$('#app').inert=false;render()
}
const hasWork=d=>d&&(d.done||d.num||Object.keys(d.items||{}).length||d.sets?.some(Boolean)||d.pick?.length||Object.keys(d.counts||{}).length)
// First drill not finished yet, looking forward from the current one and wrapping around. -1 if none.
function nextStep(){
  const n=steps().length,ahead=Array.from({length:n-1},(_,k)=>(play.i+1+k)%n)
  return ahead.find(i=>!play.data[steps()[i].id]?.done)??-1
}
function renderPlay(){
  const st=steps(),x=st[play.i],o=CARDS[play.c]
  $('#play header').innerHTML=`<div><b>${title(play.c,play.s)}<small>Step ${play.i+1} of ${st.length}</small></b><button data-act="leave">Close</button><button data-act="finish">Done</button></div><div class="seg">${st.map((q,i)=>`<button data-act="jump" data-i="${i}" class="${i===play.i?'now':hasWork(play.data[q.id])?'on':''}" aria-label="Go to step ${i+1}, ${esc(q.n)}"><i></i></button>`).join('')}</div>`
  $('#play footer').innerHTML=`<div><button class="alt" data-act="jump" data-i="${play.i-1}" ${play.i?'':'disabled style="opacity:.35"'}>Back</button>${nextStep()>=0?`<button class="go" data-act="next">Next</button>`:'<button class="go" data-act="finish">Done</button>'}</div>`
  renderStep();$('#step').scrollTop=0
}
function initTimer(x){
  if(tm?.id===x.id)return
  tm=x.t?{id:x.id,rounds:x.r||[''],len:x.t,i:0,phase:'work',left:x.t,run:false}:null
}
function renderStep(){
  const x=steps()[play.i],d=D(),o=CARDS[play.c],note=db['n-'+x.id]?.v
  initTimer(x)
  let h=`<div><h2>${esc(x.n)}</h2><p><span class="dose">${esc(x.d||'')}</span></p>${x.note?`<p class="soft">${esc(x.note)}</p>`:''}</div>`
  if(o.cue)h=`<label class="cue" for="cue">Today’s cue<input id="cue" value="${esc(play.cue)}" maxlength="120" placeholder="${esc(log().filter(s=>s.c===play.c&&s.cue).at(-1)?.cue?'Last time: '+log().filter(s=>s.c===play.c&&s.cue).at(-1).cue:'One thing to think about')}"></label>`+h
  if(note)h+=`<p class="tip">${esc(note).replace(/https:\/\/[^\s&]+(?:&#38;[^\s&]+)*/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u.slice(8,48)}</a>`)}</p>`
  if(tm)h+=timerBox()
  if(x.lift)h+=liftBox(x,d)
  if(x.sets)h+=`<div class="boxes">${Array.from({length:x.sets},(_,i)=>`<button data-act="box" data-i="${i}" aria-pressed="${!!d.sets?.[i]}" aria-label="Set ${i+1}">${i+1}</button>`).join('')}</div>`
  const list=exercises(x)
  if(x.items)h+=`<div>${list.map(e=>checkRow('item',e,!!d.items?.[e.id],e.d)).join('')}</div>`
  if(x.pick)h+=`<div>${list.map(e=>checkRow('pick',e,!!d.pick?.includes(e.id),'10 swings')).join('')}</div>`
  if(x.items||x.pick)h+='<button class="alt" data-act="addexercise">Add a drill</button>'
  if(x.counts)h+=x.counts.map(([k,l,max])=>{const b=countBest(x.id,k);return`<div class="count"><div><b>${l}</b><p class="soft">${b?`Last ${b.last}, best ${b.best}`:'First one sets the mark'}</p></div><div class="stepper"><button data-act="count" data-k="${k}" data-d="-1" data-m="${max}" aria-label="One fewer">−</button><output>${d.counts?.[k]??'–'}</output><button data-act="count" data-k="${k}" data-d="1" data-m="${max}" aria-label="One more">+</button></div></div>`}).join('')
  if(x.num){const e=entries(x.id).map(e=>e.num).filter(Number.isFinite);h+=`<label class="cue" for="num">${x.num}<input id="num" inputmode="decimal" value="${d.num??''}" placeholder="0.00" style="font-size:34px;max-width:200px"></label><p class="soft">${e.length?`Best ${Math.min(...e)} s, last ${e.at(-1)} s`:'No time logged yet'}</p>`}
  if(o.foot)h+=`<p class="soft">${o.foot}</p>`
  h+=`<button class="alt" data-act="note">${note?'Edit drill note':'Add a drill note or video link'}</button>`
  $('#step').innerHTML=`<div>${h}</div>`
  paintTimer()
}
const checkRow=(act,e,on,dose)=>`<div class="checkrow"><button class="check" data-act="${act}" data-id="${e.id}" aria-pressed="${on}">${tick(on)}<span class="n">${esc(e.n)}</span>${dose?`<span class="dose">${esc(dose)}</span>`:''}</button>${video(e)}</div>`
const video=e=>e?.url?`<a class="video" href="${esc(e.url)}" target="_blank" rel="noopener">Video</a>`:''
function liftBox(x,d){
  const L=x.lift,list=exercises(x),before=entries(x.id).at(-1)?.v
  d.v??=(list.find(e=>e.id===before)||list[0])?.id||''
  const chosen=exercises(x,true).find(e=>e.id===d.v),last=lastLift(x.id,d.v)
  d.w??=last?.w??null
  d.sets??=[]
  const reps=L.lo?[L.lo-1,...Array.from({length:L.hi-L.lo+1},(_,i)=>L.lo+i)]:[1]
  const advice=last&&(topRange(x,last)?'Top of the range on every set. Add weight.':L.lo?`Get every set to ${L.hi} before adding weight.`:'')
  return`<div class="cue"><label for="ex">Exercise</label><div class="choose"><select id="ex">${chosen?'':'<option value="">Choose one</option>'}${(chosen?.hidden?[chosen,...list]:list).map(e=>`<option value="${e.id}" ${e.id===d.v?'selected':''}>${esc(e.n)}</option>`).join('')}<option value="+">Add new exercise…</option></select>${video(chosen)}</div></div>
  <div class="tip">${last?`<b>Last time: ${setsText(last.sets,L)}</b>${advice?'<br>'+advice:''}`:'First time logging this one.'}</div>
  <div class="count"><label for="wt"><b>Weight, lb</b><span class="soft"><br>Blank for bodyweight</span></label><div class="stepper"><button data-act="wt" data-d="-5" aria-label="5 pounds less">−</button><input id="wt" inputmode="decimal" value="${d.w??''}"><button data-act="wt" data-d="5" aria-label="5 pounds more">+</button></div></div>
  <div><p class="soft">${L.lo?'Tap the reps you got.':'Tap when done.'}</p>${Array.from({length:L.sets},(_,i)=>`<div class="set"><b>Set ${i+1}</b><div class="chips">${reps.map(q=>`<button data-act="rep" data-i="${i}" data-r="${q}" aria-pressed="${d.sets[i]?.r===q}">${!L.lo?'Done':q<L.lo?'Under '+L.lo:q}</button>`).join('')}</div></div>`).join('')}</div>`
}
function chooseExercise(v){
  const x=steps()[play.i],p=play,old=D()
  p.data[x.id]={v};redraw()
  if(old.sets?.some(Boolean))toast('Exercise changed, so the sets were cleared.',()=>{p.data[x.id]=old;if(play)redraw()})
}

// ---------- Timer ----------
const timerBox=()=>`<div class="timer" id="timer"><p class="lab"></p><output aria-live="off"></output><div class="btns">${tm.rest?'<button data-act="tstop">Skip rest</button>':'<button data-act="tgo"></button><button data-act="treset">Reset</button>'}</div>${CARDS[play.c].auto?`<button data-act="auto" aria-pressed="${play.auto}">Hands-free: ${play.auto?'on, rolls to the next drill':'off'}</button>`:''}<div class="fillbar"></div></div>`
function paintTimer(){
  const b=$('#timer')
  if(!b||!tm)return
  const s=Math.ceil(tm.left)
  b.className='timer'+(tm.phase==='ready'?' ready':tm.run?' run':'')
  b.querySelector('output').textContent=mmss(s)
  const name=tm.rounds[tm.i]
  b.querySelector('.lab').textContent=tm.rest?'Rest 2–3 min':tm.phase==='done'?'Done':tm.phase==='ready'?'Get set'+(name?': '+name:''):name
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
  if(tm.rest){tm=null;renderStep();return}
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
function saveSession(o){picked='';extra=false;const k='s-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);put(k,{ts:Date.now(),...o});return k}
function cardDialog(c,s=nextSide(c)){
  const o=CARDS[c],e=o.sides[s],both=!('' in o.sides)
  dialog(`<h2>${title(c,s)}</h2><p class="soft">${e.focus||o.about}</p>${both?`<div class="chips" style="margin-top:12px">${['A','B'].map(v=>`<button data-act="card" data-c="${c}" data-s="${v}" aria-pressed="${v===s}">Side ${v}${v===nextSide(c)?', next up':''}</button>`).join('')}</div>`:''}${stepRows(c,s,true)}${o.foot?`<p class="soft" style="margin-top:10px">${o.foot}</p>`:''}
  <div class="stk"><button class="go" data-act="start" data-c="${c}" data-s="${s}">${resumeLabel(c,s,'Go')}</button><button class="alt" data-act="mark" data-c="${c}" data-s="${s}">Done, back of the stack</button><button class="alt" data-act="close">Close</button></div>`)
}
const settings=()=>dialog(`<h2>Settings</h2><div class="stk">${settingsPanel()}<a class="alt" href="admin/">Open the admin site</a><button class="alt" data-act="close">Close</button></div>`)
const ACT={
  ...sharedActions(()=>{settings();render()}),
  settings,leave,
  card:b=>cardDialog(b.c,b.s),
  start:b=>start(b.c,b.s||'',b.i),
  mark:b=>{const side=b.s||'',k=saveSession({c:b.c,s:side,data:drafts[b.c+side]?.data||{}});delete drafts[b.c+side];saveDraft();closeDialog();render();toast(title(b.c,b.s)+' logged.',()=>{put(k,null);render()})},
  choose:b=>{picked=b.c;render()},
  extra:()=>{extra=true;picked=deal()[0]||STACK[0];render()},
  more:()=>{shown+=40;render()},
  del:b=>{const v=db[b.k];put(b.k,null);render();toast('Deleted.',()=>{put(b.k,v);render()})},
  jump:b=>{const i=+b.i;if(i<0||i>=steps().length)return;play.i=i;tm=null;saveDraft();renderPlay()},
  next:()=>{D().done=1;ACT.jump({i:nextStep()})},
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
  count:b=>{const c=D().counts??={};c[b.k]=Math.min(+b.m,Math.max(0,(c[b.k]??0)+ +b.d));redraw()},
  wt:b=>{const d=D();d.w=Math.max(0,(d.w||0)+ +b.d)||null;redraw()},
  rep:b=>{
    const d=D(),x=steps()[play.i],r=+b.r,same=d.sets[b.i]?.r===r,fresh=!d.sets[b.i]
    d.sets[b.i]=same?null:{w:d.w,r}
    if(x.lift.rest&&fresh&&+b.i<x.lift.sets-1){tm={id:x.id,rest:1,rounds:[''],len:150,i:0};setPhase('work',150)}
    redraw()
  },
  tgo:()=>{if(tm.phase==='done'){tm.i=0;setPhase('ready',5)}else if(tm.run)tm.run=false;else if(tm.left===tm.len&&tm.i===0&&tm.len<=60)setPhase('ready',5);else setPhase(tm.phase,tm.left);paintTimer()},
  treset:()=>{tm=null;renderStep()},
  tstop:()=>{tm=null;renderStep()},
  auto:()=>{play.auto=!play.auto;redraw()},
  note:()=>{const x=steps()[play.i];dialog(`<h2>${esc(x.n)}</h2><div class="stk"><label class="cue" for="notetext">Coaching note or https:// video link<textarea id="notetext" rows="5" maxlength="2000">${esc(db['n-'+x.id]?.v||'')}</textarea></label><button class="go" data-act="savenote">Save note</button><button class="alt" data-act="close">Cancel</button></div>`)},
  savenote:()=>{const v=$('#notetext').value.trim();put('n-'+steps()[play.i].id,v?{v}:null);closeDialog();renderStep()},
  finish:()=>{
    const p=play,data={},wins=[]
    for(const x of steps()){
      const d=p.data[x.id]
      if(!hasWork(d))continue
      data[x.id]=d
      if(x.num){const e=entries(x.id).map(e=>e.num).filter(Number.isFinite);if(d.num&&(!e.length||d.num<Math.min(...e)))wins.push(`${x.n} ${d.num} s`)}
      for(const[k,l]of x.counts||[]){const b=countBest(x.id,k);if(d.counts?.[k]>0&&(!b||d.counts[k]>b.best))wins.push(`${l} ${d.counts[k]}`)}
      if(x.lift?.hi&&topRange(x,d))wins.push(`${x.n}: add weight next time`)
    }
    const k=saveSession({c:p.c,s:p.s,min:Math.min(240,Math.max(1,Math.round((Date.now()-p.start)/60000))),cue:p.cue.trim(),data})
    delete drafts[p.c+p.s];saveDraft();location.hash='today';leave();scrollTo(0,0)
    toast(`${title(p.c,p.s)} done, back of the stack.${wins.length?' New marks: '+wins.join('; ')+'.':''}`,()=>{put(k,null);drafts[p.c+p.s]=p;saveDraft();render()})
  }
}
function redraw(){saveDraft();const t=$('#step').scrollTop;renderStep();$('#step').scrollTop=t}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-act]')
  if(!b||b.disabled)return
  try{ac??=new AudioContext();ac.resume()}catch{}
  ACT[b.dataset.act](b.dataset)
})
document.addEventListener('input',e=>{
  const v=e.target.value
  if(e.target.id==='cue'){play.cue=v;saveDraft()}
  if(e.target.id==='wt'){const n=parseFloat(v);D().w=n>0&&n<2000?n:null;saveDraft()}
  if(e.target.id==='num'){const n=parseFloat(v.replace(',','.'));if(n>=4&&n<=20)D().num=n;else delete D().num;saveDraft()}
})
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
