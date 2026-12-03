# Server giả lập (mock server)

Server tạm để thử frontend FinGuard qua API HTTP thật, trong lúc chờ Backend chính thức (Node.js/Express + Supabase + Gemini).
Không cần `npm install`: chỉ dùng thư viện có sẵn của Node 20 trở lên.

## Chạy

```bash
node mock-server/server.mjs            # giữ dữ liệu cũ trong mock-server/data.json
node mock-server/server.mjs --reset    # xóa sạch dữ liệu rồi chạy
PORT=4000 node mock-server/server.mjs  # đổi cổng (frontend chỉ tự nối khi cổng là 3000)
```

Mở http://localhost:3000. Server phục vụ luôn các trang của frontend, và `js/config.js` thấy trang đang chạy ở `localhost:3000` nên tự đặt `USE_MOCK = false`, gọi API ở `http://localhost:3000/api`.

Tài khoản thử: bấm đăng nhập với `demo@finguard.vn` / `demo1234`. Tài khoản này được tạo kèm dữ liệu mẫu (90 ngày giao dịch, 2 khoản trả góp, 1 hũ) sau lần gọi `POST /api/auth/demo` đầu tiên. Hoặc tạo tài khoản mới ở tab "Tạo tài khoản".

Mở file trực tiếp, GitHub Pages hay Vercel thì không có server: frontend vẫn giả lập dữ liệu trong trình duyệt như trước.

## Các API

Mọi đường dẫn bắt đầu bằng `/api`. Trừ ba API `/auth`, mọi request cần header `Authorization: Bearer <token>`; thiếu hoặc sai token thì trả `401`.
Lỗi trả về dạng `{ "message": "Câu báo lỗi cho người dùng" }`, với `400` khi dữ liệu sai, `404` khi không tìm thấy, `500` khi server lỗi.

| Phương thức | Đường dẫn | Gửi lên | Trả về |
|---|---|---|---|
| POST | `/auth/register` | `{ name, email, password, opening? }` | `{ token, user }` |
| POST | `/auth/login` | `{ email, password }` | `{ token, user }` |
| POST | `/auth/demo` | (không có) | `{ token, user }` của tài khoản demo |
| GET | `/me` | | `user` |
| GET, POST | `/transactions` | `{ type, amount, category, account, date, note }` | danh sách / giao dịch vừa tạo |
| GET, PUT, DELETE | `/transactions/:id` | | giao dịch |
| GET, POST | `/categories` | `{ type, name, icon, color }` | danh mục tự tạo |
| PUT, DELETE | `/categories/:id` | | DELETE chỉ ẩn (`hidden: true`) |
| GET, PUT | `/me/profile` | thu nhập, ngày nhận tiền, chi cố định, chi sinh hoạt, mức tối thiểu | hồ sơ tài chính |
| GET, POST | `/debts` | `{ platform, item, amount, count, firstDue, paid }` | khoản trả góp |
| PUT, DELETE | `/debts/:id` | | |
| POST | `/debts/:id/pay` | `{ account }` | `{ debt, transaction }` |
| POST | `/debts/:id/unpay` | `{ transactionId }` | `{ ok: true }` |
| GET, POST | `/goals` | `{ name, target, saved, days, perDay }` | hũ tích lũy |
| PUT, DELETE | `/goals/:id` | | |
| POST | `/goals/:id/deposit` | `{ amount }` (âm để rút) | hũ sau khi nạp |
| GET, POST | `/cooldowns` | `{ item, platform, total, count, amount, dueDay, until }` | món trong hàng chờ 48 giờ |
| PUT | `/cooldowns/:id` | `{ status }` hoặc `{ status: "waiting" }` (hoãn tiếp) | |
| POST | `/ai/bnpl`, `/ai/debts`, `/ai/receipt` | multipart: `image`, `type` | JSON nháp, giống `mock/extract-*.json` |
| GET | `/forecast?days=30` | | dự báo số dư theo ngày |
| POST | `/checks` | `{ item: { name, platform, amount, count, firstDue, total }, days: 60 }` | kết luận an toàn / cần chú ý / nguy cơ, kèm lời nhắc |

Hình dạng chi tiết của từng đối tượng xem phần "Hợp đồng API" ở đầu `js/store.js`.

## Giới hạn so với Backend thật

- **Không có AI:** `/ai/*` không đọc ảnh, luôn trả JSON mẫu trong `mock/` sau 1,5 giây. Lời nhắc ở `/checks` là câu mặc định (`nudge.source = "fallback"`), không phải Gemini.
- **Không có Supabase:** dữ liệu nằm trong `mock-server/data.json`, mật khẩu chỉ băm SHA-256, token không hết hạn.
- **Phần tính toán dùng lại code frontend:** dự báo số dư, kiểm tra giỏ trả góp và dữ liệu demo chạy lại `js/common.js`, `js/cashflow.js`, `js/store.js` trong sandbox (`node:vm`). Kết quả vì thế khớp với bản giả lập trên trình duyệt, và Backend thật có thể so đáp án với server này.
- **Tài khoản khách** luôn lưu trên trình duyệt, không gọi server.
