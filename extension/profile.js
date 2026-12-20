(() => {
  const format = new Intl.NumberFormat('en-US',{maximumFractionDigits:2,useGrouping:false,signDisplay:'negative'})
  const num = n => Number.isFinite(n) ? format.format(n) : '—'
  const usd = n => Number.isFinite(n) ? (n < 0 && num(n) !== '0' ? '-$' : '$')+num(Math.abs(n)) : '—'
  const cents = n => Number.isFinite(n) ? num(n*100)+'¢' : '—'
  const date = t => new Date(t*1000).toLocaleString('en-US',{dateStyle:'short',timeStyle:'short'})
  function el(parent,tag,txt='',cls='') {
    const node = document.createElement(tag)
    node.className = cls
    node.textContent = txt
    parent.append(node)
    return node
  }
  function section(row, label, amount, price, value) {
    const box = el(row,'div')
    el(box,'small',label)
    el(box,'strong',num(amount)+' × '+cents(price))
    el(box,'span',usd(value))
  }
  const showHeld = g => g.held > 0 && g.final >= 0.1
  function marketCell(row,g) {
    const t = g.market
    const title = t.title || t.slug || t.condition_id
    const market = el(row,'div','','market')
    const href = t.event_slug && '/event/'+encodeURIComponent(t.event_slug)+
      (t.slug && t.slug!==t.event_slug ? '/'+encodeURIComponent(t.slug) : '')
    function link(parent,cls) {
      const a = el(parent,href?'a':'div','',cls)
      a.title = title
      if (href) {
        a.href = href
        a.target = '_blank'
        a.rel = 'noopener'
        a.onclick = e => e.stopPropagation()
      }
      return a
    }
    const icon = link(market,'icon')
    icon.textContent = title[0]
    if (t.icon && /^https:\/\//i.test(t.icon)) {
      const img = el(icon,'img')
      img.alt = ''
      img.loading = 'lazy'
      img.decoding = 'async'
      img.referrerPolicy = 'no-referrer'
      img.onerror = () => img.remove()
      img.src = '/_next/image?url='+encodeURIComponent(t.icon)+'&w=96&q=75'
    }
    const body = el(market,'div')
    link(body,'title').textContent = title
    const meta = el(body,'div','','meta')
    const outcome = t.outcome || (t.outcome_index == null ? 'Outcome' : 'Outcome '+t.outcome_index)
    const tone = /^(yes|да|up)$/i.test(outcome)?'plus':/^(no|нет|down)$/i.test(outcome)?'minus':''
    el(meta,'b',outcome+(g.buy?' '+cents(g.cost/g.buy):''),'badge '+tone)
    if (g.buy) el(meta,'span',num(g.buy)+' shares')
    meta.title = 'Last activity · '+date(g.time)
  }
  function renderRow(list,g) {
    const d = el(list,'details'), row = el(d,'summary'), t = g.market
    d.dataset.token = t.token_id
    marketCell(row,g)
    if (g.buy) {
      const buy = el(row,'div')
      el(buy,'small','Bought')
      el(buy,'strong',usd(g.cost))
      el(buy,'span',num(g.buy)+' × '+cents(g.cost/g.buy))
    }
    else el(row,'div','No buys')
    el(row,'div',g.sell || g.open || showHeld(g) ? '→' : '','arrow')
    const right = el(row,'div')
    if (g.sell) section(right,'Sold',g.sell,g.proceeds/g.sell,g.proceeds)
    if (g.open) section(right,'Current',g.open,g.price,g.value)
    if (showHeld(g)) section(right,'Held to resolution',g.held,g.final/g.held,g.final)
    if (g.uncertain) el(right,'small','Other activity or incomplete data','warn')
    const pnl = el(row,'div','','pnl')
    el(pnl,'small','P&L')
    const sign = num(g.pnl)==='0' ? 0 : Math.sign(g.pnl)
    el(pnl,'strong',(sign>0?'+':'')+usd(g.pnl),sign>0?'plus':sign<0?'minus':'')
    el(pnl,'span','Details ⌄')
    let built = false
    d.ontoggle = () => {
      if (!d.open || built) return
      built = true
      const log = el(d,'div','','log')
      for (const x of g.trades) {
        if (x.type==='REDEEM' && !showHeld(g)) continue
        const line = el(log,'div')
        el(line,'span',date(x.timestamp))
        el(line,'b',x.type==='REDEEM'?'Redemption':x.side==='BUY'?'Buy':'Sell')
        el(line,'span',num(x.size)+(x.type==='TRADE'?' × '+cents(x.price):' shares'))
        el(line,'span',usd(x.usdc_size))
      }
    }
  }
  function display(root,rows) {
    const bar = el(root,'div','','bar')
    const search = el(bar,'input')
    search.placeholder = 'Search markets'
    search.type = 'search'
    const filter = el(bar,'select')
    const filters = {
      'All trades':()=>true, 'Open':g=>g.open, 'With sales':g=>g.sell,
      'Held to resolution':showHeld, 'Profitable':g=>g.pnl>0, 'Unprofitable':g=>g.pnl<0
    }
    for (const label of Object.keys(filters)) el(filter,'option',label)
    const sort = el(bar,'select')
    for (const label of ['Newest first','Highest spend','Largest gains','Largest losses']) el(sort,'option',label)
    const stats = el(root,'div','','stats')
    const list = el(root,'div')
    const more = el(root,'button','Show more')
    function update() {
      const q = search.value.trim().toLowerCase()
      const items = rows.filter(g=>filters[filter.value](g) &&
        [g.market.title,g.market.outcome,g.market.slug].join(' ').toLowerCase().includes(q))
      if (sort.selectedIndex===1) items.sort((a,b)=>b.cost-a.cost)
      if (sort.selectedIndex>1) {
        const dir = sort.selectedIndex===2 ? -1 : 1
        items.sort((a,b)=>(a.pnl??dir*Infinity)*dir-(b.pnl??dir*Infinity)*dir)
      }
      const sum = key => items.reduce((v,g)=>v+(g[key]||0),0)
      const known = items.filter(g=>Number.isFinite(g.pnl)).length
      stats.replaceChildren()
      for (const [label,value] of [
        ['Outcomes',items.length],['Purchases',usd(sum('cost'))],['Sales',usd(sum('proceeds'))],
        [known===items.length?'P&L':'P&L for '+known+' of '+items.length,known?usd(sum('pnl')):'—']
      ]) {
        const box = el(stats,'div')
        el(box,'small',label)
        el(box,'strong',value)
      }
      list.replaceChildren()
      if (!items.length) el(list,'p',rows.length?'No matches':'No public trades found')
      let i = 0
      more.onclick = () => {
        for (const g of items.slice(i,i+40)) renderRow(list,g)
        i += 40
        more.hidden = i>=items.length
      }
      more.onclick()
    }
    search.oninput = filter.onchange = sort.onchange = update
    update()
    return next => {
      const expanded = new Set([...list.querySelectorAll('details[open]')].map(d=>d.dataset.token))
      const count = list.childElementCount
      rows = next
      update()
      while (!more.hidden && list.childElementCount<count) more.onclick()
      for (const d of list.querySelectorAll('details')) if (expanded.has(d.dataset.token)) d.open = true
    }
  }

  const style = [
    ':host{display:block;min-width:0;container-type:inline-size;font-family:inherit}',
    '*{box-sizing:border-box}main{font-size:14px;line-height:1.45;font-variant-numeric:tabular-nums;--line:color-mix(in srgb,currentColor 13%,transparent);--soft:color-mix(in srgb,currentColor 5%,transparent)}',
    'button,input,select{font:inherit;color:inherit;background:transparent;border:1px solid var(--line);border-radius:9px;padding:8px 11px;min-width:0}option{color:CanvasText;background:Canvas}',
    'button,select,summary{cursor:pointer}button:hover,summary:hover,details[open]{background:var(--soft)}button{font-weight:600}input{flex:1 1 150px}',
    'header,.bar,.stats{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0 16px}header{justify-content:space-between}',
    '.stats{background:var(--soft);border-radius:12px;padding:14px;justify-content:space-around}',
    'small,span,strong{display:block}small,span,.arrow{opacity:.72;font-size:12px}strong{font-size:14px}small{margin:3px 0}.stats strong{font-size:16px}',
    'summary{list-style:none;display:grid;align-items:center;grid-template-columns:minmax(0,2.4fr) 1fr 18px 1.4fr minmax(75px,auto);gap:12px;padding:14px 6px;border-top:1px solid var(--line);overflow-wrap:anywhere}',
    '.market{display:flex;align-items:center;gap:12px;min-width:0}.market>div{min-width:0}.market a{color:inherit;text-decoration:none;margin:0}.market .title{display:block;font-size:13px;font-weight:500;line-height:21px;text-overflow:ellipsis;overflow:hidden;white-space:nowrap}.market a.title:hover{text-decoration:underline}',
    '.market .icon{position:relative;display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:6px;overflow:hidden;background:var(--soft);font-weight:600}.icon img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}',
    '.meta{display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-top:2px;font-weight:500}.badge{background:color-mix(in srgb,currentColor 13%,transparent);padding:2px 6px;border-radius:4px;font-size:12px;font-weight:600}',
    '.arrow{font-size:20px}.pnl{text-align:right}.plus{color:var(--color-badge-success-text,#129862)}.minus{color:var(--color-badge-danger-text,#e64c59)}.warn{color:#bf8520;opacity:1}',
    '.log{padding:10px 14px}.log div{display:grid;grid-template-columns:1fr .8fr 1.3fr .8fr;gap:6px;border-top:1px solid var(--line);padding:7px 0;font-size:12px}.log span:last-child{text-align:right}a{display:inline-block;color:#3988ef;margin-bottom:10px}',
    '@container(max-width:720px){summary{grid-template-columns:1fr auto 1fr}.market{grid-column:1/4}.pnl{grid-column:1/4;display:flex;align-items:center;gap:8px}.pnl span{margin-left:auto}.stats>div{width:46%}.log div{grid-template-columns:1fr 1fr}.log span:last-child{text-align:left}}'
  ].join('')
  let session
  async function load(s) {
    const ticket = s.ticket = {}
    const current = () => s===session && ticket===s.ticket
    const root = s.root
    if (!s.status) {
      const head = el(root,'header')
      s.status = el(head,'b','Looking up profile…')
      el(head,'button','Refresh').onclick = () => load(s)
    }
    const status = s.status
    async function ask(message) {
      const result = await chrome.runtime.sendMessage(message)
      if (!current()) throw Error('Canceled')
      if (result.error) throw Error(result.error)
      return result.value
    }
    try {
      const address = /^0x[a-f0-9]{40}$/i.test(s.handle) ? s.handle :
        [...document.scripts].filter(n=>!n.src && n.textContent.includes('proxyWallet'))
          .map(n=>findWallet(n.textContent,s.handle)).find(Boolean) || await ask({profile:s.handle})
      function show(data) {
        const rows = summarize(data.activity,[...data.closed,...data.open])
        if (s.update) s.update(rows)
        else s.update = display(root,rows)
        s.updated = data.updated
        const count = data.activity.filter(x=>x.type==='TRADE').length
        const word = count === 1 ? 'trade' : 'trades'
        s.caption = 'History · '+num(count)+' '+word
        status.textContent = s.caption + (data.noCache?' · Could not save cache':'')
        status.title = 'Updated '+date(data.updated/1000)
      }
      if (!s.update) {
        const cached = await ask({user:address,cached:true})
        if (cached) show(cached)
      }
      status.textContent = s.update ? s.caption+' · Updating…' : 'Loading history…'
      show(await ask({user:address}))
    } catch (e) {
      if (current()) {
        s.ticket = null
        status.textContent = (s.update ? 'Data as of '+date(s.updated/1000)+'. Refresh failed. ' : 'Could not load history. ')+e.message
      }
    } finally {
      if (current()) s.ticket = null
    }
  }
  function close() {
    if (!session) return
    const s = session
    session = null
    s.host.remove()
    s.tab.remove()
    s.row.removeAttribute('data-pmh-active')
    s.content.removeAttribute('data-pmh-hidden')
    s.row.removeEventListener('click',s.native,true)
  }
  function sync() {
    const path = location.pathname
    const match = path.match(/^\/(?:[a-z]{2}(?:-[a-z]+)?\/)?(?:@|%40|profile\/)([\w.-]+)\/?$/i)
    if (session && (path!==session.path || !session.tab.isConnected || !session.content.isConnected || !session.host.isConnected)) close()
    if (!match || session) return
    // Wait for Polymarket to hydrate both the page and its tab strip.
    if (document.querySelector('#__pm_layout[aria-busy="true"]')) return
    const pair = [...document.querySelectorAll('main button,main [role=tab]')].find(n=>
      /^(Позиции|Positions)$/i.test(n.textContent.trim()) &&
      /^(Активность|Activity)$/i.test(n.nextElementSibling?.textContent.trim()))
    if (!pair || pair.closest('[inert],[data-scroll-fade-initial]')) return
    const row = pair.parentElement
    let wrapper = row.closest('[data-arrow-visibility]') || row
    for (let ancestor = wrapper; ancestor && ancestor!==document.body; ancestor=ancestor.parentElement) {
      if (ancestor.nextElementSibling?.classList.contains('min-h-screen')) {
        wrapper = ancestor
        break
      }
    }
    while (wrapper && wrapper!==document.body && !wrapper.nextElementSibling) wrapper = wrapper.parentElement
    const content = wrapper?.nextElementSibling
    if (!content || !pair.closest('main').contains(content) || content.querySelector('header nav')) return
    const inactive = [pair,pair.nextElementSibling].find(n=>n.className.includes('content-secondary'))
    const tab = el(row,'button','History',(inactive || pair.nextElementSibling).className)
    tab.id = 'pmh-tab'
    tab.type = 'button'
    tab.setAttribute('aria-pressed','false')
    const host = document.createElement('div')
    host.id = 'pmh-panel'
    host.hidden = true
    content.before(host)
    const shadow = host.attachShadow({mode:'open'})
    el(shadow,'style',style+':host([hidden]){display:none!important}')
    const root = el(shadow,'main')
    const s = session = {tab,row,content,host,root,path,handle:match[1]}
    s.native = e => {
      if (tab.contains(e.target) || !e.target.closest('button,[role=tab]')) return
      tab.setAttribute('aria-pressed','false')
      row.removeAttribute('data-pmh-active')
      content.removeAttribute('data-pmh-hidden')
      host.hidden = true
    }
    row.addEventListener('click',s.native,true)
    tab.onclick = () => {
      row.setAttribute('data-pmh-active','')
      content.setAttribute('data-pmh-hidden','')
      tab.setAttribute('aria-pressed','true')
      host.hidden = false
      if (!s.ticket && (!s.updated || Date.now()-s.updated>30000)) load(s)
    }
  }
  sync()
  setInterval(sync,600)
})()
