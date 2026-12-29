// Optional copy of the database in a private GitHub repo, as one file with a line per entry.
// The phone's copy stays the one the app runs on. Changes made offline wait in `dirty`.
const FILE='db.json'
const API='https://api.github.com/repos/'

const encode=text=>btoa(Array.from(new TextEncoder().encode(text),b=>String.fromCharCode(b)).join(''))
const decode=b64=>new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g,'')),c=>c.charCodeAt()))
const toFile=data=>'{\n'+Object.keys(data).sort().map(k=>JSON.stringify(k)+': '+JSON.stringify(data[k])).join(',\n')+'\n}\n'

async function github({repo,token},path,options={}){
  const res=await fetch(API+repo+path,{...options,cache:'no-store',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json'}})
  if(!res.ok)throw Object.assign(new Error('GitHub answered '+res.status),{status:res.status})
  return res.json()
}

// The remote file wins, except for entries changed on this phone since the last sync.
export function merge(remote,local,dirty){
  const out={...remote}
  for(const k in dirty)k in local?out[k]=local[k]:delete out[k]
  return out
}

// Returns the merged database and the file's new sha. `lastSha` lets an unchanged file skip the download.
export async function syncDb(settings,local,dirty,lastSha){
  const entry=(await github(settings,'/contents/')).find(f=>f.name===FILE)
  let data=local
  if(entry&&entry.sha!==lastSha){
    const blob=await github(settings,'/git/blobs/'+entry.sha)
    data=merge(JSON.parse(decode(blob.content)),local,dirty)
  }
  if(!Object.keys(dirty).length)return{data,sha:entry?.sha}
  const saved=await github(settings,'/contents/'+FILE,{method:'PUT',body:JSON.stringify({message:'Update training data',content:encode(toFile(data)),sha:entry?.sha})})
  return{data,sha:saved.content.sha}
}
