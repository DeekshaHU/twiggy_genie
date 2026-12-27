import express from 'express';
import {StreamableHTTPServerTransport} from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import * as c from './core.js';
import {buildMcp} from './mcp.js';
import {chat} from './agent.js';
const app=express();app.use(express.json(),express.static('public'));
const wrap=fn=>(q,r)=>{try{r.json(fn(q))}catch(e){r.status(400).json({error:e.message})}};
const auth=(q,r,next)=>{q.user=c.userFor(q.headers.authorization?.replace(/^Bearer /i,''));q.user?next():r.status(401).json({error:'Unauthorized'})};
app.post('/api/eval/token',wrap(q=>({token:c.issueToken(c.createUser(q.body))})));
app.post('/api/signup',wrap(q=>({token:c.signup(q.body)})));
app.post('/api/login',wrap(q=>({token:c.login(q.body)})));
app.get('/api/restaurants',auth,wrap(q=>{const f={...q.query};for(const k of ['max_price','min_rating','max_eta']) if(f[k]) f[k]=Number(f[k]);f.veg_only=f.veg_only==='true';return c.search(q.user,f)}));
app.get('/api/restaurants/:id/menu',auth,wrap(q=>c.getMenu(q.user,{restaurant_id:q.params.id})));
app.get('/api/cart',auth,wrap(q=>c.viewCart(q.user)));
app.get('/api/orders/:id',auth,wrap(q=>c.track(q.user,{order_id:q.params.id})));
app.post('/api/chat',auth,async(q,r)=>{
  r.set({'Content-Type':'text/event-stream','Cache-Control':'no-cache'});
  const emit=(type,d)=>r.write(`data: ${JSON.stringify({type,...d})}\n\n`);
  try{emit('done',await chat(q.user,String(q.body.message),emit))}catch(e){emit('error',{message:e.message})}
  r.end();
});
app.post('/mcp',auth,async(q,r)=>{
  const server=buildMcp(q.user),t=new StreamableHTTPServerTransport({sessionIdGenerator:undefined});
  r.on('close',()=>{t.close();server.close()});
  await server.connect(t);await t.handleRequest(q,r,q.body);
});
app.all('/mcp',(q,r)=>r.status(405).end());
app.listen(process.env.PORT||3000,()=>console.log('Twiggy Genie running'));
