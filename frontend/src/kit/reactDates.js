// Lịch của kit ghi thẳng vào ô ngày, React cần được báo rằng giá trị đã đổi.
window.addEventListener(
  'input',
  (event) => {
    const field = event.target;
    if (!event.isTrusted && field?.matches?.('input[type=date]')) field._valueTracker?.setValue('');
  },
  true
);
