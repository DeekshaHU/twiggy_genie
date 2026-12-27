import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js';
import {z} from 'zod';
import * as c from './core.js';
const s=z.string(),n=z.number(),b=z.boolean();
const dish=z.object({id:s,name:s,price:n,veg:b,spice:s,allergens:z.array(s),eta_min:n});
const cart={items:z.array(z.object({dish_id:s,name:s,qty:n,price:n,line_total:n})),total:n};
const order={order_id:s,status:s,total:n};
const TOOLS=[
 ['search_restaurants','Search open restaurants and safe dishes. max_price is per dish, max_eta is minutes.',{city:s.optional(),query:s.optional(),cuisine:s.optional(),veg_only:b.optional(),max_price:n.optional(),min_rating:n.optional(),max_eta:n.optional(),spice:s.optional(),exclude_allergens:z.array(s).optional()},{restaurants:z.array(z.object({id:s,name:s,cuisine:s,rating:n,dishes:z.array(dish)}))},c.search],
 ['get_menu','Safe dishes of one restaurant.',{restaurant_id:s},{restaurant:s,open:b,dishes:z.array(dish)},c.getMenu],
 ['add_to_cart','SET the quantity of a dish (0 removes it).',{dish_id:s,quantity:z.number().int().min(0).max(50).optional(),replace_cart:b.optional(),exclude_allergens:z.array(s).optional()},cart,c.addToCart],
 ['view_cart','Show the cart.',{},cart,c.viewCart],
 ['preview_order','Preview the cart. Returns a confirmation id. Show it and wait for the user to say yes.',{confirm_large:b.optional()},{...cart,confirmation_id:s.optional(),over_budget:b.optional(),address:s.optional(),needs_large_confirmation:b.optional(),message:s.optional()},c.preview],
 ['place_order','Place the previewed order, only after the user says yes.',{confirmation_id:s},order,c.place],
 ['track_order','Order status.',{order_id:s},order,c.track],
 ['cancel_order','Cancel before preparation starts.',{order_id:s},order,c.cancel]];
export function buildMcp(user){
  const m=new McpServer({name:'twiggy',version:'1.0.0'});
  for(const [name,description,inputSchema,outputSchema,fn] of TOOLS)
    m.registerTool(name,{description,inputSchema,outputSchema},async a=>{
      try{const out=fn(user,a);return {content:[{type:'text',text:JSON.stringify(out)}],structuredContent:out}}
      catch(e){return {content:[{type:'text',text:e.message}],isError:true}}
    });
  return m;
}
