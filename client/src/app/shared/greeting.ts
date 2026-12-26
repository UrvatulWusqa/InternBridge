/** The name to greet someone with: "Dr. Sana Iqbal" becomes "Sana". */
export function firstName(name = ''): string {
  return name.replace(/^(dr|prof|mr|mrs|ms|engr)\.?\s+/i, '').split(' ')[0];
}

/** Uses the hour in Pakistan, not the hour on this computer. */
export function greeting(now = new Date()): string {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: 'Asia/Karachi' }).format(now));
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}
