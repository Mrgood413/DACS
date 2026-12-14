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

Chế độ duy nhất hiện tại là **Endless**: lịch wave trong `backend/maps/<map>/wave.json` lặp lại (không chờ chuẩn bị lại) cho tới khi nhà chính bị phá hủy. Mỗi cycle (một vòng lịch wave) quái thêm 30% máu và 10% damage gốc, đồng thời một SpawnGroup được chèn thêm một bản sao (lần lượt theo thứ tự wave → nhóm, hết thì quay lại từ đầu). Điểm là tổng đồng và sắt; mỗi trận lưu kèm map, thời lượng, wave đã tới, số địch đã hạ và thời điểm hoàn thành.

Lobby > **Tạo trận** liệt kê các thư mục hợp lệ trong `backend/maps` (đủ `map.json` + `wave.json`). Chọn map thì hiện mini map xem trước, tài nguyên và loại kẻ thù của map. Hiện chỉ có `big-lake-map`; thêm map thứ hai còn cần phần dựng lại thế giới theo map được chọn.

Lobby > **Đăng nhập** cho đăng ký hoặc đăng nhập (mật khẩu ít nhất 6 ký tự, lưu bằng scrypt trong collection `users`). Khách (chưa đăng nhập) vẫn chơi được, kết quả lưu vào bảng điểm với tên `noname`. Khi chạy qua mạng LAN, mật khẩu đi trên HTTP không mã hóa nên đừng dùng mật khẩu thật.

Dây điện đi thành chuỗi trong vòng tròn của nút điện: nút mới nối khối gần nhất, rồi toả nhánh: nối hết các khối sát một khối (cách không quá 2 ô) xong mới tới khối kế, hết cụm thì quay lại nút lấy khối tiếp theo. Khối xây sau nối vào điểm gần nhất (bằng nhau thì cái xây trước). Mỗi nút có 6 dây, tối đa 5 dây cắm thẳng vào khối, luôn chừa 1 dây cho nút khác; khối nối tiếp không chiếm dây của nút. Các nút đã chung lưới không nối vòng. Dây đi ngang dọc theo ô và vòng qua nước, tường địa hình; phải vòng thêm quá 8 ô hoặc không có đường thì không nối.

Mở màn, nhà chính rơi từ ngoài màn hình xuống: bóng đổ hiện trước, chạm đất thì toả sóng xung kích và rung camera. Khi đào hoặc xoá, drone hút các hạt trắng về mũi; khi xây thì phun hạt vào công trình và công trình được đắp dần từng ô nhỏ. Lúc xoá hoặc sửa, công trình giữ nguyên hình, chỉ thanh máu tụt xuống hoặc tăng lên. Ô đang được thao tác có viền nét đứt chạy quanh.

Chế độ cheat bật khi đăng nhập tài khoản `cheat` / mật khẩu `1111` (backend tự tạo tài khoản này lúc khởi động): tài nguyên và điện không giới hạn, xây xong tức thời, nhìn thấy toàn bản đồ; kết quả trận không được lưu vào bảng điểm.

Giao diện màn hình bắt đầu và lobby dựa trên `frontend/public/preview/new_gui.txt`.

Tầm nhìn (LoS) của công trình và đơn vị đồng minh có bán kính 10 ô; tường môi trường và công trình che khuất tầm nhìn. Địa hình ngoài vùng nhìn được phủ tối cả trên bản đồ và minimap, còn kẻ địch cùng thanh máu của chúng bị ẩn cho tới khi được phát hiện.
 