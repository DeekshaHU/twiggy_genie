import crypto from 'crypto';
import fs from 'fs';
import {restaurants,dishes,list} from './data.js';
export const db=fs.existsSync('state.json')?JSON.parse(fs.readFileSync('state.json')):{users:{},tokens:{},carts:{},orders:{},confirms:{}};
const save=()=>fs.writeFileSync('state.json',JSON.stringify(db));
const uid=()=>crypto.randomUUID();
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const fail=m=>{throw Error(m)};

export function createUser(p){
  if(!['veg','jain','eggetarian','nonveg'].includes(p.diet)) fail('diet must be veg, jain, eggetarian or nonveg');
  const u={id:uid(),diet:p.diet,allergens:list(p.allergens),city:String(p.city??''),budget:Number(p.budget)||500,address:String(p.address??''),lat:p.lat,lng:p.lng,email:p.email,pass:p.pass};
  db.users[u.id]=u;return u;
}
export function issueToken(u){const t=crypto.randomBytes(24).toString('hex');db.tokens[sha(t)]=u.id;save();return t}
export const userFor=t=>db.users[db.tokens[sha(t||'')]];
const hashPw=(pw,salt=crypto.randomBytes(16).toString('hex'))=>salt+':'+crypto.scryptSync(pw,salt,32).toString('hex');
export function signup(p){
  if(!p.email||String(p.password).length<8) fail('Email and a password of 8+ characters required');
  if(Object.values(db.users).some(u=>u.email===p.email)) fail('Email already registered');
  return issueToken(createUser({...p,pass:hashPw(p.password)}));
}
export function login({email,password}){
  const u=Object.values(db.users).find(u=>u.email===email&&u.pass);
  if(!u||hashPw(String(password),u.pass.split(':')[0])!==u.pass) fail('Wrong email or password');
  return issueToken(u);
}

// Guardrail: every read and write of a dish passes through this. Unknown data fails closed.
export function unsafe(u,d,extra=[]){
  const avoid=[...u.allergens,...list(extra)];
  if(avoid.length&&!d.allergensKnown) return 'allergen information is missing';
  const hit=avoid.find(a=>d.allergens.some(x=>x.includes(a)||a.includes(x)));
  if(hit) return `contains ${hit}`;
  if(u.diet==='veg'&&!d.veg) return 'not vegetarian';
  if(u.diet==='jain'&&!(d.veg&&d.jain)) return 'not Jain';
  if(u.diet==='eggetarian'&&!d.veg&&!d.egg) return 'contains meat or fish';
}
const km=(a,b)=>{const r=Math.PI/180;return 12742*Math.asin(Math.sqrt(Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lng-a.lng)*r/2)**2))};
function home(u){
  if(u.lat&&u.lng) return u;
  const c=[...restaurants.values()].filter(r=>r.city.toLowerCase()===u.city.toLowerCase());
  return {lat:c.reduce((s,r)=>s+r.lat,0)/c.length,lng:c.reduce((s,r)=>s+r.lng,0)/c.length};
}
const eta=(u,r,prep)=>Math.round(prep+(km(home(u),r)/25*60||15));
export function isOpen(r){
  if(r.isOpen!==undefined) return !/^(false|0|no)$/i.test(String(r.isOpen));
  if(!r.opens||!r.closes) return true;
  const now=new Date().toLocaleTimeString('en-GB',{timeZone:'Asia/Kolkata'}).slice(0,5);
  const o=String(r.opens).padStart(5,'0'),c=String(r.closes).padStart(5,'0');
  return o<c?now>=o&&now<c:now>=o||now<c;
}
const view=(u,d)=>({id:d.id,name:d.name,price:d.price,veg:d.veg,spice:d.spice,allergens:d.allergens,eta_min:eta(u,restaurants.get(d.restaurant_id),d.prep)});
const menu=(u,id,extra)=>[...dishes.values()].filter(d=>d.restaurant_id===id&&!unsafe(u,d,extra)).map(d=>view(u,d));

