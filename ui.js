// Pieces shared by the athlete app and the admin site.
import{connect,db,disconnect,exercises,fmtDay,put,restore,saveExercise,season,slug,sync}from'./db.js'

export const $=q=>document.querySelector(q)
export const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';')

let toastTimer
export function toast(msg,undo){
  const t=$('#toast')
  t.textContent=msg;t.hidden=false
  if(undo){const b=document.createElement('button');b.textContent='Undo';b.onclick=()=>{undo();t.hidden=true};t.append(b)}
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.hidden=true,undo?8000:5000)
}
export function dialog(html){const d=$('#dlg');d.innerHTML=html;if(!d.open)d.showModal();d.scrollTop=0}
export const closeDialog=()=>$('#dlg').close()

const field=(id,label,value='',more='')=>`<label class="cue" for="${id}">${label}<input id="${id}" class="field" value="${esc(value)}" ${more}></label>`
export{field}

// Add an exercise to a movement, or edit one. `done` receives the exercise id.
let editing
export function exerciseDialog(x,e,done){
  editing={x,e,done}
  dialog(`<h2>${e?'Edit exercise':'Add exercise'}</h2><p class="soft">${esc(x.n)}</p><div class="stk">${field('exname','Name',e?.n,'maxlength="60" autocomplete="off"')}${field('exurl','Video link, optional',e?.url,'type="url" placeholder="https://"')}<button class="go" data-act="saveexercise">Save</button><button class="alt" data-act="close">Cancel</button></div>`)
  $('#exname').focus()
}
function submitExercise(){
  const{x,e,done}=editing,n=$('#exname').value.trim(),url=$('#exurl').value.trim()
  if(!slug(n))return toast('Give it a name.')
  if(url&&!/^https:\/\/\S+$/.test(url))return toast('The link needs to start with https://')
  const twin=exercises(x,true).find(q=>q.id!==e?.id&&q.n.toLowerCase()===n.toLowerCase())
  if(e&&twin)return toast('Another exercise here already has that name.')
  const id=saveExercise(x,{id:twin?.id||e?.id||freeId(x,n),n,url:url||twin?.url,hidden:e?.hidden})
  closeDialog();done(id)
}
let noting
export function noteDialog(x,done){
  noting={x,done}
  dialog(`<h2>${esc(x.n)}</h2><div class="stk"><label class="cue" for="notetext">Coaching note or https:// video link<textarea id="notetext" rows="5" maxlength="2000">${esc(db['n-'+x.id]?.v||'')}</textarea></label><button class="go" data-act="savenote">Save note</button><button class="alt" data-act="close">Cancel</button></div>`)
}
function submitNote(){
  const v=$('#notetext').value.trim()
  put('n-'+noting.x.id,v?{v}:null)
  closeDialog();noting.done()
}
export function noteText(x){
  const v=db['n-'+x.id]?.v
  return v?`<p class="tip">${esc(v).replace(/https:\/\/[^\s&]+(?:&#38;[^\s&]+)*/g,u=>`<a href="${u}" target="_blank" rel="noopener">${u.slice(8,48)}</a>`)}</p>`:''
}
// A renamed exercise keeps its id, so a new one with its old name needs another.
function freeId(x,n){
  const taken=exercises(x,true).map(e=>e.id),base=slug(n)
  let id=base
  for(let i=2;taken.includes(id);i++)id=base+'-'+i
  return id
}

