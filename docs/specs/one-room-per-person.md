# Đặc tả tính năng: Một người chỉ được giữ một phòng tại một thời điểm (`one-room-per-person`)

## 1. Vấn đề & Mục tiêu

Hiện tại trong `starter-booking-app` ([server/index.js](file:///c:/Users/PC/Desktop/ADV-K24/ss11/homework-session-11-bank/starter-booking-app/server/index.js)), API `POST /api/bookings` chỉ kiểm tra xung đột theo phòng (`room_id`), chưa kiểm tra xem cùng một người đặt (`owner`) có đang giữ phòng khác trong cùng khung giờ hay không. Điều này dẫn đến việc một người (ví dụ `Nam`) có thể đặt đồng thời nhiều phòng họp khác nhau cho cùng một khoảng thời gian, gây lãng phí phòng họp.

Tính năng **một người chỉ được giữ một phòng tại một thời điểm** bổ sung quy tắc ràng buộc theo `owner` cho cả đặt lịch đơn lẻ lẫn đặt lặp hằng tuần, đảm bảo:
- Tại một thời điểm, một người không thể giữ hai lịch ở trạng thái `Đã đặt` (`status = 'booked'`) chồng thời gian lên nhau, kể cả ở hai phòng khác nhau.
- Với đặt lặp hằng tuần, áp dụng chính sách **từ chối toàn bộ** nếu bất kỳ tuần nào trong chuỗi bị trùng lịch cá nhân (không tạo một phần lịch).

---

## 2. Phạm vi & Chính sách

### Làm (In-scope)
- Kiểm tra xung đột lịch theo `owner` tại `POST /api/bookings` (bên cạnh kiểm tra xung đột theo `room_id` hiện có).
- Hai khoảng thời gian `[startA, endA)` và `[startB, endB)` trong cùng một `date` được xem là **chồng thời gian** khi và chỉ khi:
  - `startA < endB` **và** `endA > startB`.
- Chỉ các bản ghi có trạng thái `Đã đặt` (`status = 'booked'`) mới được tính là lịch đang giữ và có thể gây xung đột.
- **Chính sách cho đặt lặp hằng tuần:** Nếu **bất kỳ tuần nào** trong chuỗi `N` tuần bị trùng thời gian với lịch `Đã đặt` hiện có của cùng `owner`, hệ thống **từ chối toàn bộ yêu cầu đặt lặp** (HTTP `409`) và **không tạo bất kỳ lịch nào** (không hỗ trợ tạo một phần lịch khi trùng lịch cá nhân).
- Trả về thông báo lỗi tiếng Việt **dành riêng** cho trường hợp một người đã có lịch trùng, phân biệt rõ với lỗi phòng đã có người khác đặt.
- Tuân thủ các quy ước hiện tại trong `AGENTS.md`:
  - Hiển thị ngày dạng `DD/MM/YYYY` trên giao diện/thông báo cho người dùng; API trao đổi `YYYY-MM-DD`.
  - Không thay đổi cấu trúc đăng nhập (mặc định `owner = 'Nam'` trên UI).

### Không làm (Out-of-scope)
- Không thay đổi cơ chế xác thực hay thêm màn hình đăng nhập.
- Không chặn hai người khác nhau (`owner` khác nhau) đặt hai phòng khác nhau trong cùng khung giờ.
- Không chặn đặt phòng nếu lịch cũ ở khung giờ đó đã chuyển sang trạng thái `Đã hủy` (`status = 'cancelled'`).

---

## 3. Hành vi chi tiết

### 3.1. Đường hợp lệ (Valid paths)
Yêu cầu đặt phòng được chấp nhận (HTTP `201` và lưu bản ghi `status = 'booked'`) trong các trường hợp sau:
1. **Đặt đơn lẻ không trùng lịch cá nhân:** `owner` chưa có lịch `Đã đặt` nào trong ngày `date` giao với `[startTime, endTime)` (và phòng được chọn còn trống).
2. **Đặt lịch liền kề nhau:** Cùng `owner` đã có lịch `09:00–10:00` (`Đã đặt`), nay đặt thêm `10:00–11:00` hoặc `08:00–09:00` (cùng phòng hoặc khác phòng). Vì `09:00 < 11:00` nhưng `10:00 > 10:00` là sai (`endA === startB`), hai lịch không chồng thời gian và đều hợp lệ.
3. **Khung giờ trước đó đã bị hủy:** Cùng `owner` từng đặt `09:00–10:00` nhưng lịch đó đã ở trạng thái `Đã hủy` (`status = 'cancelled'`). Đặt mới `09:00–10:00` (cùng phòng hoặc khác phòng) được phép thành công.
4. **Hai người khác nhau đặt cùng giờ ở hai phòng khác nhau:** Ví dụ `Hà` đã có lịch `Đã đặt` lúc `13:30–14:30` ở `Phòng Trúc`; `Nam` đặt `13:30–14:30` ở `Phòng Sen` hoặc `Phòng Mai` cùng ngày -> hợp lệ và được tạo bình thường.
5. **Đặt lặp hằng tuần sạch hoàn toàn:** Khi bật `repeatWeekly = true` với `N` tuần (`2 <= N <= 12`), cả `N` ngày trong chuỗi đều không trùng lịch `Đã đặt` của `owner` (và phòng trống ở cả `N` tuần) -> tạo đủ `N` bản ghi với cùng `series_id`.

### 3.2. Đường bị từ chối (Rejected paths)
Yêu cầu đặt phòng bị từ chối (HTTP `409`, không ghi bản ghi nào vào CSDL) trong các trường hợp sau:
1. **Đặt đơn lẻ trùng lịch cá nhân (khác phòng hoặc cùng phòng):** `owner` đã có ít nhất 1 lịch `Đã đặt` trong cùng `date` có khung giờ giao với `[startTime, endTime)` (trùng toàn phần, trùng một phần, hoặc lồng nhau).
2. **Đặt lặp hằng tuần có ít nhất 1 tuần trùng lịch cá nhân:** Trong chuỗi `N` tuần được sinh ra từ `date`, chỉ cần **1 tuần bất kỳ** (tuần đầu, tuần giữa, hoặc tuần cuối) trùng thời gian với một lịch `Đã đặt` hiện có của cùng `owner` (dù ở cùng phòng hay phòng khác):
   - Từ chối toàn bộ yêu cầu ngay lập tức (HTTP `409`).
   - Không tạo bất kỳ bản ghi nào (không tạo `N - 1` tuần còn lại).
   - Không trả về tùy chọn đặt các tuần còn trống (`partialConflict` không được kích hoạt cho trường hợp trùng lịch cá nhân, kể cả khi client gửi `skipConflicts = true`).

### 3.3. Thông báo lỗi dành riêng cho trường hợp một người đã có lịch trùng
Hệ thống phải trả về thông báo lỗi riêng biệt để người dùng hiểu nguyên nhân là **trùng lịch của chính mình**, không nhầm với lỗi phòng bị người khác đặt:

- **Lỗi trùng phòng (do người khác giữ phòng đó):**
  - `Phòng đã có người đặt trong giờ này`
- **Lỗi trùng lịch cá nhân — Đặt đơn lẻ:**
  - `Bạn đã có lịch đặt phòng khác trong khung giờ này`
- **Lỗi trùng lịch cá nhân — Đặt lặp hằng tuần (từ chối toàn bộ chuỗi):**
  - `Không thể đặt lặp hằng tuần vì bạn đã có lịch đặt phòng khác vào ngày DD/MM/YYYY` (hoặc liệt kê các ngày bị trùng theo định dạng `DD/MM/YYYY`, ví dụ: `Không thể đặt lặp hằng tuần vì bạn đã có lịch đặt phòng khác vào ngày 21/12/2026`).
  - Trên giao diện `Đặt phòng`, hiển thị nguyên văn thông báo lỗi này ở vùng thông báo lỗi của form và **không mở modal "Đặt các tuần còn trống"**.

---

## 4. Các trường hợp biên (Edge cases)

1. **Chạm biên liền kề (Boundary touching):**
   - Đã có lịch `09:00–10:00`. Đặt `08:00–09:00` (kết thúc đúng lúc lịch kia bắt đầu) hoặc `10:00–11:00` (bắt đầu đúng lúc lịch kia kết thúc) -> **hợp lệ**.
2. **Chồng lấn 1 phút hoặc lồng nhau hoàn toàn:**
   - Đã có lịch `09:00–10:00`. Đặt `09:59–11:00`, `08:00–09:01`, `09:15–09:45` (nằm gọn bên trong), hoặc `08:00–11:00` (bao trùm) -> đều bị **từ chối**.
3. **Trùng lịch `Đã hủy` khi đặt đơn hoặc đặt lặp:**
   - Nếu tuần thứ `k` trong chuỗi lặp từng có lịch của chính `owner` nhưng đã ở trạng thái `Đã hủy`, tuần `k` không bị tính là xung đột.
4. **Đặt lặp hằng tuần có tuần trùng lịch cá nhân và tuần khác trống (hoặc gửi kèm `skipConflicts = true`):**
   - Dù chỉ trùng duy nhất 1 tuần trong chuỗi 4 tuần, toàn bộ chuỗi vẫn bị từ chối và CSDL giữ nguyên trạng thái trước khi gửi yêu cầu (tính nguyên tử — không tạo 3 tuần còn lại).
5. **Chuỗi lặp vừa có tuần trùng phòng (người khác đặt), vừa có tuần trùng lịch cá nhân:**
   - Chính sách từ chối toàn bộ do trùng lịch cá nhân được ưu tiên áp dụng: từ chối toàn bộ yêu cầu và không cho phép tạo một phần lịch.
6. **Chuyển tháng / chuyển năm trong chuỗi lặp:**
   - Khi chuỗi lặp đi qua cuối tháng hoặc cuối năm (ví dụ `28/12/2026` + 7 ngày -> `04/01/2027`), việc kiểm tra trùng lịch cá nhân phải đối chiếu đúng ngày `YYYY-MM-DD` tương ứng của từng tuần và hiển thị ngày trùng trong thông báo lỗi theo dạng `DD/MM/YYYY`.
7. **Cùng người dùng đặt lại đúng phòng đang giữ trong cùng khung giờ:**
   - Dù lỗi có thể khớp cả điều kiện phòng lẫn điều kiện cá nhân, người dùng vẫn nhận được thông báo rõ ràng và lịch không bị tạo trùng.

---

## 5. Tiêu chí nghiệm thu

1. **Một người không được có hai lịch `Đã đặt` chồng thời gian, kể cả khi đặt hai phòng khác nhau:**
   - `Nam` đã có lịch `Đã đặt` ở `Phòng Sen` ngày `14/12/2026` khung giờ `09:00–10:00`.
   - `Nam` đặt thêm `Phòng Trúc` ngày `14/12/2026` khung giờ `09:30–10:30` (hoặc `09:00–10:00`).
   - Hệ thống từ chối yêu cầu (HTTP `409`), hiển thị thông báo lỗi riêng cho trường hợp trùng lịch cá nhân (`Bạn đã có lịch đặt phòng khác trong khung giờ này`), và không tạo bản ghi mới trong `Lịch của tôi`.

2. **Lịch liền kề nhau được phép đặt:**
   - `Nam` đã có lịch `Đã đặt` ở `Phòng Sen` ngày `14/12/2026` khung giờ `09:00–10:00`.
   - `Nam` đặt tiếp `Phòng Trúc` (hoặc `Phòng Sen`) ngày `14/12/2026` khung giờ `10:00–11:00` và `08:00–09:00`.
   - Cả hai yêu cầu đều thành công (HTTP `201`) và hiển thị đầy đủ với trạng thái `Đã đặt` trên `Lịch của tôi`.

3. **Lịch đã hủy không được tính là lịch xung đột:**
   - `Nam` có lịch ở `Phòng Sen` ngày `14/12/2026` khung giờ `09:00–10:00` đã chuyển sang trạng thái `Đã hủy`.
   - `Nam` đặt `Phòng Trúc` (hoặc `Phòng Sen`) ngày `14/12/2026` khung giờ `09:00–10:00`.
   - Hệ thống cho phép đặt thành công (HTTP `201`) và không báo lỗi trùng lịch.

4. **Hai người khác nhau có thể đặt hai phòng khác nhau cùng thời gian:**
   - `Hà` đang có lịch `Đã đặt` ở `Phòng Trúc` ngày `14/12/2026` khung giờ `13:30–14:30`.
   - `Nam` đặt `Phòng Sen` ngày `14/12/2026` khung giờ `13:30–14:30`.
   - Hệ thống cho phép đặt thành công (HTTP `201`); trên `Lịch của tôi` của `Nam` xuất hiện thẻ lịch `Phòng Sen` trạng thái `Đã đặt`.

5. **Đặt lặp hằng tuần — từ chối toàn bộ nếu có bất kỳ tuần nào trùng lịch cá nhân:**
   - `Nam` đã có một lịch đơn `Đã đặt` ở `Phòng Mai` ngày `21/12/2026` khung giờ `14:00–15:00`.
   - `Nam` đặt lặp hằng tuần `Phòng Sen` từ ngày `14/12/2026`, `3` tuần (`14/12/2026`, `21/12/2026`, `28/12/2026`), khung giờ `14:00–15:00`.
   - Hệ thống từ chối toàn bộ yêu cầu (HTTP `409`), hiển thị thông báo lỗi riêng nêu rõ ngày trùng dạng `DD/MM/YYYY` (`21/12/2026`), không hiện tùy chọn đặt các tuần còn trống, và kiểm tra `Lịch của tôi` không có bản ghi nào được tạo cho `14/12/2026` hay `28/12/2026`.

6. **Đặt lặp hằng tuần — thành công khi tất cả các tuần không trùng lịch cá nhân (hoặc tuần trùng trước đó đã `Đã hủy`):**
   - Với điều kiện mọi tuần trong chuỗi `N` tuần đều trống phòng và không trùng lịch `Đã đặt` của `Nam` (kể cả khi một tuần trong đó từng có lịch của `Nam` nhưng đã `Đã hủy`), hệ thống tạo đủ `N` buổi ở trạng thái `Đã đặt`.
