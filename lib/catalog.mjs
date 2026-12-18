export const sizes = ['S', 'M', 'L', 'XL', 'XXL'];
export const catalog = [
  { id:'form-01', name:'Boxer Form 01', category:'Boxer', color:'Đen than', hex:'#30312f', background:'#e9e5da', price:159000, description:'Dáng ôm vừa, cạp mềm và ống không cuộn. Mặc cả ngày, từ bàn làm việc tới phòng tập.', material:'95% cotton, 5% elastane' },
  { id:'day-02', name:'Trunk Day 02', category:'Trunk', color:'Xanh rêu', hex:'#596049', background:'#e2e5d5', price:149000, description:'Ống ngắn gọn, co giãn nhẹ. Hợp với quần jeans và quần tây dáng slim.', material:'95% cotton, 5% elastane' },
  { id:'air-03', name:'Brief Air 03', category:'Brief', color:'Xám khói', hex:'#66696c', background:'#e1e5e8', price:129000, description:'Dáng brief cổ điển với đường viền mềm, không dư vải ở đùi.', material:'95% cotton, 5% elastane' },
  { id:'form-04', name:'Boxer Form 04', category:'Boxer', color:'Xanh đêm', hex:'#26354c', background:'#dbe2eb', price:159000, description:'Cùng phom Form 01, phối xanh đêm kín đáo và dễ mặc.', material:'95% cotton, 5% elastane' },
  { id:'day-05', name:'Trunk Day 05', category:'Trunk', color:'Đỏ gạch', hex:'#76483f', background:'#ebdfd6', price:149000, description:'Ống ngắn, cạp phẳng và bảng màu ấm. Dễ mặc dưới quần thường ngày.', material:'95% cotton, 5% elastane' },
  { id:'air-06', name:'Brief Air 06', category:'Brief', color:'Kem', hex:'#a19982', background:'#eae6d5', price:129000, description:'Dáng brief nhẹ gọn với gam kem trung tính.', material:'95% cotton, 5% elastane' },
];
export const money = (n) => new Intl.NumberFormat('vi-VN', { style:'currency', currency:'VND' }).format(n);
export const shipping = (subtotal) => subtotal >= 399000 || !subtotal ? 0 : 25000;
