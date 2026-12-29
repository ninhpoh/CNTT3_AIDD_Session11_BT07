# Giải thích bài làm (`one-room-per-person`)

## 1. Quy tắc kiểm tra trùng lịch theo người đặt (`owner`)
- Trong `server/index.js` tại endpoint `POST /api/bookings`, hệ thống kiểm tra xem cùng một `owner` có đang giữ lịch ở **phòng khác** (`room_id != ?`) trong cùng ngày (`date = ?`) với trạng thái đang hiệu lực (`status = 'booked'`) hay không.
- Điều kiện giao nhau thời gian sử dụng nửa khoảng mở `[startTime, endTime)`:
  - `start_time < endTime AND end_time > startTime`
  - Nhờ điều kiện so sánh chặt `<` và `>`, hai lịch **liền kề nhau** (ví dụ `09:00–10:00` và `10:00–11:00`) không bị tính là chồng giờ và vẫn được đặt bình thường.
  - Các lịch đã chuyển sang `status = 'cancelled'` được loại trừ khỏi điều kiện `status = 'booked'`, nên không gây xung đột.
  - Hai người có `owner` khác nhau không ảnh hưởng lẫn nhau khi đặt hai phòng khác nhau cùng khung giờ.

## 2. Chính sách cho đặt lặp hằng tuần
- Khi `repeatWeekly = true`, server sinh toàn bộ `N` ngày (`generateWeeklyDates(date, weeks)`) và kiểm tra `ownerClashStmt` trên **tất cả các ngày** trước khi xét tới trùng phòng.
- Nếu có bất kỳ tuần nào trong chuỗi trùng lịch cá nhân của `owner` ở phòng khác:
  - Server trả về HTTP `409` ngay lập tức, **từ chối toàn bộ yêu cầu** (không tạo một phần lịch, không trả `partialConflict` và bỏ qua `skipConflicts`).
  - Thông báo lỗi hiển thị rõ ngày trùng theo định dạng `DD/MM/YYYY` (`formatDateVN`) để người dùng phân biệt với lỗi phòng đã có người khác đặt.

## 3. Kiểm chứng bằng test và mutation thủ công
- **Bộ test tự động (`tests/one-room-per-person.test.js`):** gồm 7 test kiểm tra hành vi thực tế qua HTTP API (trùng toàn phần, chồng một phần/lồng nhau, lịch liền kề, lịch đã hủy, hai người khác nhau, đặt lặp từ chối toàn bộ, đặt lặp hợp lệ qua tuần đã hủy).
- **Bảo toàn hành vi cũ (`tests/booking-basics.test.js`):** 8/8 test cũ đều giữ nguyên và chạy đạt sau khi thêm điều kiện `room_id != ?` vào `ownerClashStmt`.
- **Thử nghiệm mutation:** Khi cố tình làm yếu `ownerClashStmt` xuống chỉ so sánh `start_time = ?`, test kiểm tra chồng một phần/lồng thời gian lập tức báo đỏ (`201 !== 409`), chứng minh bộ test bắt được lỗi logic so sánh ranh giới thời gian.
- **Bằng chứng chạy test:** Lưu đầy đủ đầu ra của `npm test` (`15/15` pass) tại `evidence/test-output.txt`.

## 4. Giới hạn hiện tại của bộ test
- Bộ test kiểm tra ở tầng HTTP API với SQLite tạm, chưa có test tự động trên trình duyệt cho `BookingForm.jsx` và chưa thử các ca kết hợp vừa trùng phòng người khác vừa trùng lịch cá nhân trong cùng một chuỗi lặp.
