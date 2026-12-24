import { Component, afterNextRender } from '@angular/core';
import { isMobileNumber } from 'src/app/common/helpers/mobile-number.helper';
import { TrackService } from 'src/app/common/services/track.service';

@Component({
  selector: 'app-stop-contact',
  templateUrl: './stop-contact.component.html',
  styleUrls: ['./stop-contact.component.scss'],
})
export class StopContactComponent {
  /** Until the page is running, the browser itself would send the form and put the number in the address. */
  ready = false;
  mobile = '';
  sending = false;
  done: string | null = null;
  error: string | null = null;

  constructor(private trackService: TrackService) {
    afterNextRender(() => (this.ready = true));
  }

  submit(): void {
    this.error = null;
    if (!isMobileNumber(this.mobile)) {
      this.error = 'મોબાઇલ નંબર બરાબર નથી. 10 આંકડાનો નંબર લખો.';
      return;
    }
    this.sending = true;
    this.trackService.requestOptOut(this.mobile.trim()).subscribe({
      next: () => {
        this.sending = false;
        // The same answer for every number: it must not tell whether we know it.
        this.done = 'થઈ ગયું. આ નંબર અમારી યાદીમાં હશે તો અમે પોસ્ટર અંગે ફરી સંપર્ક નહીં કરીએ.';
      },
      error: () => {
        this.sending = false;
        this.error = 'મોકલી શકાયું નહીં. થોડી વાર પછી ફરી પ્રયત્ન કરો.';
      },
    });
  }
}
