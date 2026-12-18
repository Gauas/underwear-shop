import { catalog, sizes } from './catalog.mjs';

export function catalogOnly() {
  return process.env.SHOP_CATALOG_BUILD === '1' || process.env.VERCEL === '1';
}

export function demoProducts() {
  return catalog.map((p,i)=>({
    ...p, stock:Object.fromEntries(sizes.map((s,j)=>[s,(i+j)%7===6 ? 0 : 8+(i+j)%5]))
  }));
}
