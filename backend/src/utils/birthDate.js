export const todayInVietnam = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);

export function birthDateError(value) {
  if (value == null || value === '') return '';
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) {
    return 'Ngày sinh không hợp lệ.';
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return 'Ngày sinh không hợp lệ.';
  return value > todayInVietnam() ? 'Ngày sinh không thể ở tương lai.' : '';
}
