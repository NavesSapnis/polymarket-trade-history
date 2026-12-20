importScripts('model.js','cache.js')

async function request(m) {
  let url
  if (m.profile && /^[\w.-]{1,100}$/.test(m.profile)) {
    url = new URL('https://polymarket.com/@' + m.profile)
  } else {
    if (!/^0x[\da-f]{40}$/i.test(m.user) ||
        !['activity', 'OPEN', 'CLOSED', 'REDEEMABLE'].includes(m.feed)) throw Error('Invalid request')
    const trades = m.feed === 'activity'
    url = new URL('https://data-api.polymarket.com/v2/' + (trades ? 'activity' : 'positions'))
    url.searchParams.set('user', m.user)
    url.searchParams.set('limit', trades ? 500 : 100)
    if (!trades) url.searchParams.set('status', m.feed)
    if (trades && m.start) url.searchParams.set('start', m.start)
    if (!trades && m.condition) url.searchParams.set('condition', m.condition)
    if (m.cursor) url.searchParams.set('cursor', m.cursor)
  }
  for (let i = 0; ; i++) {
    const response = await fetch(url, {credentials:'omit', cache:'no-store', signal:AbortSignal.timeout(20000)})
    if (response.ok) {
      if (m.profile) {
        const wallet = findWallet(await response.text(), m.profile)
        if (!wallet) throw Error('Could not find the profile address. Reload the page.')
        return wallet
      }
      const {data, pagination} = await response.json()
      if (!Array.isArray(data) || !pagination || (pagination.has_more && !pagination.next_cursor))
        throw Error('Incomplete response from Polymarket')
      return {data:data.map(compactRecord), next: pagination.next_cursor}
    }
    if (i >= 2 || (response.status !== 429 && response.status < 500))
      throw Error('Polymarket returned HTTP ' + response.status)
    await new Promise(done => setTimeout(done, 1000 * (i+1)))
  }
}

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  handle(message).then(value => respond({value}), e => respond({error:e.message}))
  return true
})
