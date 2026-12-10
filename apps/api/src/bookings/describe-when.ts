/** "Tuesday, December 8 at 9:00 AM (CST)" */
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
    timeZoneName: 'short',
  }).formatToParts(start);
  const clock = time
    .filter((p) => p.type !== 'timeZoneName')
    .map((p) => p.value)
    .join('')
    .replace(/\s/g, ' ')
    .trim();
  const zone = time.find((p) => p.type === 'timeZoneName')?.value ?? tz;
  return `${day} at ${clock} (${zone})`;
}
