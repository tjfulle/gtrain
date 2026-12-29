import{CARDS,MAIN,STACK,WEEK}from'./cards.js'
import{syncDb}from'./sync.js'

// ---------- Storage: one key-value map, kept on the device and synced to GitHub ----------
// Sets are {w weight, r reps, warm if a warm-up}.
// s-<id>                  session {ts, c card, s side, min (absent if not timed), arm (how it felt after), cue, data {movement id: what was done}}
// x-<slot>.<exercise id>  exercise added or edited {slot, id, n, url, hidden}
// m-<card>.<side>.<id>    movement added or hidden {c, s, id, n, d, type, sets, lo, hi, t, hidden}
// n-<movement id>         coaching note
// a-<time>                how the arm feels, asked outside a session {v, ts}
// season
export const read=(k,f)=>{try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
export const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
export const db=read('gt-db',{})
export const sync=read('gt-sync',null)||{repo:read('td-sync',{}).repo,token:read('td-sync',{}).token,dirty:{}}
const VALID_KEY=/^([sxmna]-[\w.-]+|season)$/

let listener=()=>{},timer,running=false
export const onSync=fn=>{listener=fn}

export function put(k,v){
  v===null?delete db[k]:db[k]=v
  sync.dirty[k]=(sync.dirty[k]||0)+1
  const saved=write('gt-db',db)
  write('gt-sync',sync)
  if(!saved)sync.error='This device’s storage is full or blocked, so changes may be lost.'
  clearTimeout(timer);timer=setTimeout(runSync,2000)
}

export async function runSync(){
  if(!sync.token||running)return
  running=true
  const sent={...sync.dirty}
  let changed=false,conflict=false
  try{
    const{data,sha}=await syncDb(sync,{...db},sent,sync.sha)
    for(const k in sent)if(sync.dirty[k]===sent[k])delete sync.dirty[k]
    for(const k of new Set([...Object.keys(db),...Object.keys(data)]))
      if(!sync.dirty[k]&&JSON.stringify(db[k])!==JSON.stringify(data[k])){
        changed=true
        k in data?db[k]=data[k]:delete db[k]
      }
    Object.assign(sync,{sha,at:Date.now(),error:''})
    write('gt-db',db)
  }catch(e){
    conflict=e.status===409
    sync.error=e.status===401?'GitHub rejected the token. It may have expired.'
      :e.status===403||e.status===404?'The token can’t write to that repo. Check the repo name and the Contents permission.'
      :'Couldn’t reach GitHub. It will try again.'
  }
  running=false
  write('gt-sync',sync)
  if(conflict){clearTimeout(timer);timer=setTimeout(runSync,1000)}
  listener(changed)
}

const markAll=()=>Object.fromEntries(Object.keys(db).map(k=>[k,1]))
export async function connect(repo,token){
  Object.assign(sync,{repo,token,sha:'',error:'',dirty:markAll()})
  await runSync()
  if(!sync.error)return''
  const error=sync.error
  disconnect()
  return error
}
export function disconnect(){Object.assign(sync,{token:'',sha:'',at:0,error:''});write('gt-sync',sync)}

export function restore(text){
  const o=JSON.parse(text)
  const keys=Object.keys(o).filter(k=>VALID_KEY.test(k)&&o[k]&&typeof o[k]==='object'&&(!k.startsWith('s-')||typeof o[k].c==='string'&&Number.isFinite(o[k].ts)))
  if(!keys.length)throw new Error('No entries')
  keys.forEach(k=>put(k,o[k]))
  return keys.length
}

// ---------- Dates ----------
export const dayKey=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')
export const fmtDay=ts=>new Date(ts).toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'})
export const weekStart=(back=0)=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7-7*back);return+d}

