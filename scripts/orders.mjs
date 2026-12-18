import { existsSync } from 'node:fs';
import { openStore } from '../lib/db.mjs';
const [command,id,status]=process.argv.slice(2);
const path=process.env.SHOP_DB_PATH || 'data/shop.sqlite';
if(!existsSync(path)) { console.error('Không thấy DB:',path); process.exit(1); }
const shop=openStore(path);
try {
  if(command==='list') console.table(shop.listOrders());
  else if(command==='show' && id) console.log(JSON.stringify(shop.getOrder(id),null,2));
  else if(command==='status' && id && status) { shop.setStatus(id,status); console.log(id,status); }
  else throw new Error('Dùng: list | show <id> | status <id> shipped|cancelled');
} catch(e) { console.error(e.message); process.exitCode=1; }
finally { shop.close(); }
