import{CARDS,CARDS_PER_DAY,STACK}from'./cards.js'
import{syncLog}from'./sync.js'

// ---------- Helpers ----------
const $=q=>document.querySelector(q)
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';')
const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
const mmss=s=>s>=60?Math.floor(s/60)+':'+String(s%60).padStart(2,'0'):String(s)
const fmtDay=ts=>new Date(ts).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
// A logged card may since have been removed from the deck.
const title=(c,s)=>(CARDS[c]?.name||esc(c))+(s?' '+esc(s):'')
const doses=st=>st.d||(st.items?st.items.length+' drills':'')

// ---------- Storage: one key-value map in localStorage ----------
// s-<id> session, n-<slug> drill note, season
const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{toast('Couldn’t save. Storage is full or blocked.')}}
const kv=read('td-kv',{})
function put(k,v){
  v===null?delete kv[k]:kv[k]=v
  sync.dirty[k]=(sync.dirty[k]||0)+1
  write('td-kv',kv);write('td-sync',sync)
  clearTimeout(syncTimer);syncTimer=setTimeout(runSync,3000)
}

// ---------- Optional sync to a private GitHub repo ----------
// sync: repo, token, sha of the last file seen, at, error, dirty {key: change count}
const sync=read('td-sync',{dirty:Object.fromEntries(Object.keys(kv).map(k=>[k,1]))})
let syncTimer,syncing=false
async function runSync(){
  if(!sync.token||syncing)return
  syncing=true
  const sent={...sync.dirty}
  try{
    const{kv:merged,sha}=await syncLog(sync,{...kv},sent,sync.sha)
    for(const k in sent)if(sync.dirty[k]===sent[k])delete sync.dirty[k]
    for(const k of new Set([...Object.keys(kv),...Object.keys(merged)]))
      if(!sync.dirty[k])k in merged?kv[k]=merged[k]:delete kv[k]
    Object.assign(sync,{sha,at:Date.now(),error:''})
    write('td-kv',kv)
  }catch(e){
    sync.error=e.status===401?'GitHub rejected the token. It may have expired.'
      :e.status===403||e.status===404?'The token can’t write to that repo. Check the repo name and the Contents permission.'
      :'Couldn’t reach GitHub. It will try again.'
  }
  syncing=false
  write('td-sync',sync)
  if(!play&&!$('#dlg').open)render()
}

// ---------- Deck rules, all derived from the log ----------
const log=()=>Object.entries(kv).filter(([k])=>k.startsWith('s-')).map(([k,v])=>({k,...v})).sort((a,b)=>a.ts-b.ts)
const lastOf=c=>log().filter(s=>s.c===c).at(-1)
const nextSide=c=>CARDS[c].sides['']?'':lastOf(c)?.s==='A'?'B':'A'
const season=()=>kv.season?.v||'off'
const goal=c=>CARDS[c].goal?.[season()]
const weekStart=()=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);return+d}
const week=c=>log().filter(s=>s.c===c&&s.ts>=weekStart())
const todayLog=()=>log().filter(s=>dayKey(new Date(s.ts))===dayKey())
// Deal the card whose next session is due earliest in the week: (done + 1) / goal.
// Ties go to the card done longest ago. No card comes up twice in a day.
function deal(){
  const today=todayLog().map(s=>s.c)
  const due=c=>(week(c).length+1)/goal(c)
  return STACK.filter(c=>!today.includes(c)).sort((a,b)=>due(a)-due(b)||(lastOf(a)?.ts||0)-(lastOf(b)?.ts||0))
}
const entries=(id,v)=>log().filter(s=>s.data?.[id]&&(v===undefined||(s.data[id].v||'')===v)).map(s=>({ts:s.ts,...s.data[id]}))
const lastLift=(id,v)=>entries(id,v).filter(e=>e.sets?.some(Boolean)).at(-1)
const topRange=(st,e)=>st.lift.hi&&Array.from({length:st.lift.sets},(_,i)=>e.sets[i]).every(x=>x&&x.r>=st.lift.hi)
const countBest=(id,k)=>{const a=entries(id).map(e=>e.counts?.[k]).filter(Number.isFinite);return a.length?{last:a.at(-1),best:Math.max(...a)}:null}