// ---------- Movements and their exercises: the starting deck plus the database ----------
export const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const withPrefix=p=>Object.entries(db).filter(([k])=>k.startsWith(p)).map(([,v])=>v)
const TYPES={
  lift:m=>({lift:{sets:m.sets,lo:m.lo,hi:m.hi},choose:[],d:m.d||`${m.sets} × ${m.lo===m.hi?m.lo:m.lo+'–'+m.hi}`}),
  timed:m=>({t:m.t,d:m.d||m.t+' s'}),
  sets:m=>({sets:m.sets}),
  check:()=>({})
}
const fill=(x,c,s)=>{const id=x.id||slug(x.n);return{...x,id,slot:[c,s,id].filter(Boolean).join('.')}}
export function movements(c,s,all=false){
  const saved=withPrefix('m-').filter(m=>m.c===c&&m.s===s)
  const own=CARDS[c].sides[s].steps.map(x=>fill(x,c,s)).map(x=>({...x,hidden:saved.find(m=>m.id===x.id)?.hidden??x.hidden}))
  const added=saved.filter(m=>TYPES[m.type]).map(m=>({...fill({id:m.id,n:m.n,d:m.d,...TYPES[m.type](m)},c,s),hidden:m.hidden,added:true}))
  return[...own,...added].filter(x=>all||!x.hidden)
}
export const listKind=x=>x.choose?'choose':x.pick?'pick':x.items?'items':''
export function exercises(x,all=false){
  const kind=listKind(x)
  if(!kind)return[]
  const saved=withPrefix('x-').filter(e=>e.slot===x.slot)
  const own=x[kind].map(e=>{const[n,d]=[].concat(e);return{id:slug(n),n,d}}).map(e=>({...e,...saved.find(q=>q.id===e.id)}))
  const added=saved.filter(e=>!own.some(q=>q.id===e.id)).map(e=>({...e,added:true}))
  return[...own,...added].filter(e=>all||!e.hidden)
}
export function saveExercise(x,{id,n,url,hidden}){
  id??=slug(n)
  const v={slot:x.slot,id,n}
  if(url)v.url=url
  if(hidden)v.hidden=true
  put('x-'+x.slot+'.'+id,v)
  return id
}
const everyMovement=()=>Object.entries(CARDS).flatMap(([c,o])=>Object.keys(o.sides).flatMap(s=>movements(c,s,true)))
export const title=(c,s)=>CARDS[c]?.sides[s]?.name||(CARDS[c]?.name||c)+(s?' '+s:'')

// ---------- The log ----------
export const log=()=>Object.entries(db).filter(([k])=>k.startsWith('s-')).map(([k,v])=>({k,...v})).sort((a,b)=>a.ts-b.ts)
export const lastOf=c=>log().filter(s=>s.c===c).at(-1)
export const season=()=>db.season?.v||'off'
export const goal=c=>CARDS[c].goal?.[season()]
export const inWeek=(L,back=0)=>L.filter(s=>s.ts>=weekStart(back)&&s.ts<weekStart(back-1))
const days=L=>new Set(L.map(s=>dayKey(new Date(s.ts)))).size
// Daily cards count days, the others count sessions.
export const tally=(c,L)=>{const own=L.filter(s=>s.c===c);return CARDS[c].daily?days(own):own.length}
export const week=c=>tally(c,inWeek(log()))
export const minutes=sessions=>sessions.reduce((t,s)=>t+(+s.min||0),0)
export const fmtMin=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'')
export const todayLog=()=>log().filter(s=>dayKey(new Date(s.ts))===dayKey())
const daysSince=ts=>Math.round((new Date().setHours(0,0,0,0)-new Date(ts).setHours(0,0,0,0))/864e5)

