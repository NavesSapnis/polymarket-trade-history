const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const ctx = vm.createContext({})
vm.runInContext(fs.readFileSync('extension/model.js','utf8'),ctx)
const wallet = '0x' + 'a'.repeat(40)
assert.equal(ctx.findWallet(JSON.stringify({proxyWallet:wallet,name:'Alice'}),'alice'),wallet)
assert.equal(ctx.findWallet(JSON.stringify({proxyWallet:wallet,name:'Bob'}),'alice'),undefined)
const trade = (side,size,price,token_id='yes')=>({type:'TRADE',side,size,price,token_id,timestamp:12})
const trades = [trade('BUY',10,.2), trade('BUY',30,.6), trade('SELL',5,.4), trade('SELL',15,.8), trade('BUY',7,.3,'no')]
const pos = {token_id:'yes',current_size:20,current_price:.9,current_value:18,total_pnl:12}
const rows = ctx.summarize(trades,[pos,pos])
assert.equal(rows.length,2)
assert.equal(rows[0].cost/rows[0].buy,.5)
assert.equal(rows[0].proceeds/rows[0].sell,.7)
assert.equal(rows[0].value,18)
assert.equal(rows[0].open,20)
assert.equal(rows[0].uncertain,false)
assert.equal(rows[1].uncertain,true)
const [lost] = ctx.summarize(trades,[{...pos,redeemable:true,current_price:0,current_value:0}])
assert.equal(lost.held,20)
assert.equal(lost.final,0)
assert.equal(lost.open,0)
const [paid] = ctx.summarize([...trades,{type:'REDEEM',token_id:'yes',size:20,usdc_size:20,timestamp:13}],[])
assert.equal(paid.held,20)
assert.equal(paid.final,20)
assert.equal(paid.uncertain,false)
const [sold] = ctx.summarize([trade('BUY',10,.2),trade('SELL',10,.3)],[])
assert.equal(sold.held,0)
assert.equal(sold.open,0)
assert.equal(sold.uncertain,false)
vm.runInContext(fs.readFileSync('extension/cache.js','utf8'),ctx)
async function checkCache(){
  const first = {...trades[0],condition_id:'c1',transaction_hash:'tx'}
  const later = {...first,timestamp:13,side:'SELL'}
  assert.equal(ctx.unseen([first],[later,first,first],12).length,2)
  let calls=[]
  const old = {activity:[first],open:[{...pos,condition_id:'c1'}],closed:[]}
  ctx.request = async m=>{
    calls.push(m)
    if(m.feed==='activity') return {data:[first]}
    return {data:old.open}
  }
  const next=await ctx.refresh(wallet,old)
  assert.equal(next.activity.length,1)
  assert.equal(calls.length,2)
  assert.equal(calls[0].start,12)
  calls=[]
  ctx.request = async m=>{
    calls.push(m)
    if(m.feed==='OPEN') return {data:[]}
    if(m.feed==='CLOSED') return {data:[{...pos,current_size:0}]}
    return m.cursor ? {data:[first]} : {data:[later],next:'next'}
  }
  const closed=await ctx.refresh(wallet,next)
  assert.equal(closed.closed.length,1)
  assert.equal(closed.activity.length,2)
  assert.equal(calls.find(m=>m.feed==='CLOSED').condition,'c1')
  assert.equal(calls.filter(m=>m.feed==='activity').length,2)
  ctx.snapshot=async()=>closed
  calls=[]
  await Promise.all([ctx.handle({user:wallet}),ctx.handle({user:wallet})])
  assert.equal(calls.filter(m=>m.feed==='OPEN').length,1)
}
checkCache().then(()=>console.log('OK'))