// ---------- Main views ----------
const stepRows=(c,s,full)=>`<ol class="rows">${CARDS[c].sides[s].steps.map((x,i)=>{
  const more=full&&(x.items||x.pick||x.lift?.v),done=hasWork(drafts[c+s]?.data[x.id])
  return`<li><button data-act="start" data-c="${c}" data-s="${s}" data-i="${i}"><span class="num">${done?'✓':i+1}</span><span>${esc(x.n)}</span><span class="dose">${esc(doses(x))}</span></button>${more?`<p class="sub">${more.map(q=>esc([].concat(q).join(' '))).join(' · ')}</p>`:''}</li>`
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
  return`<div class="top"><div class="wrap"><h1>Training deck</h1>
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
  const L=log(),ms=metrics()
  if(!ms.some(m=>m.id===metric))metric=ms[0]?.id
  const m=ms.find(m=>m.id===metric)
  let ch=`<div class="empty"><h2>Nothing measured yet</h2><p>Finish a card that keeps score and it shows up here: lifts, the timed 60, quick-release throws, throws to second and hard line drives.</p></div>`
  if(m){
    const v=m.pts.map(p=>p.v),best=(m.low?Math.min:Math.max)(...v)
    ch=`<label for="metric" class="soft">Show</label><select id="metric">${ms.map(x=>`<option value="${esc(x.id)}" ${x.id===metric?'selected':''}>${esc(x.name)}</option>`).join('')}</select>
    <div class="best"><div><b>${best}</b>Best${m.u?', '+m.u:''}</div><div><b>${v.at(-1)}</b>Latest</div><div><b>${v.length}</b>${v.length===1?'entry':'entries'}</div></div><svg id="chart" role="img" aria-label="${esc(m.name)} over time, best ${best}, latest ${v.at(-1)}"></svg>`
  }
  return`<div class="wrap body two"><section><h2>This week</h2><ul class="wk">${STACK.map(c=>`<li><span>${CARDS[c].name.split(' ')[0]}</span><span class="pips">${Array.from({length:Math.max(goal(c),week(c).length)},(_,i)=>`<i class="${i<week(c).length?'on':''}"></i>`).join('')}</span><span>${week(c).length} of ${goal(c)}</span></li>`).join('')}</ul></section><section><h2>Progress</h2>${ch}</section><section><h2>Log</h2>${L.length?`<ul class="hist">${L.slice().reverse().slice(0,shown).map(s=>`<li><div>${title(s.c,s.s)}<small>${fmtDay(s.ts)}${s.min?` · ${s.min} min`:''}${s.cue?' · '+esc(s.cue):''}</small></div><button data-act="del" data-k="${s.k}" aria-label="Delete ${title(s.c,s.s)}, ${fmtDay(s.ts)}">Delete</button></li>`).join('')}</ul>${L.length>shown?'<button class="alt" data-act="more">Show more</button>':''}`:'<p class="soft">Finished cards are listed here.</p>'}</section></div>`
}}
let picked='',extra=false
let metric=read('td-metric',''),shown=20
function metrics(){
  const out=[]
  const add=(id,name,pts,o={})=>{pts=pts.filter(p=>Number.isFinite(p.v));if(pts.length)out.push({id,name,pts,...o})}
  add('sixty','Timed 60',entries('sixty').map(e=>({ts:e.ts,v:e.num})),{low:1,u:'seconds'})
  add('qr','Quick release, best set',entries('qr').map(e=>({ts:e.ts,v:Math.max(e.counts?.a??-1,e.counts?.b??-1)})).filter(p=>p.v>=0),{u:'throws in 20 s'})
  add('ld','Hard line drives',entries('ld').map(e=>({ts:e.ts,v:e.counts?.c})),{u:'of 5'})
  add('t2','Throws to second',entries('t2').map(e=>({ts:e.ts,v:e.counts?.c})),{u:'throws'})
  for(const s of Object.values(CARDS.strength.sides))for(const st of s.steps)if(st.lift)for(const v of st.lift.v||[''])
    add(st.id+'|'+v,st.n+(v?', '+v.toLowerCase():''),entries(st.id,v).map(e=>({ts:e.ts,v:Math.max(...(e.sets||[]).filter(x=>x?.w).map(x=>x.w))})),{u:'lb, top set'})
  return out
}
function drawChart(){
  const svg=$('#chart'),m=svg&&metrics().find(m=>m.id===metric)
  if(!m)return
  const W=svg.clientWidth,H=220,p=m.pts,v=p.map(x=>x.v)
  let lo=Math.min(...v),hi=Math.max(...v)
  const pad=(hi-lo)*.15||Math.max(1,hi*.05);lo-=pad;hi+=pad
  const x=i=>p.length<2?W/2:24+i*(W-48)/(p.length-1),y=n=>30+(hi-n)/(hi-lo)*(H-68)
  const best=v.indexOf((m.low?Math.min:Math.max)(...v))
  svg.innerHTML=`<path d="M0 ${H-30}H${W}" stroke="var(--line)"/><path d="${p.map((q,i)=>(i?'L':'M')+x(i)+' '+y(q.v)).join('')}" fill="none" stroke="var(--soft)" stroke-width="2.5"/>${p.map((q,i)=>p.length>40&&i!==best&&i!==p.length-1?'':`<circle cx="${x(i)}" cy="${y(q.v)}" r="${i===best?8:5}" fill="${i===best?'var(--red)':'var(--ink)'}"/>`).join('')}<text x="${x(best)}" y="${y(v[best])-14}" text-anchor="middle" fill="var(--redtext)" font-size="17" font-weight="700">${v[best]}</text><g fill="var(--soft)" font-size="15"><text x="0" y="${H-8}">${fmtDay(p[0].ts)}</text>${p.length>1?`<text x="${W}" y="${H-8}" text-anchor="end">${fmtDay(p.at(-1).ts)}</text>`:''}</g>`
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
let drafts=read('td-drafts',{}),play=null,tm=null,wake=null
for(const k in drafts)if(!CARDS[drafts[k].c]?.sides[drafts[k].s]||dayKey(new Date(drafts[k].start))!==dayKey())delete drafts[k]
const saveDraft=()=>write('td-drafts',drafts)
const steps=()=>CARDS[play.c].sides[play.s].steps
const D=()=>play.data[steps()[play.i].id]??={}
function start(c,s,i){
  play=drafts[c+s]??={c,s,i:0,start:Date.now(),cue:'',data:{},auto:!!CARDS[c].auto}
  if(i!==undefined)play.i=+i
  play.i=Math.min(play.i,steps().length-1)
  saveDraft();tm=null
  $('#dlg').close();$('#toast').hidden=true;$('#play').hidden=false;$('#app').inert=true
  navigator.wakeLock?.request('screen').then(w=>wake=w).catch(()=>{})
  renderPlay()
}
function leave(){
  play=null;tm=null;wake?.release();wake=null
  $('#play').hidden=true;$('#app').inert=false;render()
}
const hasWork=d=>d&&(d.done||d.num||d.items?.some(Boolean)||d.sets?.some(Boolean)||d.pick?.length||Object.keys(d.counts||{}).length)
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
  const x=steps()[play.i],d=D(),o=CARDS[play.c],note=kv['n-'+x.id]?.v
  initTimer(x)
  let h=`<div><h2>${esc(x.n)}</h2><p><span class="dose">${esc(x.d||'')}</span></p>${x.note?`<p class="soft">${esc(x.note)}</p>`:''}</div>`
  if(o.cue)h=`<label class="cue" for="cue">Today’s cue<input id="cue" value="${esc(play.cue)}" maxlength="120" placeholder="${esc(log().filter(s=>s.c===play.c&&s.cue).at(-1)?.cue?'Last time: '+log().filter(s=>s.c===play.c&&s.cue).at(-1).cue:'One thing to think about')}"></label>`+h
  if(note)h+=`<p class="tip">${esc(note).replace(/https:\/\/[^\s&]+(?:&#38;[^\s&]+)*/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u.slice(8,48)}</a>`)}</p>`
  if(tm)h+=timerBox()
  if(x.lift)h+=liftBox(x,d)
  if(x.sets)h+=`<div class="boxes">${Array.from({length:x.sets},(_,i)=>`<button data-act="box" data-i="${i}" aria-pressed="${!!d.sets?.[i]}" aria-label="Set ${i+1}">${i+1}</button>`).join('')}</div>`
  if(x.items)h+=`<div>${x.items.map((q,i)=>{const[n,dose]=[].concat(q);return`<button class="check" data-act="item" data-i="${i}" aria-pressed="${!!d.items?.[i]}">${tick(d.items?.[i])}<span class="n">${esc(n)}</span>${dose?`<span class="dose">${dose}</span>`:''}</button>`}).join('')}</div>`
  if(x.pick)h+=`<div>${['Swing away',...x.pick].map(n=>`<button class="check" data-act="pick" data-n="${esc(n)}" aria-pressed="${!!d.pick?.includes(n)}">${tick(d.pick?.includes(n))}<span class="n">${esc(n)}</span><span class="dose">10 swings</span></button>`).join('')}</div>`
  if(x.counts)h+=x.counts.map(([k,l,max])=>{const b=countBest(x.id,k);return`<div class="count"><div><b>${l}</b><p class="soft">${b?`Last ${b.last}, best ${b.best}`:'First one sets the mark'}</p></div><div class="stepper"><button data-act="count" data-k="${k}" data-d="-1" data-m="${max}" aria-label="One fewer">−</button><output>${d.counts?.[k]??'–'}</output><button data-act="count" data-k="${k}" data-d="1" data-m="${max}" aria-label="One more">+</button></div></div>`}).join('')
  if(x.num){const e=entries(x.id).map(e=>e.num).filter(Number.isFinite);h+=`<label class="cue" for="num">${x.num}<input id="num" inputmode="decimal" value="${d.num??''}" placeholder="0.00" style="font-size:34px;max-width:200px"></label><p class="soft">${e.length?`Best ${Math.min(...e)} s, last ${e.at(-1)} s`:'No time logged yet'}</p>`}
  if(o.foot)h+=`<p class="soft">${o.foot}</p>`
  h+=`<button class="alt" data-act="note">${note?'Edit drill note':'Add a drill note or video link'}</button>`
  $('#step').innerHTML=`<div>${h}</div>`
  paintTimer()
}
function liftBox(x,d){
  const L=x.lift,all=entries(x.id).at(-1)
  d.v??=L.v?(L.v.includes(all?.v)?all.v:L.v[0]):''
  const last=lastLift(x.id,d.v)
  d.w??=last?.w??null
  d.sets??=[]
  const reps=L.lo?[L.lo-1,...Array.from({length:L.hi-L.lo+1},(_,i)=>L.lo+i)]:[1]
  return`${L.v?`<div class="chips" role="group" aria-label="Variation">${L.v.map(v=>`<button data-act="variant" data-v="${v}" aria-pressed="${v===d.v}">${v}</button>`).join('')}</div>`:''}
  <div class="tip">${last?`<b>Last time: ${last.sets.filter(Boolean).map(s=>L.lo?`${s.w?s.w+' × ':''}${s.r<L.lo?'under '+L.lo:s.r}`:(s.w?s.w+' lb':'done')).join(', ')}</b><br>${topRange(x,last)?'Top of the range on every set. Add weight.':L.lo?`Get every set to ${L.hi} before adding weight.`:''}`:`Nothing logged for ${esc((d.v||x.n).replace(/^[A-Z](?=[a-z])/,c=>c.toLowerCase()))} yet. Today sets the mark.`}</div>
  <div class="count"><label for="wt"><b>Weight, lb</b><span class="soft"><br>Blank for bodyweight</span></label><div class="stepper"><button data-act="wt" data-d="-5" aria-label="5 pounds less">−</button><input id="wt" inputmode="decimal" value="${d.w??''}"><button data-act="wt" data-d="5" aria-label="5 pounds more">+</button></div></div>
  <div><p class="soft">${L.lo?'Tap the reps you got.':'Tap when done.'}</p>${Array.from({length:L.sets},(_,i)=>`<div class="set"><b>Set ${i+1}</b><div class="chips">${reps.map(r=>`<button data-act="rep" data-i="${i}" data-r="${r}" aria-pressed="${d.sets[i]?.r===r}">${!L.lo?'Done':r<L.lo?'Under '+L.lo:r}</button>`).join('')}</div></div>`).join('')}</div>`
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
let toastT
function toast(msg,undo){
  const t=$('#toast');t.textContent=msg;t.hidden=false
  if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{undo();t.hidden=true;render()};t.append(b)}
  clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,undo?8000:5000)
}
function saveSession(o){picked='';extra=false;const k='s-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);put(k,{ts:Date.now(),...o});return k}
function dialog(html){const d=$('#dlg');d.innerHTML=html;if(!d.open)d.showModal();d.scrollTop=0}
function cardDialog(c,s=nextSide(c)){
  const o=CARDS[c],e=o.sides[s],both=!('' in o.sides)
  dialog(`<h2>${title(c,s)}</h2><p class="soft">${e.focus||o.about}</p>${both?`<div class="chips" style="margin-top:12px">${['A','B'].map(v=>`<button data-act="card" data-c="${c}" data-s="${v}" aria-pressed="${v===s}">Side ${v}${v===nextSide(c)?', next up':''}</button>`).join('')}</div>`:''}${stepRows(c,s,true)}${o.foot?`<p class="soft" style="margin-top:10px">${o.foot}</p>`:''}
  <div class="stk"><button class="go" data-act="start" data-c="${c}" data-s="${s}">${resumeLabel(c,s,'Go')}</button><button class="alt" data-act="mark" data-c="${c}" data-s="${s}">Done, back of the stack</button><button class="alt" data-act="close">Close</button></div>`)
}
function syncSettings(){
  if(!sync.token)return`<p class="soft">Off. The log is on this phone only.</p><label class="cue" for="repo">Private repo<input id="repo" class="field" autocapitalize="off" autocorrect="off" placeholder="owner/repo" value="${esc(sync.repo||'tjfulle/gtrain-log')}"></label><label class="cue" for="token">Access token<input id="token" class="field" type="password" autocomplete="off"></label><button class="alt" data-act="connect">Turn on</button>`
  const waiting=Object.keys(sync.dirty).length
  return`<p class="soft">${sync.error?`<b>${sync.error}</b> `:''}${sync.at?`Last saved to ${esc(sync.repo)} ${new Date(sync.at).toLocaleString()}.`:''}${waiting?` ${waiting} waiting to upload.`:''}</p><button class="alt" data-act="disconnect">Turn off on this phone</button>`
}
function settings(){
  dialog(`<h2>Settings</h2><div class="stk"><b>Season</b><div class="chips"><button data-act="season" data-v="off" aria-pressed="${season()==='off'}">Off-season</button><button data-act="season" data-v="in" aria-pressed="${season()==='in'}">In-season</button></div><p class="soft">Off-season: speed and strength twice a week. In-season: once.</p>
  <b>Long-term record</b>${syncSettings()}<b>Backup</b><p class="soft">A copy of everything, as text.</p><button class="alt" data-act="backup">Copy backup</button><label class="cue" for="restore">Restore: paste a backup<textarea id="restore" rows="3"></textarea></label><button class="alt" data-act="restore">Restore backup</button><button class="alt" data-act="close">Close</button></div>`)
}
const ACT={
  settings,leave,
  close:()=>$('#dlg').close(),
  card:b=>cardDialog(b.c,b.s),
  start:b=>start(b.c,b.s||'',b.i),
  mark:b=>{const side=b.s||'',k=saveSession({c:b.c,s:side,data:drafts[b.c+side]?.data||{}});delete drafts[b.c+side];saveDraft();$('#dlg').close();render();toast(title(b.c,b.s)+' logged.',()=>put(k,null))},
  choose:b=>{picked=b.c;render()},
  extra:()=>{extra=true;picked=deal()[0]||STACK[0];render()},
  more:()=>{shown+=40;render()},
  del:b=>{const v=kv[b.k];put(b.k,null);render();toast('Deleted.',()=>put(b.k,v))},
  season:b=>{put('season',{v:b.v});settings();render()},
  connect:async()=>{
    const repo=$('#repo').value.trim(),token=$('#token').value.trim()
    if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||!token){toast('Enter the repo as owner/repo, and paste the token.');return}
    Object.assign(sync,{repo,token,sha:'',error:'',dirty:Object.fromEntries(Object.keys(kv).map(k=>[k,1]))})
    await runSync()
    if(sync.error){toast(sync.error);sync.token='';write('td-sync',sync)}
    settings()
  },
  disconnect:()=>{Object.assign(sync,{token:'',at:0,error:''});write('td-sync',sync);settings()},
  backup:async()=>{const s=JSON.stringify(kv);try{await navigator.clipboard.writeText(s);toast('Backup copied. Paste it into Notes or a message.')}catch{const r=$('#restore');r.value=s;r.select();toast('Select and copy the text in the box.')}},
  restore:()=>{
    try{
      const o=JSON.parse($('#restore').value),ks=Object.keys(o).filter(k=>/^(s-[a-z0-9]+|n-[a-z0-9-]+|season)$/.test(k)&&o[k]&&typeof o[k]==='object'&&(k[1]!=='-'||k[0]!=='s'||(typeof o[k].c==='string'&&Number.isFinite(o[k].ts))))
      if(!ks.length)throw 0
      ks.forEach(k=>put(k,o[k]));$('#dlg').close();render();toast(ks.length+' entries restored.')
    }catch{toast('That isn’t a backup from this app. Paste the whole text.')}
  },
  jump:b=>{const i=+b.i;if(i<0||i>=steps().length)return;play.i=i;tm=null;saveDraft();renderPlay()},
  next:()=>{D().done=1;ACT.jump({i:nextStep()})},
  item:b=>{const d=D();d.items??=[];d.items[b.i]=!d.items[b.i];redraw()},
  box:b=>{const d=D();d.sets??=[];d.sets[b.i]=!d.sets[b.i];redraw()},
  pick:b=>{
    const d=D(),p=d.pick??=[],i=p.indexOf(b.n)
    if(i>=0)p.splice(i,1)
    else if(b.n!=='Swing away'&&p.filter(n=>n!=='Swing away').length>=4){toast('Four drills is the limit. Untick one first.');return}
    else p.push(b.n)
    redraw()
  },
  count:b=>{const c=D().counts??={};c[b.k]=Math.min(+b.m,Math.max(0,(c[b.k]??0)+ +b.d));redraw()},
  variant:b=>{const d=D(),old={...d};play.data[steps()[play.i].id]={v:b.v};redraw();if(old.sets?.some(Boolean))toast('Switched to '+b.v+'. Sets cleared.')},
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
  note:()=>{const x=steps()[play.i];dialog(`<h2>${esc(x.n)}</h2><div class="stk"><label class="cue" for="notetext">Coaching note or https:// video link<textarea id="notetext" rows="5" maxlength="2000">${esc(kv['n-'+x.id]?.v||'')}</textarea></label><button class="go" data-act="savenote">Save note</button><button class="alt" data-act="close">Cancel</button></div>`)},
  savenote:()=>{const v=$('#notetext').value.trim();put('n-'+steps()[play.i].id,v?{v}:null);$('#dlg').close();renderStep()},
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
    toast(`${title(p.c,p.s)} done, back of the stack.${wins.length?' New marks: '+wins.join('; ')+'.':''}`,()=>{put(k,null);drafts[p.c+p.s]=p;saveDraft()})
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
document.addEventListener('change',e=>{if(e.target.id==='metric'){metric=e.target.value;write('td-metric',metric);render()}})
document.addEventListener('visibilitychange',()=>{if(document.hidden)return;runSync();if(play)navigator.wakeLock?.request('screen').then(w=>wake=w).catch(()=>{});else render()})
addEventListener('hashchange',()=>{if(!play){render();scrollTo(0,0)}})
let rw=innerWidth
addEventListener('resize',()=>{if(innerWidth!==rw){rw=innerWidth;drawChart()}})

render()
runSync()
addEventListener('online',runSync)
navigator.serviceWorker?.register('sw.js')
navigator.storage?.persist?.()