// ---------- Looking after the arm ----------
export const armChecks=()=>withPrefix('a-')
export const saveArm=v=>put('a-'+Date.now(),{v,ts:Date.now()})
const armAnswers=()=>[...log().filter(s=>s.arm).map(s=>({v:s.arm,ts:s.ts})),...armChecks()].sort((a,b)=>a.ts-b.ts)
// Soreness often shows up the next day, so ask once in the two days after a hard session.
export function armCheckDue(){
  const hard=log().filter(isHard).at(-1),days=hard&&daysSince(hard.ts)
  return days>=1&&days<=2&&!armAnswers().some(a=>a.ts>hard.ts&&daysSince(a.ts)<days)
}
// How it felt last. Pain stands until he says it's good; tired or sore fades after three days.
export function armFeel(){
  const said=armAnswers().at(-1)
  if(!said||said.v==='good')return''
  return said.v==='pain'||daysSince(said.ts)<=3?said.v:''
}
const BASE_DAYS=4,HARD_PER_WEEK=2
const isHard=s=>CARDS[s.c]?.sides[s.s]?.hard
// Why a hard throwing day isn't suggested today, or '' if it is fine.
export function holdHard(){
  const L=log(),feel=armFeel(),last=L.filter(isHard).at(-1)
  // Weeks before the first full logged week count as built: he was already throwing 4-6 days a week.
  const began=L[0]?.ts??Date.now(),base=[2,1].filter(b=>weekStart(b)>=began).map(b=>tally('throwing',inWeek(L,b)))
  if(feel==='pain')return'You logged arm pain. Stop throwing and tell your dad or coach.'
  if(feel)return`Your arm was ${feel} last time. Keep it easy.`
  if(base.some(n=>n<BASE_DAYS))return`Build back up first: ${BASE_DAYS} throwing days a week for two weeks. Logged lately: ${base.join(', then ')}.`
  if(last&&daysSince(last.ts)<2)return'You threw hard in the last day. Leave a day between.'
  if(inWeek(L).filter(isHard).length>=HARD_PER_WEEK)return`That’s ${HARD_PER_WEEK} hard throwing days this week. Keep the rest easy.`
  return''
}

// ---------- What to do next ----------
const FULL_HITTING_PER_WEEK=2
function fullDue(c){
  // One full throwing day a week leaves the other hard day for catching or infield.
  if(c==='throwing')return!holdHard()&&!inWeek(log()).some(s=>s.c===c&&s.s==='full')&&!MAIN.some(m=>CARDS[m].arm&&todayLog().some(s=>s.c===m))
  const full=log().filter(s=>s.c===c&&s.s!==CARDS[c].light)
  return inWeek(full).length<FULL_HITTING_PER_WEEK&&(!full.length||daysSince(full.at(-1).ts)>=2)
}
// Daily cards suggest the short version unless a full one is due. Otherwise, the version done longest ago.
export function nextSide(c){
  const{light,sides}=CARDS[c]
  if(light&&!fullDue(c))return light
  const lead=CARDS[c].opposite&&lastOf(CARDS[c].opposite)
  if(lead&&daysSince(lead.ts)<=2&&(lastOf(c)?.ts||0)<lead.ts)return lead.s==='A'?'B':'A'
  const last=s=>log().filter(q=>q.c===c&&q.s===s).at(-1)?.ts||0
  const open=Object.keys(sides).filter(s=>s!==light&&!sides[s].spare&&!(sides[s].hard&&holdHard()))
  return open.sort((a,b)=>last(a)-last(b))[0]
}
// Main workouts still owed this week, in WEEK order. One done yesterday waits if anything else is owed.
export function deal(){
  const today=todayLog().map(s=>s.c),yesterday=c=>lastOf(c)&&daysSince(lastOf(c).ts)===1
  const owed=WEEK.filter((c,i)=>{
    const nth=WEEK.slice(0,i+1).filter(q=>q===c).length
    return nth>week(c)&&nth<=goal(c)
  })
  return[...new Set(owed)].filter(c=>!today.includes(c)&&!(CARDS[c].arm&&armFeel()==='pain')).sort((a,b)=>yesterday(a)-yesterday(b)||0)
}
// Today's workouts in the suggested order: agility before fielding, the main one, then throwing and hitting.
export function todayPlan(){
  const did=todayLog().map(s=>s.c),main=MAIN.find(c=>did.includes(c))||deal()[0]
  const before=STACK.filter(c=>CARDS[c].before?.includes(main)&&(did.includes(c)||week(c)<goal(c)))
  return[...before,...(main?[main]:[]),...STACK.filter(c=>CARDS[c].daily)].filter(c=>!(CARDS[c].arm&&armFeel()==='pain')||did.includes(c)).map(c=>({c,done:did.includes(c)}))
}
export const easingIn=c=>{const n=log().filter(s=>s.c===c&&s.min).length,left=(CARDS[c].easeIn||0)-n;return left>0?`Easing in: do one set less of everything for your next ${left>1?left+' '+CARDS[c].name.toLowerCase()+' workouts':CARDS[c].name.toLowerCase()+' workout'}.`:''}
export const entries=(id,v)=>log().filter(s=>s.data?.[id]&&(v===undefined||(s.data[id].v||'')===v)).map(s=>({ts:s.ts,...s.data[id]}))
export const lastLift=(id,v)=>entries(id,v).filter(e=>e.sets?.some(Boolean)).at(-1)
export const working=sets=>(sets||[]).filter(q=>q&&!q.warm)
export function topRange(x,e){
  const w=working(e.sets)
  return!!x.lift.hi&&w.length>=x.lift.sets&&w.every(q=>q.r>=x.lift.hi)
}
export const countBest=(id,k)=>{const a=entries(id).map(e=>e.counts?.[k]).filter(Number.isFinite);return a.length?{last:a.at(-1),best:Math.max(...a)}:null}
export const setsText=(sets,lift)=>sets.filter(Boolean).map(q=>lift?.lo||!lift?`${q.w?q.w+' × ':''}${q.r}`:q.w?q.w+' lb':'done').map((t,i)=>sets.filter(Boolean)[i].warm?t+' warm-up':t).join(', ')

