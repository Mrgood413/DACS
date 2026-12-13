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

Chế độ duy nhất hiện tại là **Endless**: lịch wave trong `backend/maps/<map>/wave.json` lặp lại (không chờ chuẩn bị lại) cho tới khi nhà chính bị phá hủy. Điểm là tổng đồng và sắt; mỗi trận lưu kèm map, thời lượng, wave đã tới, số địch đã hạ và thời điểm hoàn thành.

Lobby > **Tạo trận** liệt kê các thư mục hợp lệ trong `backend/maps` (đủ `map.json` + `wave.json`). Chọn map thì hiện mini map xem trước, tài nguyên và loại kẻ thù của map. Hiện chỉ có `big-lake-map`; thêm map thứ hai còn cần phần dựng lại thế giới theo map được chọn.

Lobby > **Đăng nhập** cho đăng ký hoặc đăng nhập (mật khẩu ít nhất 6 ký tự, lưu bằng scrypt trong collection `users`). Khách (chưa đăng nhập) vẫn chơi được, kết quả lưu vào bảng điểm với tên `noname`. Khi chạy qua mạng LAN, mật khẩu đi trên HTTP không mã hóa nên đừng dùng mật khẩu thật.

Mỗi cối xay gió và trụ điện chỉ cắm một dây vào một nút điện. Mỗi nút điện có tối đa 6 dây, trong đó luôn chừa 1 dây cho nút điện khác (tối đa 5 dây tới nguồn phát và trụ điện); các nút đã chung lưới không nối vòng.

Chế độ cheat bật khi đăng nhập tài khoản `cheat` / mật khẩu `1111` (backend tự tạo tài khoản này lúc khởi động): tài nguyên và điện không giới hạn, xây xong tức thời, nhìn thấy toàn bản đồ; kết quả trận không được lưu vào bảng điểm.

Giao diện màn hình bắt đầu và lobby dựa trên `frontend/public/preview/new_gui.txt`.

Tầm nhìn (LoS) của công trình và đơn vị đồng minh có bán kính 10 ô; tường môi trường và công trình che khuất tầm nhìn. Địa hình ngoài vùng nhìn được phủ tối cả trên bản đồ và minimap, còn kẻ địch cùng thanh máu của chúng bị ẩn cho tới khi được phát hiện.
 