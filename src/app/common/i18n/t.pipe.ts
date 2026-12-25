import { Pipe, PipeTransform, inject } from '@angular/core';
import { I18n, TextValues } from './i18n.service';

/** The English text in the visitor's language. Not pure: it changes with the language. */
@Pipe({ name: 't', standalone: true, pure: false })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(text: string, values?: TextValues): string {
    return this.i18n.t(text, values);
  }
}
