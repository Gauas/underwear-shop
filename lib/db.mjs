import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createHash, randomUUID } from 'node:crypto';
import { catalog, sizes, shipping } from './catalog.mjs';

export class OrderError extends Error {
  constructor(message, status = 400) { super(message); this.status = status; }
}
export function openStore(filename) {
  if (filename !== ':memory:') {
    filename = resolve(filename);
    mkdirSync(dirname(filename), { recursive: true, mode: 0o700 });
  }
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, data TEXT NOT NULL, price INTEGER NOT NULL CHECK(price > 0));
    CREATE TABLE IF NOT EXISTS stock (
      product_id TEXT NOT NULL REFERENCES products(id), size TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK(quantity >= 0), PRIMARY KEY(product_id,size)
    );
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL,
      customer TEXT NOT NULL, subtotal INTEGER NOT NULL, shipping INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','shipped','cancelled')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS order_items (
      order_id TEXT NOT NULL REFERENCES orders(id), product_id TEXT NOT NULL REFERENCES products(id),
      name TEXT NOT NULL, size TEXT NOT NULL, quantity INTEGER NOT NULL CHECK(quantity > 0),
      price INTEGER NOT NULL, PRIMARY KEY(order_id,product_id,size)
    );
  `);
  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try { const result = fn(); db.exec('COMMIT'); return result; }
    catch (error) { db.exec('ROLLBACK'); throw error; }
  }
  if (!db.prepare('SELECT 1 FROM products LIMIT 1').get()) transaction(() => {
    const add = db.prepare('INSERT OR IGNORE INTO products VALUES (?,?,?)');
    const stock = db.prepare('INSERT OR IGNORE INTO stock VALUES (?,?,?)');
    for (const [i,p] of catalog.entries()) {
      add.run(p.id, JSON.stringify(p), p.price);
      for (const [j,s] of sizes.entries()) stock.run(p.id, s, (i+j)%7===6 ? 0 : 8 + (i+j)%5);
    }
  });
  function products() {
    const variants = db.prepare('SELECT size,quantity FROM stock WHERE product_id=?');
    return db.prepare('SELECT * FROM products ORDER BY rowid').all().map(p => ({
      ...JSON.parse(p.data), price:p.price,
      stock:Object.fromEntries(variants.all(p.id).map(x=>[x.size,x.quantity]))
    }));
  }
  function place(input, key) {
    const { customer, items } = validate(input,key);
    const fingerprint = createHash('sha256').update(JSON.stringify({customer,items})).digest('hex');
    return transaction(() => {
      const prior = db.prepare('SELECT id,fingerprint,subtotal,shipping FROM orders WHERE request_key=?').get(key);
      if (prior) {
        if (prior.fingerprint !== fingerprint) throw new OrderError('Yêu cầu này đã được dùng cho đơn khác.',409);
        return { id:prior.id, subtotal:prior.subtotal, shipping:prior.shipping, total:prior.subtotal+prior.shipping };
      }
      const get = db.prepare('SELECT data,price FROM products WHERE id=?');
      const take = db.prepare('UPDATE stock SET quantity=quantity-? WHERE product_id=? AND size=? AND quantity>=?');
      const lines = items.map(({id,size,qty}) => {
        const product = get.get(id);
        if (!product) throw new OrderError('Sản phẩm không còn trong danh mục.',409);
        const {name} = JSON.parse(product.data);
        if (!take.run(qty,id,size,qty).changes) throw new OrderError(`${name} size ${size} không còn đủ hàng.`,409);
        return { id,size,qty,name,price:product.price };
      });
      const subtotal = lines.reduce((sum,x)=>sum+x.price*x.qty,0);
      const fee = shipping(subtotal), id = 'LO-' + randomUUID().slice(0,18).replaceAll('-','').toUpperCase();
      db.prepare('INSERT INTO orders (id,request_key,fingerprint,customer,subtotal,shipping) VALUES (?,?,?,?,?,?)')
        .run(id,key,fingerprint,JSON.stringify(customer),subtotal,fee);
      const insert = db.prepare('INSERT INTO order_items VALUES (?,?,?,?,?,?)');
      for (const x of lines) insert.run(id,x.id,x.name,x.size,x.qty,x.price);
      return { id,subtotal,shipping:fee,total:subtotal+fee };
    });
  }
  function listOrders() {
    return db.prepare('SELECT id,status,subtotal+shipping AS total,created_at FROM orders ORDER BY rowid DESC LIMIT 100').all();
  }
  function getOrder(id) {
    const row = db.prepare('SELECT id,status,customer,subtotal,shipping,created_at FROM orders WHERE id=?').get(id);
    if (!row) throw new Error('Không tìm thấy đơn.');
    return { ...row, customer: JSON.parse(row.customer), items:db.prepare('SELECT name,size,quantity,price FROM order_items WHERE order_id=?').all(id) };
  }
  function setStatus(id,status) {
    if (!['shipped','cancelled'].includes(status)) throw new Error('Trạng thái phải là shipped hoặc cancelled.');
    transaction(() => {
      if (!db.prepare("UPDATE orders SET status=? WHERE id=? AND status='pending'").run(status,id).changes) throw new Error('Chỉ thay đổi đơn pending.');
      if (status === 'cancelled') db.prepare(`UPDATE stock SET quantity=quantity + (
        SELECT quantity FROM order_items WHERE order_id=? AND product_id=stock.product_id AND size=stock.size
      ) WHERE EXISTS (SELECT 1 FROM order_items WHERE order_id=? AND product_id=stock.product_id AND size=stock.size)`).run(id,id);
    });
  }
  return { products,place,listOrders,getOrder,setStatus,close:()=>db.close() };
}
function validate(input,key) {
  if (typeof key !== 'string' || !/^[a-f0-9-]{36}$/i.test(key)) throw new OrderError('Thiếu mã gửi đơn hợp lệ.');
  const raw = input?.customer;
  const clean = (value,max,min) => {
    if (typeof value !== 'string') throw new OrderError('Kiểm tra lại thông tin nhận hàng.');
    const text = value.trim();
    if (text.length < min || text.length > max) throw new OrderError('Kiểm tra lại thông tin nhận hàng.');
    return text;
  };
  const phone = clean(raw?.phone,24,9).replace(/[ .-]/g,'');
  if (!/^(?:0\d{9}|\+84\d{9})$/.test(phone)) throw new OrderError('Số điện thoại Việt Nam không hợp lệ.');
  const customer = { name:clean(raw?.name,80,2),phone,address:clean(raw?.address,240,8),note:clean(raw?.note??'',300,0) };
  if (!Array.isArray(input?.items) || input.items.length < 1 || input.items.length > 30) throw new OrderError('Giỏ hàng không hợp lệ.');
  const unique = new Set();
  const items = input.items.map(item => {
    const {id,size,qty} = item ?? {};
    if (typeof id !== 'string' || !/^[a-z]+-\d{2}$/.test(id) || !sizes.includes(size) || !Number.isInteger(qty) || qty<1 || qty>10 || unique.has(id+size))
      throw new OrderError('Số lượng hoặc kích cỡ không hợp lệ.');
    unique.add(id+size);
    return {id,size,qty};
  }).sort((a,b)=>(a.id+a.size).localeCompare(b.id+b.size));
  if(items.reduce((n,x)=>n+x.qty,0)>30) throw new OrderError('Tối đa 30 sản phẩm mỗi đơn.');
  return {customer,items};
}
export const store = () => globalThis.__lopStore ??= openStore(process.env.SHOP_DB_PATH || 'data/shop.sqlite');
