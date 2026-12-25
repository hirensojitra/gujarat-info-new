import { Pipe, PipeTransform, inject } from '@angular/core';
import { DayStyle, I18n } from './i18n.service';

/** A date in the reader's language: "24 Dec 2026", with `'time'` "24 Dec 2026, 10:05 am", with `'clock'` "10:05 am". */
@Pipe({ name: 'day', standalone: true, pure: false })
export class DayPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(value: string | number | Date | null | undefined, style: DayStyle = 'day'): string {
    return this.i18n.day(value, style);
  }
}
