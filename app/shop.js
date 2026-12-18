'use client';
import { useEffect, useRef, useState } from 'react';
import { money, shipping, sizes } from '../lib/catalog.mjs';

const labels=['Tất cả','Boxer','Trunk','Brief'];
function Art({p}) {
  const fit=p.category==='Boxer'? 'M36 48Q109 33 184 48L199 139Q173 155 128 149L110 126L93 149Q49 155 21 139Z' : p.category==='Trunk'? 'M36 48Q109 33 184 48L195 119Q164 134 126 127L110 113L94 127Q56 135 25 119Z' :'M33 48Q109 33 187 48L191 83Q164 86 141 123Q110 143 79 123Q56 86 29 83Z';
  return <svg role="img" aria-label={p.name+' màu '+p.color} viewBox="0 0 220 185" className="garment">
    <defs><linearGradient id={'light-'+p.id} x2="0.9" y2="1"><stop stopColor="white" stopOpacity=".17"/><stop offset=".48" stopColor="white" stopOpacity="0"/><stop offset="1" stopOpacity=".30"/></linearGradient></defs>
    <ellipse cx="110" cy="155" rx="79" ry="11" fill="#1b1b17" opacity=".12"/>
    <path d={fit} fill={p.hex}/><path d={fit} fill={'url(#light-'+p.id+')'}/>
    <path d="M34 44Q109 29 186 44L189 62Q110 52 31 62Z" fill={p.hex}/>
    <path d="M33 57Q110 45 188 57M36 48Q110 35 185 48" fill="none" stroke="#fff" strokeOpacity=".27" strokeDasharray="2 2"/>
    <path d="M91 62Q82 102 109 125Q136 102 129 62M108 65Q102 93 110 111" fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="1.3"/>
    <text x="110" y="49" textAnchor="middle" fontSize="8" fill="#fff" opacity=".78" fontWeight="bold" letterSpacing="1">LỚP.</text>
  </svg>;
}
function Dialog({children,onClose,label}) {
  const ref=useRef(null);
  useEffect(()=> { const d=ref.current; d.showModal(); return ()=>d.close(); },[]);
  return <dialog ref={ref} aria-label={label} onCancel={e=>{e.preventDefault();onClose();}} onClick={e=>{if(e.target===e.currentTarget) onClose();}}>
    <div className="drawer"><button className="close" aria-label="Đóng" onClick={onClose}>×</button>{children}</div>
  </dialog>;
}
const getCart=(p)=>{try{
  const raw=JSON.parse(localStorage.getItem('lop-cart-v1')??'[]');
  return Array.isArray(raw)?raw.filter((x,i)=>x && p.some(y=>y.id===x.id)&&sizes.includes(x.size)&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=10&&raw.findIndex(y=>y?.id===x.id&&y?.size===x.size)===i).slice(0,30):[];
}catch{return [];}};
export default function Shop({initialProducts,demo=false}) {
  const [products,setProducts]=useState(initialProducts), [category,setCategory]=useState('Tất cả'), [query,setQuery]=useState('');
  const [cart,setCart]=useState([]),[loaded,setLoaded]=useState(false),[panel,setPanel]=useState(null),[productId,setProductId]=useState(null),[size,setSize]=useState('');
  const [customer,setCustomer]=useState({name:'',phone:'',address:'',note:''});
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[receipt,setReceipt]=useState(null);
  const lock=useRef(false), lastRequest=useRef(null);
  useEffect(()=>{setCart(getCart(initialProducts));setLoaded(true);},[initialProducts]);
  useEffect(()=>{if(loaded) try{localStorage.setItem('lop-cart-v1',JSON.stringify(cart));}catch{}},[cart,loaded]);
  const count=cart.reduce((sum,x)=>sum+x.qty,0);
  const find=(id)=>products.find(p=>p.id===id);
  const subtotal=cart.reduce((n,x)=>n+(find(x.id)?.price??0)*x.qty,0);
  const p=find(productId);
  const choose=(id)=>{setProductId(id);setSize('');setError('');setPanel('product');};
  const setQty=(id,size,qty)=>setCart(prev=>{
    if(qty<1) return prev.filter(x=>x.id!==id||x.size!==size);
    const match=prev.find(x=>x.id===id&&x.size===size);
    if(qty>Math.min(find(id)?.stock[size]??0,10)||prev.reduce((sum,x)=>sum+x.qty,0)-(match?.qty??0)+qty>30) return prev;
    return match? prev.map(x=>x===match?{...x,qty}:x):[...prev,{id,size,qty}];
  });
  const selectedQty=cart.find(x=>x.id===p?.id&&x.size===size)?.qty??0;
  const cannotAdd=!size||count>=30||selectedQty>=Math.min(p?.stock[size]??0,10);
  async function place(e) {
    e.preventDefault();
    if(demo || lock.current || !cart.length) return;
    lock.current=true;setBusy(true);setError('');
    const payload=JSON.stringify({customer,items:cart});
    try {
      if(lastRequest.current?.payload!==payload) lastRequest.current={payload,key:crypto.randomUUID()};
      const res=await fetch('/api/orders',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':lastRequest.current.key},body:payload,signal:AbortSignal.timeout(15000)});
      const out=await res.json();
      if(!res.ok) {
        if(res.status===409) {
          try { const fresh=await fetch('/api/products',{cache:'no-store',signal:AbortSignal.timeout(5000)}); if(fresh.ok) setProducts(await fresh.json()); } catch{}
        }
        setError(out.error || 'Không gửi được đơn. Thử lại nhé.');return;
      }
      if(typeof out.id!=='string') throw new Error('Missing receipt');
      setProducts(old=>old.map(product=>({...product,stock:Object.fromEntries(Object.entries(product.stock).map(([s,n])=>[s,Math.max(0,n-(cart.find(x=>x.id===product.id&&x.size===s)?.qty??0))]))})));
      setCart([]);setCustomer({name:'',phone:'',address:'',note:''});lastRequest.current=null;
      setReceipt(out);setPanel('receipt');
    } catch { setError('Chưa nhận được phản hồi. Bấm đặt lại với cùng thông tin để không tạo trùng đơn.'); }
    finally {lock.current=false;setBusy(false);}
  }
  const normalize=(s)=>s.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{Diacritic}/gu,'').replaceAll('đ','d');
  const visible=products.filter(p=>(category==='Tất cả'||p.category===category)&&normalize(p.name+' '+p.color).includes(normalize(query.trim())));
  return <>
    <div className="strip">{demo?'Bản demo · Sản phẩm mẫu, chưa nhận đơn':<>Giao kín đáo · Miễn phí vận chuyển từ {money(399000)}</>}</div>
    <header className="wrap header"><a href="#" className="wordmark" aria-label="Lớp, trang chủ">LỚP<span>.</span></a><nav aria-label="Điều hướng"><a href="#san-pham">Sản phẩm</a><a href="#chinh-sach">Giao hàng</a></nav><button onClick={()=>{setError('');setPanel('cart');}} className="cart-button">Giỏ hàng <b>{count}</b></button></header>
    <main>
      <section className="hero wrap">
        <div className="hero-copy"><div className="eyebrow"><i/> THE DAILY LAYER / 01</div><h1>Mặc thoải mái.<br/><em>Sống nhẹ hơn.</em></h1><p>Đồ lót nam cho những ngày bình thường. Phom gọn, vải mềm, không cần nghĩ nhiều.</p><a className="primary" href="#san-pham">Xem bộ sưu tập <span>↘</span></a></div>
        <div className="hero-art"><span className="hero-mark" aria-hidden="true">01</span><Art p={{...initialProducts[0],id:'hero'}}/><div className="hero-caption"><span>FORM SERIES</span><span>COTTON STRETCH / 01</span></div></div>
      </section>
      <section className="wrap collection" id="san-pham">
        <div className="eyebrow"><i/> BỘ SƯU TẬP 01</div><h2>Chọn lớp đầu tiên<span>.</span></h2>
        <div className="filters"><div className="tabs" aria-label="Dáng quần">{labels.map(x=><button key={x} aria-pressed={category===x} onClick={()=>setCategory(x)}>{x}</button>)}</div><label className="search"><span aria-hidden="true">⌕</span><input type="search" aria-label="Tìm sản phẩm" placeholder="Tìm theo tên hoặc màu…" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
        <div className="grid">{visible.map((p,i)=><article className="tile" key={p.id}>
          <button className="tile-visual" style={{background:p.background}} onClick={()=>choose(p.id)} aria-label={'Xem '+p.name}><span>{p.category.toUpperCase()} / {String(i+1).padStart(2,'0')}</span><Art p={p}/><b aria-hidden="true">↗</b></button>
          <div className="tile-info"><div><h3><button onClick={()=>choose(p.id)}>{p.name}</button></h3><small><i style={{background:p.hex}}/>{p.color}</small></div><strong>{money(p.price)}</strong></div>
        </article>)}</div>
        {!visible.length&&<p role="status" className="empty">Không tìm thấy sản phẩm. Thử màu khác nhé.</p>}
      </section>
      <section className="wrap policy" id="chinh-sach"><div><b>01 / Giao kín đáo</b><p>Đóng gói không ghi tên sản phẩm.</p></div><div><b>02 / Trả tiền khi nhận</b><p>Thanh toán COD, không cần thẻ.</p></div><div><b>03 / Kiểm tra trước khi đặt</b><p>Chọn đúng kích cỡ trước khi gửi đơn.</p></div></section>
    </main>
    <footer className="wrap footer"><a className="wordmark" href="#">LỚP<span>.</span></a><small>Đồ lót nam mặc mỗi ngày.</small></footer>
    {panel&&<Dialog label={panel==='product'?'Chi tiết sản phẩm':panel==='receipt'?'Xác nhận đơn hàng':'Giỏ hàng và thanh toán'} onClose={()=>{if(!busy)setPanel(null);}}>
      {panel==='product'&&p&&<>
        <div className="detail-art" style={{background:p.background}}><Art p={p}/></div><div className="eyebrow">{p.category} / {p.color}</div><h2>{p.name}</h2><strong>{money(p.price)}</strong><p>{p.description}</p><small>{p.material}</small>
        <fieldset><legend>Chọn size</legend><div className="tabs">{sizes.map(s=><button key={s} disabled={!p.stock[s]} aria-pressed={size===s} onClick={()=>setSize(s)}>{s}</button>)}</div></fieldset>
        <details><summary>Bảng size theo vòng eo</summary><p>S: 68–73 · M: 74–79 · L: 80–85 · XL: 86–91 · XXL: 92–98 cm.</p></details>
        <button className="primary full" disabled={cannotAdd} onClick={()=>{setQty(p.id,size,selectedQty+1);setPanel('cart');}}>{size && cannotAdd?'Không thể thêm số lượng':'Thêm vào giỏ'}</button>
      </>}
      {(panel==='cart'||panel==='checkout')&&<>
        <div className="eyebrow">LỚP. / {panel==='cart'?'GIỎ HÀNG':'THANH TOÁN COD'}</div><h2>{panel==='cart'?'Giỏ hàng':'Thông tin nhận hàng'}</h2>
        {cart.length===0?<><p>Giỏ hàng còn trống.</p><button className="primary full" onClick={()=>setPanel(null)}>Tiếp tục xem đồ</button></>:<>
          {panel==='cart'&&<ul className="lines">{cart.map(x=>{const product=find(x.id);return <li key={x.id+x.size}><div><strong>{product.name}</strong><p>{x.size} · {money(product.price)}</p><button className="muted" onClick={()=>setQty(x.id,x.size,0)}>Xóa</button></div><div className="quantity"><button aria-label={'Giảm '+product.name+' '+x.size} onClick={()=>setQty(x.id,x.size,x.qty-1)}>−</button><span>{x.qty}</span><button aria-label={'Tăng '+product.name+' '+x.size} disabled={count>=30||x.qty>=Math.min(10,product.stock[x.size])} onClick={()=>setQty(x.id,x.size,x.qty+1)}>+</button></div></li>;})}</ul>}
          <div className="totals"><span>Tạm tính<strong>{money(subtotal)}</strong></span><span>Phí vận chuyển<strong>{shipping(subtotal)?money(shipping(subtotal)):'Miễn phí'}</strong></span><span>Tổng COD<strong>{money(subtotal+shipping(subtotal))}</strong></span></div>
          {demo?<p role="status">Bản demo cho thử giỏ hàng, không nhận đơn.</p>:panel==='cart'?<button className="primary full" onClick={()=>{setError('');setPanel('checkout');}}>Đặt hàng COD <span>→</span></button>:<form onSubmit={place}>
            <fieldset disabled={busy} className="checkout-fields">
            <label>Họ và tên<input autoComplete="name" required minLength="2" maxLength="80" value={customer.name} onChange={e=>setCustomer({...customer,name:e.target.value})}/></label>
            <label>Số điện thoại<input type="tel" autoComplete="tel" required maxLength="24" value={customer.phone} onChange={e=>setCustomer({...customer,phone:e.target.value})}/></label>
            <label>Địa chỉ đầy đủ<textarea autoComplete="street-address" required minLength="8" maxLength="240" rows="2" value={customer.address} onChange={e=>setCustomer({...customer,address:e.target.value})}/></label>
            <label>Ghi chú (không bắt buộc)<textarea maxLength="300" rows="2" value={customer.note} onChange={e=>setCustomer({...customer,note:e.target.value})}/></label>
            <small>Thông tin nhận hàng chỉ dùng để xử lý và giao đơn.</small>
            {error&&<p role="alert" className="error">{error}</p>}
            <button type="submit" className="primary full">{busy?'Đang gửi…':'Xác nhận đặt hàng'}</button>
            <button type="button" className="muted" onClick={()=>setPanel('cart')}>← Về giỏ hàng</button>
            </fieldset>
          </form>}
        </>}
      </>}
      {panel==='receipt'&&receipt&&<><div className="eyebrow">ĐƠN HÀNG ĐÃ LƯU</div><h2>Đặt hàng thành công.</h2><p>Mã đơn <strong>{receipt.id}</strong></p><p>Thanh toán khi nhận hàng: <strong>{money(receipt.total)}</strong>.</p><button className="primary full" onClick={()=>setPanel(null)}>Về cửa hàng</button></>}
    </Dialog>}
  </>;
}
