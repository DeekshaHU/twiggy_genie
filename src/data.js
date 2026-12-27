import fs from 'fs';
// Tolerant loader: adjust the key lists if the dataset README uses other names.
const pick=(o,...k)=>k.map(x=>o[x]).find(v=>v!==undefined&&v!==null);
const bool=v=>v===true||/^(true|yes|1|veg)$/i.test(String(v));
export const list=v=>(Array.isArray(v)?v:String(v??'').split(/[,;|]/)).map(s=>String(s).trim().toLowerCase().replace(/s$/,'')).filter(s=>s&&s!=='none');
function load(word){
  const files=fs.readdirSync('data',{recursive:true});
  const f=files.find(n=>new RegExp(word+'[^/]*\\.json$','i').test(n));
  if(!f) throw Error(`Put the dataset JSON for ${word} in data/`);
  const j=JSON.parse(fs.readFileSync('data/'+f));
  return Array.isArray(j)?j:Object.values(j).find(Array.isArray);
}
export const restaurants=new Map(load('restaurant').map(r=>{const loc=r.location??r;return [String(pick(r,'id','restaurant_id')),{
  id:String(pick(r,'id','restaurant_id')),name:String(r.name),city:String(pick(r,'city')??loc.city??''),
  cuisine:list(pick(r,'cuisine','cuisines')).join(', '),rating:Number(pick(r,'rating')??0),
  lat:Number(pick(loc,'lat','latitude')),lng:Number(pick(loc,'lng','lon','longitude')),
  isOpen:pick(r,'is_open','open'),opens:pick(r,'opens_at','open_time','opening_time'),closes:pick(r,'closes_at','close_time','closing_time')}]}));
export const dishes=new Map(load('dish|menu').map(d=>{const al=pick(d,'allergens');const veg=pick(d,'is_veg','veg','diet','type');return [String(pick(d,'id','dish_id')),{
  id:String(pick(d,'id','dish_id')),restaurant_id:String(d.restaurant_id),name:String(d.name).slice(0,80),
  price:Number(d.price),veg:bool(veg),egg:/egg|omelet/i.test(`${veg} ${d.name} ${al}`),
  jain:bool(pick(d,'is_jain','jain','jain_friendly')),spice:String(pick(d,'spice_level','spice')??''),
  allergens:list(al),allergensKnown:al!==undefined&&al!==null,prep:Number(pick(d,'prep_time','prep_time_min','prep_time_mins')??20)}]}));
