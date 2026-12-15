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

4. Mở `http://localhost:3000`. Vite chuyển tiếp `/api` tới backend tại `http://127.0.0.1:4000`.
