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

## Kiểm tra

```powershell
npm --prefix frontend run typecheck
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix backend test
```

Trận đấu kéo dài 15 phút; lịch 3 wave được lặp lại mỗi 120 giây. Nhà chính còn tồn tại khi hết giờ thì thắng, nếu bị phá hủy thì thua. Điểm là tổng đồng và sắt; mọi trận được lưu kèm kết quả, thời lượng, wave và thời điểm hoàn thành.

Giao diện màn hình bắt đầu và lobby dựa trên `frontend/public/preview/new_gui.txt`.

Tầm nhìn (LoS) của công trình và đơn vị đồng minh có bán kính 10 ô; tường môi trường và công trình che khuất tầm nhìn. Địa hình ngoài vùng nhìn được phủ tối cả trên bản đồ và minimap, còn kẻ địch cùng thanh máu của chúng bị ẩn cho tới khi được phát hiện.
 