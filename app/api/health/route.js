import { catalogOnly } from '../../../lib/deployment.mjs';
import { store } from '../../../lib/db.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export function GET() {
  try { if(catalogOnly()) return Response.json({ok:true,mode:'catalog'}); store().products(); return Response.json({ok:true}); }
  catch { return Response.json({ok:false},{status:503}); }
}
