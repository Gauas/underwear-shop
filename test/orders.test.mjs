import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { openStore } from '../lib/db.mjs';
const customer={name:'Người Kiểm Thử',phone:'0900000000',address:'Địa chỉ giả lập, không giao'};
const item={id:'form-01',size:'M',qty:2};
function setup(t){const db=openStore(':memory:');t.after(()=>db.close());return db;}
test('saves the order at server prices, and retry reserves stock once',t=>{
  const db=setup(t), key=randomUUID();
  const initial=db.products()[0].stock.M;
  const order=db.place({customer,items:[{...item,price:1}],subtotal:1},key);
  assert.equal(order.total,343000);
  assert.equal(db.products()[0].stock.M,initial-2);
  assert.deepEqual(db.place({customer,items:[item]},key),order);
  assert.equal(db.listOrders().length,1);
  assert.throws(()=>db.place({customer,items:[{...item,qty:1}]},key),{status:409});
  assert.equal(db.getOrder(order.id).customer.phone,customer.phone);
});
test('insufficient stock rolls the entire cart back',t=>{
  const db=setup(t), initial=db.products()[0].stock.M;
  assert.throws(()=>db.place({customer,items:[item,{id:'air-06',size:'M',qty:1}]},randomUUID()),{status:409});
  assert.equal(db.products()[0].stock.M,initial);
  assert.equal(db.listOrders().length,0);
});
test('rejects invalid size, qty, phone and duplicate lines',t=>{
  const db=setup(t);
  for(const items of [[{...item,size:'XXXL'}],[{...item,qty:-1}],[item,item],null])
    assert.throws(()=>db.place({customer,items},randomUUID()),{status:400});
  assert.throws(()=>db.place({customer:{...customer,phone:'abc'},items:[item]},randomUUID()),{status:400});
});
test('free shipping and cancellation restores stock once',t=>{
  const db=setup(t), initial=db.products()[0].stock.M;
  const order=db.place({customer,items:[{...item,qty:3}]},randomUUID());
  assert.equal(order.shipping,0);
  db.setStatus(order.id,'cancelled');
  assert.equal(db.products()[0].stock.M,initial);
  assert.throws(()=>db.setStatus(order.id,'cancelled'));
  assert.equal(db.getOrder(order.id).status,'cancelled');
});
