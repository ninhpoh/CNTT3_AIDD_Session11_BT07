import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {startTestServer} from './support/app-server.js';

let app;
before(async () => { app = await startTestServer(); });
after(async () => { await app.stop(); });

test('một người không được đặt hai phòng khác nhau trùng toàn phần thời gian', async () => {
  assert.equal((await app.book({roomId: 1, owner: 'Nam', date: '2099-07-01', title: 'Họp phòng Sen'})).status, 201);

  const response = await app.book({roomId: 2, owner: 'Nam', date: '2099-07-01', title: 'Họp phòng Trúc'});
  assert.equal(response.status, 409);
  assert.equal(response.body.error, 'Bạn đã có lịch đặt phòng khác trong khung giờ này');

  const namBookingsOnDay = (await app.listBookings()).filter(
    (item) => item.owner === 'Nam' && item.date === '2099-07-01' && item.status === 'booked',
  );
  assert.equal(namBookingsOnDay.length, 1);
});

test('một người không được đặt hai phòng khác nhau chồng một phần hoặc lồng thời gian', async () => {
  assert.equal((await app.book({roomId: 1, owner: 'Nam', date: '2099-07-02', startTime: '09:00', endTime: '10:00'})).status, 201);

  const partialOverlap = await app.book({
    roomId: 2,
    owner: 'Nam',
    date: '2099-07-02',
    startTime: '09:30',
    endTime: '10:30',
    title: 'Chồng một phần',
  });
  assert.equal(partialOverlap.status, 409);
  assert.equal(partialOverlap.body.error, 'Bạn đã có lịch đặt phòng khác trong khung giờ này');

  const enclosingOverlap = await app.book({
    roomId: 3,
    owner: 'Nam',
    date: '2099-07-02',
    startTime: '08:30',
    endTime: '10:30',
    title: 'Bao trùm',
  });
  assert.equal(enclosingOverlap.status, 409);
  assert.equal(enclosingOverlap.body.error, 'Bạn đã có lịch đặt phòng khác trong khung giờ này');
});

test('một người được phép đặt lịch liền kề nhau kể cả ở hai phòng khác nhau', async () => {
  assert.equal((await app.book({roomId: 1, owner: 'Nam', date: '2099-07-03', startTime: '09:00', endTime: '10:00'})).status, 201);

  const nextSlot = await app.book({
    roomId: 2,
    owner: 'Nam',
    date: '2099-07-03',
    startTime: '10:00',
    endTime: '11:00',
    title: 'Liền kề sau',
  });
  assert.equal(nextSlot.status, 201);

  const prevSlot = await app.book({
    roomId: 3,
    owner: 'Nam',
    date: '2099-07-03',
    startTime: '08:00',
    endTime: '09:00',
    title: 'Liền kề trước',
  });
  assert.equal(prevSlot.status, 201);
});

test('lịch đã hủy không được tính là lịch xung đột khi đặt phòng khác cùng giờ', async () => {
  assert.equal((await app.book({roomId: 1, owner: 'Nam', date: '2099-07-04', title: 'Lịch sẽ hủy'})).status, 201);
  const cancelledTarget = (await app.listBookings()).find((item) => item.title === 'Lịch sẽ hủy');
  const cancelRes = await app.api(`/api/bookings/${cancelledTarget.id}/cancel`, 'PATCH', {scope: 'single'});
  assert.equal(cancelRes.status, 200);

  const rebookOtherRoom = await app.book({
    roomId: 2,
    owner: 'Nam',
    date: '2099-07-04',
    title: 'Đặt phòng khác sau khi hủy',
  });
  assert.equal(rebookOtherRoom.status, 201);
});

test('hai người khác nhau có thể đặt hai phòng khác nhau cùng thời gian', async () => {
  assert.equal((await app.book({
    roomId: 1,
    owner: 'Hà',
    date: '2099-07-05',
    startTime: '13:30',
    endTime: '14:30',
    title: 'Lịch của Hà',
  })).status, 201);

  const namBooking = await app.book({
    roomId: 2,
    owner: 'Nam',
    date: '2099-07-05',
    startTime: '13:30',
    endTime: '14:30',
    title: 'Lịch của Nam',
  });
  assert.equal(namBooking.status, 201);
});

test('đặt lặp hằng tuần bị từ chối toàn bộ nếu bất kỳ tuần nào trùng lịch cá nhân ở phòng khác', async () => {
  assert.equal((await app.book({
    roomId: 3,
    owner: 'Nam',
    date: '2099-08-10',
    startTime: '14:00',
    endTime: '15:00',
    title: 'Lịch cá nhân tuần 2',
  })).status, 201);

  const weeklyAttempt = await app.book({
    roomId: 1,
    owner: 'Nam',
    date: '2099-08-03',
    startTime: '14:00',
    endTime: '15:00',
    title: 'Chuỗi bị chặn',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(weeklyAttempt.status, 409);
  assert.equal(weeklyAttempt.body.partialConflict ?? false, false);
  assert.match(weeklyAttempt.body.error, /Không thể đặt lặp hằng tuần vì bạn đã có lịch đặt phòng khác vào ngày .*10\/08\/2099/);

  const retryWithSkip = await app.book({
    roomId: 1,
    owner: 'Nam',
    date: '2099-08-03',
    startTime: '14:00',
    endTime: '15:00',
    title: 'Chuỗi bị chặn',
    repeatWeekly: true,
    weeks: 3,
    skipConflicts: true,
  });
  assert.equal(retryWithSkip.status, 409);

  const createdSeries = (await app.listBookings()).filter((item) => item.title === 'Chuỗi bị chặn');
  assert.equal(createdSeries.length, 0);
});

test('đặt lặp hằng tuần thành công khi không trùng lịch cá nhân và bỏ qua tuần đã hủy', async () => {
  assert.equal((await app.book({
    roomId: 2,
    owner: 'Nam',
    date: '2099-09-08',
    startTime: '15:00',
    endTime: '16:00',
    title: 'Lịch cũ đã hủy',
  })).status, 201);
  const oldBooking = (await app.listBookings()).find((item) => item.title === 'Lịch cũ đã hủy');
  assert.equal((await app.api(`/api/bookings/${oldBooking.id}/cancel`, 'PATCH', {scope: 'single'})).status, 200);

  const weeklySuccess = await app.book({
    roomId: 1,
    owner: 'Nam',
    date: '2099-09-01',
    startTime: '15:00',
    endTime: '16:00',
    title: 'Chuỗi hợp lệ',
    repeatWeekly: true,
    weeks: 3,
  });
  assert.equal(weeklySuccess.status, 201);
  assert.deepEqual(weeklySuccess.body.dates, ['2099-09-01', '2099-09-08', '2099-09-15']);
});
