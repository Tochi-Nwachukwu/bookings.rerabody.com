/** "Tuesday, December 8 at 9:00 AM (Atlanta time)" */
export function describeWhen(start: Date, tz: string): string {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  }).format(start);
  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour: 'numeric',
    minute: '2-digit',
  }).format(start);
  return `${day} at ${time} (Atlanta time)`;
}
