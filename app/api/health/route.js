import { store } from '../../../lib/db.mjs';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export function GET() {
  try { store().products(); return Response.json({ok:true}); }
  catch { return Response.json({ok:false},{status:503}); }
}
