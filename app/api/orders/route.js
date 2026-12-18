import { catalogOnly } from '../../../lib/deployment.mjs';
import { OrderError, store } from '../../../lib/db.mjs';
export const runtime = 'nodejs';
const maxBytes = 16_384;

async function readOrder(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json'))
    throw new OrderError('Chỉ nhận JSON.',415);
  if (Number(request.headers.get('content-length')) > maxBytes) throw new OrderError('Đơn hàng quá dài.',413);
  if (!request.body) throw new OrderError('Thiếu thông tin đơn hàng.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let length=0, text='';
  try {
    while(true) {
      const {value,done}=await reader.read();
      if(done) break;
      length+=value.byteLength;
      if(length>maxBytes) { await reader.cancel(); throw new OrderError('Đơn hàng quá dài.',413); }
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch(error) {
    if(error instanceof OrderError) throw error;
    throw new OrderError('Thông tin đơn hàng không hợp lệ.');
  } finally { reader.releaseLock(); }
}
export async function POST(request) {
  const headers={'Cache-Control':'no-store'};
  if(catalogOnly()) return Response.json({error:'Bản demo chỉ xem sản phẩm, không nhận đơn.'},{status:403,headers});
  try {
    const input=await readOrder(request);
    return Response.json(store().place(input,request.headers.get('idempotency-key')),{status:201,headers});
  } catch(error) {
    if(error instanceof OrderError) return Response.json({error:error.message},{status:error.status,headers});
    console.error('Unable to place order',error.code ?? error.name);
    return Response.json({error:'Chưa tạo được đơn. Thử lại với cùng thông tin.'},{status:503,headers});
  }
}
