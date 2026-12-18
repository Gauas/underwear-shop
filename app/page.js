import { store } from '../lib/db.mjs';
import Shop from './shop';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export default function Page() { return <Shop initialProducts={store().products()} />; }
