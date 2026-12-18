import { store } from '../../../lib/db.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json(store().products(),{headers:{'Cache-Control':'no-store'}});
}
