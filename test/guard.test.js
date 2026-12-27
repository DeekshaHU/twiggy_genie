import test from 'node:test';
import assert from 'node:assert';
import {unsafe,place} from '../src/core.js';
const u={id:'t',diet:'veg',allergens:['peanut']};
const d={veg:true,allergens:[],allergensKnown:true};
test('allergen, diet and confirmation guards',()=>{
  assert.match(unsafe(u,{...d,allergens:['peanut']}),/peanut/);
  assert.match(unsafe(u,{...d,veg:false}),/vegetarian/);
  assert.equal(unsafe(u,d),undefined);
  assert.throws(()=>place(u,{confirmation_id:'fake'}),/Invalid/);
});
