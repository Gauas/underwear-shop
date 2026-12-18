import { catalogOnly, demoProducts } from '../../../lib/deployment.mjs';
import { store } from '../../../lib/db.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export function GET() {
  return Response.json(catalogOnly()?demoProducts():store().products(),{headers:{'Cache-Control':'no-store'}});
}
