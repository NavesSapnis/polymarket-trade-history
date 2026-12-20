const fields = ('timestamp condition_id token_id transaction_hash type side size price usdc_size title slug event_slug icon outcome outcome_index status current_size current_price current_value total_pnl redeemable').split(' ')
function compactRecord(row) {
  const result = {}
  for (const key of fields) if (row[key] != null) result[key] = row[key]
  return result
}

// IndexedDB belongs to the extension, so the page cannot read cached profiles.
let opening
function database() {
  if (!opening) opening = new Promise((resolve,reject)=>{
    const req = indexedDB.open('pm-history',1)
    req.onupgradeneeded = () => req.result.createObjectStore('wallets')
    req.onerror = () => { opening = null; reject(req.error) }
    req.onsuccess = () => resolve(req.result)
  })
  return opening
}
async function snapshot(key,value) {
  const db = await database()
  return new Promise((resolve,reject)=>{
    const tx = db.transaction('wallets',value ? 'readwrite' : 'readonly')
    const store = tx.objectStore('wallets')
    const req = value ? store.put(value,key) : store.get(key)
    tx.oncomplete = () => resolve(req.result || null)
    tx.onabort = () => reject(tx.error)
  })
}

async function pages(user,feed,options={}) {
  const all = []
  let cursor
  do {
    const {data,next} = await request({user,feed,cursor,...options})
    all.push(...data)
    if (next && next===cursor) throw Error('Repeated API page')
    cursor = next
  } while (cursor)
  return all
}

// One transaction may contain multiple identical fills. Match by multiplicity.
function unseen(previous,batch,start) {
  const key = x => JSON.stringify([x.timestamp,x.transaction_hash,x.type,x.token_id,x.condition_id,x.side,x.size,x.price,x.usdc_size])
  const existing = new Map()
  for (const x of previous) {
    if (x.timestamp < start) break
    const id = key(x)
    existing.set(id,(existing.get(id)||0)+1)
  }
  return batch.filter(x=>{
    const id = key(x), count = existing.get(id)
    if (!count) return true
    existing.set(id,count-1)
    return false
  })
}

async function refresh(user,old) {
  const start = old?.activity[0]?.timestamp
  // OPEN also includes REDEEMABLE positions on Data API v2.
  const [batch,open] = await Promise.all([pages(user,'activity',{start}),pages(user,'OPEN')])
  const added = old ? unseen(old.activity,batch,start) : batch
  const activity = added.concat(old?.activity || []).sort((a,b)=>b.timestamp-a.timestamp)
  const current = new Set(open.map(x=>x.token_id))
  const closed = new Map((old?.closed || []).map(x=>[x.token_id,x]))
  if (!old) {
    for (const p of await pages(user,'CLOSED')) closed.set(p.token_id,p)
  } else {
    const changed = new Set()
    for (const x of [...old.open,...added]) {
      if (x.condition_id && !current.has(x.token_id)) changed.add(x.condition_id)
    }
    // Retry missing positions if the position index lagged behind activity.
    for (const x of activity) {
      if (x.type==='TRADE' && x.condition_id && !current.has(x.token_id) && !closed.has(x.token_id))
        changed.add(x.condition_id)
    }
    const ids = [...changed]
    for (let i=0;i<ids.length;i+=20) {
      const condition = ids.slice(i,i+20).join(',')
      for (const p of await pages(user,'CLOSED',{condition})) closed.set(p.token_id,p)
    }
  }
  for (const id of current) closed.delete(id)
  return {activity,open,closed:[...closed.values()],updated:Date.now()}
}

const pending = new Map()
async function handle(message) {
  if (message.profile) return request(message)
  const user = String(message.user).toLowerCase()
  if (!/^0x[\da-f]{40}$/.test(user)) throw Error('Invalid wallet address')
  if (message.cached) return snapshot(user).catch(()=>null)
  if (!pending.has(user)) {
    const job = (async()=>{
      const old = await snapshot(user).catch(()=>null)
      const result = await refresh(user,old)
      try { await snapshot(user,result) }
      catch { result.noCache = true }
      return result
    })()
    pending.set(user,job.finally(()=>pending.delete(user)))
  }
  return pending.get(user)
}
