# LỚP. / Underwear Shop

MVP web đồ lót nam: một app Next.js (App Router), API chạy Node và SQLite nhúng. Không cần DB server hoặc tài khoản thanh toán.

## Chạy local

Cần Node.js 24 và npm.

```sh
npm ci
npm test
npm run dev
```

Mở http://localhost:3000. Có 6 sản phẩm/giá/tồn kho minh họa, tìm kiếm và lọc, chọn size, giỏ hàng lưu trên thiết bị, đặt COD và nhận mã đơn. Không có thanh toán online, gửi email, tích hợp hãng vận chuyển hay tạo tài khoản. Kiểm kê mặc định chỉ cho demo; phí mẫu 25.000đ, miễn phí từ 399.000đ.

## Đơn hàng

Checkout kiểm tra giá và tồn kho ở server, lưu đơn và trừ tồn trong cùng transaction. Gửi lại cùng khóa và nội dung trả về mã đơn cũ thay vì trừ tồn lần nữa. Dữ liệu nhận hàng chỉ để xử lý đơn này; API công khai không đọc được đơn.

```sh
npm run orders -- list
npm run orders -- show LO-...
npm run orders -- status LO-... shipped
npm run orders -- status LO-... cancelled
```

CLI chạy trên host có quyền đọc DB. `show` in thông tin giao hàng, không đưa vào log chia sẻ. Hủy đơn đang chờ sẽ hoàn tồn kho. Đặt biến `SHOP_DB_PATH` giống app nếu không dùng mặc định `data/shop.sqlite`.

## Build và vận hành

```sh
npm run build
npm start
```

`GET /api/health` kiểm tra app và SQLite. `npm run smoke` chạy từ host test trên **DB dùng riêng** vì sẽ tạo một đơn có dữ liệu giả. Đặt `SMOKE_URL` nếu không dùng cổng 3000.

Triển khai một instance với đĩa lưu trữ bền vững, giới hạn quyền thư mục SQLite cho tài khoản chạy app và sao lưu nhất quán bằng SQLite backup (không chỉ chép file chính khi WAL đang ghi). Dùng HTTPS ngoài localhost. Trước khi bán thật: thay dữ liệu và chính sách mẫu, chốt phí giao, cấu hình rate limiting cho checkout ở reverse proxy và quản lý sao lưu/retention cho dữ liệu giao hàng. Không expose cổng chạy dev ra Internet.

### Vercel

Deploy nhánh master với root là thư mục repo. Cấu hình trong vercel.json build chế độ catalog: hiển thị sản phẩm mẫu, cho thử giỏ hàng, không thu thông tin nhận hàng và API không ghi đơn. Bản Node chạy trên host có ổ đĩa vẫn hỗ trợ COD bằng SQLite.
