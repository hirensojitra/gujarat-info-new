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
      this.error = 'That mobile number is not right. Enter 10 digits.';
      return;
    }
    this.sending = true;
    this.trackService.requestOptOut(this.mobile.trim()).subscribe({
      next: () => {
        this.sending = false;
        // The same answer for every number: it must not tell whether we know it.
        this.done = 'Done. If this number is in our list, we will not contact it about posters again.';
      },
      error: () => {
        this.sending = false;
        this.error = 'It could not be sent. Try again in a while.';
      },
    });
  }
}
