import { Component, afterNextRender, computed, inject } from '@angular/core';
import { isMobileNumber } from 'src/app/common/helpers/mobile-number.helper';
import { TrackService } from 'src/app/common/services/track.service';
import { I18n } from 'src/app/common/i18n/i18n.service';

@Component({
  selector: 'app-data-deletion-instructions',
  templateUrl: './data-deletion-instructions.component.html',
  styleUrl: './data-deletion-instructions.component.scss',
})
export class DataDeletionInstructionsComponent {
  /** Until the page is running, the browser itself would send the form and put the number in the address. */
  ready = false;
  mobile = '';
  email = '';
  sending = false;
  done = false;
  error: string | null = null;
  wrong: 'mobile' | 'email' | null = null;

  private readonly i18n = inject(I18n);
  /** An email to us with the request already written. */
  readonly mail = computed(() => {
    const subject = this.i18n.t('Delete my data');
    const body = this.i18n.t(
      'Hello,\n\nPlease delete my data from PostNew.\n\nMy name: \nMobile number I used on the poster form: \n'
    );
    const text = (value: string) => encodeURIComponent(value.replace(/\n/g, '\r\n'));
    return `mailto:gujaratuvach@gmail.com?subject=${text(subject)}&body=${text(body)}`;
  });

  constructor(private trackService: TrackService) {
    afterNextRender(() => (this.ready = true));
  }

  submit(): void {
    const mobile = this.mobile.trim();
    const email = this.email.trim();
    this.error = null;
    this.wrong = null;
    if (mobile ? !isMobileNumber(mobile) : !email) {
      return this.refuse('mobile', mobile ? 'That mobile number is not right. Enter 10 digits.' : 'Enter a mobile number or an email.');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return this.refuse('email', 'That email is not right. Check it again.');
    }
    this.sending = true;
    this.trackService.requestDataDeletion(mobile, email).subscribe({
      next: () => {
        this.sending = false;
        this.done = true;
      },
      error: () => {
        this.sending = false;
        this.error = 'It could not be sent. Try again in a while, or email us.';
      },
    });
  }

  private refuse(field: 'mobile' | 'email', message: string): void {
    this.wrong = field;
    this.error = message;
  }
}
