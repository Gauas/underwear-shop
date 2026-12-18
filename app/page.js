import { catalogOnly, demoProducts } from '../lib/deployment.mjs';
import { store } from '../lib/db.mjs';
import Shop from './shop';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default function Page() { const demo=catalogOnly(); return <Shop initialProducts={demo?demoProducts():store().products()} demo={demo} />; }
