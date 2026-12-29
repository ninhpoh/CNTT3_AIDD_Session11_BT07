# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào và quyết gì |
|---|---|---|---|
| 1 | Bạn hãy thực hiện bước phân tích yêu cầu, chưa viết code và chưa viết test. Đọc cấu trúc dự án starter-booking-app và tạo file `docs/specs/one-room-per-person.md`... | Tạo `docs/specs/one-room-per-person.md` gồm phạm vi, chính sách từ chối toàn bộ cho đặt lặp, đường hợp lệ, đường bị từ chối, các trường hợp biên, thông báo lỗi riêng và 6 tiêu chí nghiệm thu. | Đọc lại file spec, đối chiếu đủ 4 tiêu chí bắt buộc và chính sách đặt lặp hằng tuần, xác nhận chưa sửa code hay test. |
| 2 | Đọc yêu cầu trong `docs/specs/one-room-per-person.md`. Nhiệm vụ: Chỉ viết test cho quy tắc một người không được đặt hai lịch chồng giờ... Chạy test và ghi lại lý do các test thất bại. Tuyệt đối chưa viết code để làm test xanh. | Tạo `tests/one-room-per-person.test.js` với 7 test case (đặt đơn trùng toàn phần/một phần/lồng nhau, lịch liền kề, lịch đã hủy, hai người khác nhau, đặt lặp từ chối toàn bộ, đặt lặp hợp lệ). Chạy `npm test`: 12 pass, 3 fail. | Kiểm tra kết quả `npm test`: 3 test từ chối trùng giờ khác phòng đều trả `201` thay vì `409` do thiếu tính năng, đúng giai đoạn Red. Commit ở `d1a8972`. |
| 3 | Các test cho quy tắc one-room-per-person đã được viết và commit. Hãy đọc `docs/specs/one-room-per-person.md` và các test vừa được tạo. Nhiệm vụ: Triển khai logic... Tuyệt đối không sửa hoặc xóa test. | Cập nhật `server/index.js` thêm `ownerClashStmt` kiểm tra `owner = ? AND room_id != ? AND date = ? AND status = 'booked' AND start_time < ? AND end_time > ?` cho cả đặt đơn và đặt lặp. Chạy `npm test`: 15/15 pass. | Kiểm tra `git diff` xác nhận chỉ sửa `server/index.js`, không sửa test; chạy `npm test` thấy cả bộ test cũ và mới đều xanh. Commit ở `3283548`. |
| 4 | Bây giờ hãy thực hiện một thử nghiệm mutation thủ công. Cố tình làm yếu quy tắc kiểm tra trùng lịch bằng cách chỉ so sánh thời điểm bắt đầu của hai lịch... Sau thử nghiệm, khôi phục logic đúng và chạy lại toàn bộ test. | Tạm sửa `ownerClashStmt` thành `start_time = ?`, chạy `npm test` (14 pass, 1 fail ở test chồng một phần/lồng thời gian), sau đó khôi phục lại điều kiện `start_time < ? AND end_time > ?` và chạy lại `npm test` (15/15 pass). | Xác nhận bộ test bắt được lỗi mutation và sau khi khôi phục thì toàn bộ 15/15 test xanh trở lại. |

## 2. Kết quả test

| Mốc | Lệnh | Dòng tổng kết (tests, pass, fail) | Dòng lỗi chính | Commit |
|---|---|---|---|---|
| Trước khi làm | `npm test` | `tests 8, pass 8, fail 0` (trong `booking-basics.test.js`) | — | — |
| Đỏ (sau khi thêm test mới) | `npm test` | `tests 15, pass 12, fail 3` | `Expected values to be strictly equal: 201 !== 409` tại 3 test kiểm tra trùng giờ khác phòng (đơn lẻ trùng toàn phần, chồng một phần/lồng nhau, và đặt lặp hằng tuần) | `d1a8972` |
| Xanh (sau khi triển khai) | `npm test` | `tests 15, pass 15, fail 0` | — | `3283548` |

## 3. Thử làm hỏng

| Làm hỏng chỗ nào | Test đỏ hay xanh | Mình làm gì tiếp |
|---|---|---|
| Làm yếu `ownerClashStmt` trong `server/index.js` từ kiểm tra giao nhau nửa khoảng mở (`start_time < ? AND end_time > ?`) thành chỉ so sánh thời điểm bắt đầu (`start_time = ?`). | **Đỏ** (`tests 15, pass 14, fail 1`). Test `một người không được đặt hai phòng khác nhau chồng một phần hoặc lồng thời gian` thất bại (`201 !== 409`). | Khôi phục lại điều kiện `start_time < ? AND end_time > ?` trong `server/index.js` và chạy lại `npm test` xác nhận 15/15 test xanh. |

