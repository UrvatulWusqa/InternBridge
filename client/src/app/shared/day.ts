import { formatDate } from '@angular/common';
import { LOCALE_ID, Pipe, PipeTransform, inject } from '@angular/core';

const ZONE = '+0500'; // Pakistan has no summer time.

/** Shows a day such as "2026-11-09" as "9 Nov 2026", whatever the time zone of this computer. */
@Pipe({ name: 'day' })
export class DayPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  transform(day: string | null | undefined, format = 'd MMM y'): string {
    return day ? formatDate(`${day}T00:00:00+05:00`, format, this.locale, ZONE) : '';
  }
}

/** Shows "14:30" as "2:30 pm". */
@Pipe({ name: 'time' })
export class TimePipe implements PipeTransform {
  transform(time: string): string {
    const [hour, minute] = time.split(':');
    return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? 'am' : 'pm'}`;
  }
}

/** Today in Pakistan as "YYYY-MM-DD", which is also what a date input uses. */
export const today = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Karachi' }).format(new Date());

/** "6 weeks", or "6 weeks and 3 days". */
export function lengthText(days: number): string {
  const rest = days % 7;
  return `${Math.floor(days / 7)} weeks${rest ? ` and ${rest} ${rest === 1 ? 'day' : 'days'}` : ''}`;
}
