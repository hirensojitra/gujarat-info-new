import { Component, afterNextRender } from '@angular/core';
import { isMobileNumber } from 'src/app/common/helpers/mobile-number.helper';
import { TrackService } from 'src/app/common/services/track.service';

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

  constructor(private trackService: TrackService) {
    afterNextRender(() => (this.ready = true));
  }

  submit(): void {
    const mobile = this.mobile.trim();
    const email = this.email.trim();
    this.error = null;
    this.wrong = null;
    if (mobile ? !isMobileNumber(mobile) : !email) {
      return this.refuse('mobile', mobile ? 'મોબાઇલ નંબર બરાબર નથી. 10 આંકડાનો નંબર લખો.' : 'મોબાઇલ નંબર અથવા ઇમેઇલ લખો.');
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return this.refuse('email', 'ઇમેઇલ બરાબર નથી. ફરી તપાસો.');
    }
    this.sending = true;
    this.trackService.requestDataDeletion(mobile, email).subscribe({
      next: () => {
        this.sending = false;
        this.done = true;
      },
      error: () => {
        this.sending = false;
        this.error = 'મોકલી શકાયું નહીં. થોડી વાર પછી ફરી પ્રયત્ન કરો અથવા અમને ઇમેઇલ કરો.';
      },
    });
  }

  private refuse(field: 'mobile' | 'email', message: string): void {
    this.wrong = field;
    this.error = message;
  }
}