## 4. Một chỗ agent làm lệch hoặc làm thiếu

- **Lệch gì:** Ở lần chạy đầu tiên khi triển khai `server/index.js`, câu truy vấn `ownerClashStmt` không có điều kiện `room_id != ?`. Khi đặt lặp hằng tuần trùng lại đúng *cùng phòng* với lịch cũ của chính `Nam`, `ownerClashStmt` bắt trước `clashStmt` và trả về lỗi trùng lịch cá nhân (không có `partialConflict`), làm hỏng hành vi `partialConflict` của bộ test cũ.
- **Phát hiện bằng cách nào:** Chạy `npm test` sau lần sửa đầu tiên thấy test `chuỗi lặp trùng một tuần thì báo ngày trùng, chưa lưu gì` trong `tests/booking-basics.test.js` bị đỏ (`actual: undefined, expected: ['2099-04-13']`).
- **Đã xử lý và kiểm lại ra sao:** Bổ sung điều kiện `room_id != ?` vào `ownerClashStmt` để phân biệt rõ lỗi trùng phòng (`room_id = ?`) với lỗi một người giữ phòng *khác* cùng giờ (`room_id != ?`), sau đó chạy lại `npm test` và toàn bộ 15/15 test đều xanh.

## 5. Giải thích bằng lời của mình

- **Test nào canh quy tắc, nó gửi gì và mong gì?**
  - Bộ `tests/one-room-per-person.test.js` gọi trực tiếp API `POST /api/bookings` và `PATCH /api/bookings/:id/cancel` qua `startTestServer()` trên DB tạm:
    1. *Trùng toàn phần khác phòng:* Gửi đặt phòng 1 cho `Nam` lúc `09:00–10:00`, rồi gửi đặt phòng 2 cùng `Nam` và giờ đó -> mong đợi `409`, thông báo `"Bạn đã có lịch đặt phòng khác trong khung giờ này"`, và chỉ có 1 lịch `booked` được lưu.
    2. *Chồng một phần / lồng nhau khác phòng:* Đã có `09:00–10:00` ở phòng 1, gửi `09:30–10:30` ở phòng 2 và `08:30–10:30` ở phòng 3 -> đều mong đợi `409` với thông báo lỗi trùng lịch cá nhân.
    3. *Lịch liền kề khác phòng:* Đã có `09:00–10:00` ở phòng 1, gửi `10:00–11:00` ở phòng 2 và `08:00–09:00` ở phòng 3 -> mong đợi `201`.
    4. *Lịch đã hủy không xung đột:* Đặt phòng 1 rồi `PATCH .../cancel`, sau đó đặt phòng 2 cùng giờ -> mong đợi `201`.
    5. *Hai người khác nhau:* `Hà` đặt phòng 1 `13:30–14:30`, `Nam` đặt phòng 2 cùng giờ -> mong đợi `201`.
    6. *Đặt lặp hằng tuần trùng lịch cá nhân:* `Nam` có lịch ở phòng 3 vào tuần 2 (`2099-08-10`), gửi đặt lặp 3 tuần ở phòng 1 từ `2099-08-03` (cả khi không và có `skipConflicts: true`) -> mong đợi `409`, `partialConflict` là `false`/không có, thông báo chứa ngày `10/08/2099`, và 0 bản ghi của chuỗi được tạo.
    7. *Đặt lặp hằng tuần hợp lệ & bỏ qua tuần đã hủy:* Tuần 2 có lịch cũ đã hủy, đặt lặp 3 tuần ở phòng 1 -> mong đợi `201` và tạo đủ 3 ngày.
- **Bộ test còn chưa canh điều gì?**
  - Chưa kiểm thử giao diện người dùng (browser E2E) trên `BookingForm.jsx` xem thông báo lỗi 409 hiển thị đúng chữ trên UI hay không.
  - Chưa kiểm tra trường hợp một chuỗi đặt lặp có tuần trùng lịch cá nhân nhưng *khác* tuần đầu/giữa (ví dụ tuần cuối), hoặc trường hợp đặt lặp vừa có tuần trùng phòng người khác vừa có tuần trùng lịch cá nhân.
  - Chưa kiểm tra các biến thể đầu vào khoảng trắng / viết hoa-thường của `owner` (hiện tại `owner` được so sánh chính xác chuỗi trong SQLite).
