import test from 'node:test';
import assert from 'node:assert/strict';
import { birthDateError, todayInVietnam } from './birthDate.js';

test('ngày sinh có thể để trống, xóa hoặc là ngày hợp lệ tới hôm nay', () => {
  for (const value of [undefined, null, '', '2000-02-29', todayInVietnam()]) {
    assert.equal(birthDateError(value), '');
  }
});

test('từ chối ngày sinh không có thật, sai định dạng và ngày tương lai', () => {
  for (const value of ['2025-02-29', '2024-02-31', '0000-01-01', '01/02/1995', [], '9999-01-01']) {
    assert.ok(birthDateError(value));
  }
});
