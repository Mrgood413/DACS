# DACS

Game phòng thủ 2D gồm frontend PixiJS và backend Node.js lưu bảng điểm trên MongoDB Atlas.

## Chạy local

1. Cài dependencies:

   ```powershell
   npm --prefix frontend ci
   npm --prefix backend install
   ```

2. Cấu hình MongoDB Atlas trong file `atlas-credentials.env` ở thư mục gốc (đang được Git bỏ qua), hoặc tạo `backend/.env` dựa trên [`backend/.env.example`](backend/.env.example). Đặt ít nhất `MONGODB_URI`; `MONGODB_DB` là tùy chọn.
3. Mở hai terminal tại thư mục repo:

   ```powershell
   npm --prefix backend run dev
   npm --prefix frontend run dev
   ```

4. Mở `http://localhost:3000`. Vite chuyển tiếp `/api` và `/ws` (WebSocket) tới backend tại `http://127.0.0.1:4000`.

## Kiến trúc mô phỏng

- Backend chạy mô phỏng game (khoan, băng chuyền, điện, tháp, kẻ địch, wave, xây dựng) và là nguồn sự thật duy nhất. Frontend chỉ gửi lệnh qua WebSocket `/ws/game` và vẽ trạng thái nhận được.
- Mã mô phỏng nằm ở `frontend/src/sim/` cùng các module logic; backend nạp trực tiếp các file TypeScript này (Node chạy TypeScript, resolver ở `backend/src/registerTs.js`), không có bản sao.
- Kết quả trận do server tự ghi vào MongoDB khi thua, thoát giữa trận hoặc mất kết nối (đều tính là thua). Không còn API nhận kết quả từ client. Tài khoản `cheat` không được lưu kết quả.
- Game luôn cần backend đang chạy.
