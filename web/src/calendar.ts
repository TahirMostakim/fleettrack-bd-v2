const dhakaCalendar = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Dhaka',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

export function bangladeshDate(now = new Date()) {
  return dhakaCalendar.format(now);
}
