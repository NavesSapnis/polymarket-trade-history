function findWallet(source, handle) {
  const json = source.replaceAll('\\"', '"')
  for (const match of json.matchAll(/"proxyWallet"\s*:\s*"(0x[\da-f]{40})"([^{}]{0,3000})/gi)) {
    const names = match[2].matchAll(/"(?:name|pseudonym)"\s*:\s*"([^"]+)"/g)
    for (const name of names) if (name[1].toLowerCase() === handle.toLowerCase()) return match[1]
  }
}

function summarize(activity, positions) {
  const groups = new Map(), balances = new Map(), special = new Set()
  for (const p of positions) balances.set(p.token_id, p)
  for (const t of activity) {
    if (['MERGE','SPLIT','CONVERSION','CONVERT','TRANSFER'].includes(t.type)) special.add(t.condition_id)
    if (!t.token_id || !['TRADE','REDEEM'].includes(t.type)) continue
    let g = groups.get(t.token_id)
    if (!g) {
      g = {buy:0, cost:0, sell:0, proceeds:0, redeemed:0, payout:0, time:0, trades:[]}
      groups.set(t.token_id, g)
    }
    const n = Number(t.size)
    if (t.type === 'REDEEM') {
      g.redeemed += n
      g.payout += Number(t.usdc_size)
    } else {
      g.market = t
      if (t.side === 'BUY') { g.buy += n; g.cost += n*t.price }
      if (t.side === 'SELL') { g.sell += n; g.proceeds += n*t.price }
    }
    g.time = Math.max(g.time, t.timestamp)
    g.trades.push(t)
  }
  const rows = []
  for (const [id,g] of groups) {
    if (!g.market) continue
    const p = balances.get(id)
    g.pnl = p?.total_pnl
    g.price = p?.current_price
    const resolved = p?.redeemable || p?.status === 'REDEEMABLE'
    g.open = resolved ? 0 : Number(p?.current_size || 0)
    g.held = g.redeemed + (resolved ? Number(p.current_size) : 0)
    g.value = p?.current_value
    g.final = g.payout + (resolved ? Number(p.current_value) : 0)
    g.uncertain = special.has(g.market.condition_id) ||
      Math.abs(g.buy - g.sell - g.held - g.open) > 0.00011 ||
      (!p && !g.redeemed && g.buy > g.sell)
    rows.push(g)
  }
  return rows.sort((a,b) => b.time - a.time)
}