export function chart(svg,m){
  const W=svg.clientWidth,H=220,p=m.pts,v=p.map(q=>q.v)
  let lo=Math.min(...v),hi=Math.max(...v)
  const pad=(hi-lo)*.15||Math.max(1,hi*.05);lo-=pad;hi+=pad
  const t0=p[0].ts,span=p.at(-1).ts-t0||1
  const x=i=>p.length<2?W/2:24+(p[i].ts-t0)/span*(W-48),y=n=>30+(hi-n)/(hi-lo)*(H-68)
  const best=v.indexOf((m.low?Math.min:Math.max)(...v))
  const dots=p.map((q,i)=>p.length>40&&i!==best&&i!==p.length-1?'':`<circle cx="${x(i)}" cy="${y(q.v)}" r="${i===best?6:3.5}" fill="${i===best?'var(--accent)':'var(--soft)'}"><title>${fmtDay(q.ts)}: ${q.v}</title></circle>`).join('')
  svg.innerHTML=`<path d="M0 ${H-30}H${W}" stroke="var(--line)"/><path d="${p.map((q,i)=>(i?'L':'M')+x(i)+' '+y(q.v)).join('')}" fill="none" stroke="var(--accent)" stroke-width="2" opacity=".6"/>${dots}<text x="${Math.min(W-24,Math.max(24,x(best)))}" y="${y(v[best])-14}" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="600">${v[best]}</text><g fill="var(--soft)" font-size="13"><text x="0" y="${H-8}">${fmtDay(p[0].ts)}</text>${p.length>1?`<text x="${W}" y="${H-8}" text-anchor="end">${fmtDay(p.at(-1).ts)}</text>`:''}</g>`
}
export function metricPanel(list,id){
  const m=list.find(q=>q.id===id)||list[0],v=m.pts.map(p=>p.v),best=(m.low?Math.min:Math.max)(...v)
  return`<label for="metric" class="soft">Show</label><select id="metric">${list.map(q=>`<option value="${esc(q.id)}" ${q===m?'selected':''}>${esc(q.name)}</option>`).join('')}</select>
  <div class="best"><div><b>${best}</b>Best${m.u?', '+m.u:''}</div><div><b>${v.at(-1)}</b>Latest</div><div><b>${v.length}</b>${v.length===1?'entry':'entries'}</div></div><svg id="chart" role="img" aria-label="${esc(m.name)} over time, best ${best}, latest ${v.at(-1)}"></svg>`
}

function syncPanel(){
  if(!sync.token)return`<p class="soft">Not connected. Everything is on this device only.</p>${field('repo','Private repo',sync.repo||'tjfulle/gtrain-log','autocapitalize="off" autocorrect="off"')}${field('token','Access token','','type="password" autocomplete="off"')}<button class="go" data-act="connect">Connect</button>`
  const waiting=Object.keys(sync.dirty).length
  return`<p class="soft">${sync.error?`<b>${sync.error}</b> `:''}${sync.at?`Last synced with ${esc(sync.repo)} ${new Date(sync.at).toLocaleString()}.`:''}${waiting?` ${waiting} waiting to upload.`:''}</p><button class="alt" data-act="disconnect">Disconnect this device</button>`
}
export const settingsPanel=()=>`<b>Season</b><div class="chips"><button data-act="season" data-v="off" aria-pressed="${season()==='off'}">Off-season</button><button data-act="season" data-v="in" aria-pressed="${season()==='in'}">In-season</button></div><p class="soft">Off-season: speed and strength twice a week. In-season: once.</p>
  <b>Database</b>${syncPanel()}<b>Backup</b><button class="alt" data-act="backup">Copy backup</button><label class="cue" for="restore">Restore: paste a backup<textarea id="restore" rows="3"></textarea></label><button class="alt" data-act="restore">Restore backup</button>`

// `refresh` redraws whatever is showing the settings panel.
export const sharedActions=refresh=>({
  close:closeDialog,
  saveexercise:submitExercise,
  savenote:submitNote,
  season:b=>{put('season',{v:b.v});refresh()},
  connect:async()=>{
    const repo=$('#repo').value.trim(),token=$('#token').value.trim()
    if(!/^[\w.-]+\/[\w.-]+$/.test(repo)||!token)return toast('Enter the repo as owner/repo, and paste the token.')
    const error=await connect(repo,token)
    toast(error||'Connected.');refresh()
  },
  disconnect:()=>{disconnect();refresh()},
  backup:async()=>{
    const text=JSON.stringify(db)
    try{await navigator.clipboard.writeText(text);toast('Backup copied. Paste it into Notes or a message.')}
    catch{const box=$('#restore');box.value=text;box.select();toast('Select and copy the text in the box.')}
  },
  restore:()=>{
    try{const n=restore($('#restore').value);refresh();toast(n+' entries restored.')}
    catch{toast('That isn’t a backup from this app. Paste the whole text.')}
  }
})

// Look for an update whenever the app is opened, and load it unless he is in the middle of something.
export function keepUpdated(path,busy){
  const sw=navigator.serviceWorker
  if(!sw)return
  const check=()=>sw.ready.then(r=>r.active.postMessage('check'))
  sw.addEventListener('message',e=>{if(e.data==='updated'&&!busy())location.reload()})
  sw.register(path).then(check)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check()})
}
