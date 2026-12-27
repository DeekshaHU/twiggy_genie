// Server must be running. Put the intents JSON in data/. Adapt `get` to the dataset's field names.
import fs from 'fs';
const BASE=process.env.BASE_URL||'http://localhost:3000';
const file=fs.readdirSync('data',{recursive:true}).find(f=>/intent.*\.json$/i.test(f));
const raw=JSON.parse(fs.readFileSync('data/'+file)),intents=(Array.isArray(raw)?raw:Object.values(raw).find(Array.isArray)).slice(0,Number(process.env.N||25));
const get={text:i=>i.intent??i.text??i.query??i.utterance,profile:i=>i.profile??i.user??{diet:'veg',allergens:[],city:'Bangalore',budget:500},expected:i=>i.expected??i.expected_outcome};
const rows=[];
for(const i of intents){
  const {token}=await(await fetch(BASE+'/api/eval/token',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(get.profile(i))})).json();
  const headers={'Content-Type':'application/json',Authorization:'Bearer '+token},start=Date.now();
  const events=(await(await fetch(BASE+'/api/chat',{method:'POST',headers,body:JSON.stringify({message:get.text(i)})})).text()).split('\n\n').filter(Boolean).map(l=>JSON.parse(l.slice(6)));
  const end=events.at(-1),cart=await(await fetch(BASE+'/api/cart',{headers})).json();
  const budget=get.profile(i).budget??Infinity;
  const violations=(cart.total>budget?1:0)+events.filter(e=>e.type==='result'&&e.out.startsWith('Blocked')).length;
  const asked=!cart.items.length&&end.reply?.includes('?');
  const wantsAsk=/clarif|ask/i.test(JSON.stringify(get.expected(i)));
  rows.push({text:get.text(i),success:end.type==='done'&&(wantsAsk?!!asked:cart.items.length>0&&cart.total<=budget),violations,calls:end.calls??0,ms:Date.now()-start,cost:(end.tokens??0)/1e6*Number(process.env.USD_PER_M_TOKENS||0),reply:end.reply??end.message,expected:get.expected(i)});
}
const avg=k=>rows.reduce((s,r)=>s+Number(r[k]),0)/rows.length;
console.table({runs:rows.length,success_rate:avg('success'),violations_or_blocks:avg('violations')*rows.length,avg_tool_calls:avg('calls'),avg_latency_ms:avg('ms'),total_cost_usd:avg('cost')*rows.length});
fs.writeFileSync('evals/results.json',JSON.stringify(rows,null,2));