export function search(u,f={}){
  const city=(f.city||u.city).toLowerCase(),q=f.query?.toLowerCase();
  const out=[];
  for(const r of restaurants.values()){
    if(r.city.toLowerCase()!==city||!isOpen(r)||r.rating<(f.min_rating??0)||(f.cuisine&&!r.cuisine.includes(f.cuisine.toLowerCase()))) continue;
    const m=menu(u,r.id,f.exclude_allergens).filter(d=>(!f.veg_only||d.veg)&&d.price<=(f.max_price??Infinity)&&d.eta_min<=(f.max_eta??Infinity)&&(!f.spice||d.spice.toLowerCase()===f.spice.toLowerCase())&&(!q||`${d.name} ${r.name}`.toLowerCase().includes(q)));
    if(m.length) out.push({id:r.id,name:r.name,cuisine:r.cuisine,rating:r.rating,dishes:m.slice(0,4)});
  }
  return {restaurants:out.sort((a,b)=>b.rating-a.rating).slice(0,5)};
}
export function getMenu(u,{restaurant_id}){
  const r=restaurants.get(restaurant_id)??fail('Unknown restaurant');
  return {restaurant:r.name,open:isOpen(r),dishes:menu(u,r.id).slice(0,40)};
}
export function viewCart(u){
  const items=Object.entries(db.carts[u.id]??{}).map(([id,qty])=>{const d=dishes.get(id);return {dish_id:id,name:d.name,qty,price:d.price,line_total:qty*d.price}});
  return {items,total:items.reduce((s,i)=>s+i.line_total,0)};
}
export function addToCart(u,{dish_id,quantity=1,replace_cart,exclude_allergens}){
  const d=dishes.get(dish_id)??fail('Unknown dish');
  const cart=replace_cart?{}:{...db.carts[u.id]};
  if(quantity>0){
    const why=unsafe(u,d,exclude_allergens);if(why) fail(`Blocked: ${d.name} ${why}`);
    if(!isOpen(restaurants.get(d.restaurant_id))) fail('Restaurant is closed');
    if(Object.keys(cart).some(i=>dishes.get(i).restaurant_id!==d.restaurant_id)) fail('Cart has another restaurant. Ask the user, then set replace_cart.');
    cart[dish_id]=quantity;
  } else delete cart[dish_id];
  db.carts[u.id]=cart;save();return viewCart(u);
}
function check(u){
  const c=viewCart(u);if(!c.items.length) fail('Cart is empty');
  for(const i of c.items){const d=dishes.get(i.dish_id),why=unsafe(u,d);if(why) fail(`Blocked: ${d.name} ${why}`);if(!isOpen(restaurants.get(d.restaurant_id))) fail('Restaurant is closed')}
  return c;
}
export function preview(u,{confirm_large}={}){
  const c=check(u);
  if(c.total>2000&&!confirm_large) return {...c,needs_large_confirmation:true,message:'Total is above ₹2,000. Ask the user, then call again with confirm_large=true.'};
  const id=uid();
  db.confirms[id]={user:u.id,cart:sha(JSON.stringify(c)),expires:Date.now()+10*60e3};save();
  return {...c,confirmation_id:id,over_budget:c.total>u.budget,address:u.address};
}
export function place(u,{confirmation_id}){
  const k=db.confirms[confirmation_id];
  if(!k||k.user!==u.id||k.expires<Date.now()) fail('Invalid or expired confirmation id. Run preview_order again.');
  const c=check(u);
  if(sha(JSON.stringify(c))!==k.cart) fail('Cart changed after preview. Run preview_order again.');
  const id=uid();
  db.orders[id]={user:u.id,...c,placed:Date.now()};
  delete db.confirms[confirmation_id];delete db.carts[u.id];save();
  return track(u,{order_id:id});
}
const STAGES=['PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED'];
export function track(u,{order_id}){
  const o=db.orders[order_id];if(!o||o.user!==u.id) fail('Order not found');
  const status=o.cancelled?'CANCELLED':STAGES[Math.min(4,Math.floor((Date.now()-o.placed)/Number(process.env.STAGE_MS||30000)))];
  return {order_id,status,total:o.total};
}
export function cancel(u,a){
  if(!['PLACED','ACCEPTED'].includes(track(u,a).status)) fail('Too late to cancel');
  db.orders[a.order_id].cancelled=true;save();return track(u,a);
}