// Everything measurable, built from the log so that retired exercises keep their charts.
export function metrics(){
  const out=[],moves=everyMovement()
  const add=(id,name,pts,o={})=>{pts=pts.filter(p=>Number.isFinite(p.v));if(pts.length)out.push({id,name,pts,...o})}
  for(const[id,name,o]of[['sixty','Timed 60',{low:true,u:'seconds'}],['shuttle','5-10-5',{low:true,u:'seconds'}],['broad','Broad jump',{u:'inches'}]])add(id,name,entries(id).map(e=>({ts:e.ts,v:e.num})),o)
  add('qr','Quick release, best set',entries('qr').map(e=>({ts:e.ts,v:Math.max(...Object.values(e.counts||{}))})),{u:'throws in 20 s'})
  add('ld','Hard line drives',entries('ld').map(e=>({ts:e.ts,v:e.counts?.c})),{u:'of 5'})
  add('t2','Throws to second',entries('t2').map(e=>({ts:e.ts,v:e.counts?.c})),{u:'throws'})
  add('spot','Hit your spot',entries('spot').map(e=>({ts:e.ts,v:e.counts?.c})),{u:'of 10'})
  const lifts=new Map()
  for(const s of log())for(const[id,d]of Object.entries(s.data||{})){
    const sets=working(d.sets).filter(q=>q.r)
    if(!sets.length)continue
    const key=id+'|'+(d.v||'')
    if(!lifts.has(key))lifts.set(key,[])
    lifts.get(key).push({ts:s.ts,v:Math.max(...sets.map(q=>q.w||0))||undefined,sets})
  }
  for(const[key,pts]of lifts){
    const[id,v]=key.split('|'),x=moves.find(m=>m.id===id),name=x&&exercises(x,true).find(e=>e.id===v)?.n||v||x?.n||id
    out.push({id:key,name,movement:x?.n||id,lift:x?.lift||{},all:pts,pts:pts.filter(p=>p.v),u:'lb, top set'})
  }
  return out
}

// One line per movement done in a session: [name, what was done]
export function describe(session){
  const moves=CARDS[session.c]?.sides[session.s]?movements(session.c,session.s,true):[]
  return Object.entries(session.data||{}).map(([id,d])=>{
    const x=moves.find(m=>m.id===id),list=x?exercises(x,true):[],name=q=>list.find(e=>e.id===q)?.n||q,bits=[]
    if(d.v)bits.push(name(d.v))
    if(d.sets?.some(q=>q?.r))bits.push(setsText(d.sets,x?.lift))
    else if(d.sets?.some(Boolean))bits.push(d.sets.filter(Boolean).length+' sets')
    if(d.pick?.length)bits.push(d.pick.map(name).join(', '))
    if(d.items&&Object.keys(d.items).length)bits.push(Object.keys(d.items).map(name).join(', '))
    for(const[k,n]of Object.entries(d.counts||{}))bits.push((x?.counts?.find(q=>q[0]===k)?.[1]||k)+' '+n)
    if(d.num)bits.push(d.num+' '+(x?.num?.unit||''))
    return[x?.n||id,bits.join(': ')||'Done']
  })
}
export{CARDS,MAIN,STACK}
