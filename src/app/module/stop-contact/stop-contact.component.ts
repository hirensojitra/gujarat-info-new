import { Component } from '@angular/core';
import { TrackService } from 'src/app/common/services/track.service';

@Component({
  selector: 'app-stop-contact',
  templateUrl: './stop-contact.component.html',
  styleUrls: ['./stop-contact.component.scss'],
})
export class StopContactComponent {
  mobile = '';
  sending = false;
  done: string | null = null;
  error: string | null = null;

  constructor(private trackService: TrackService) {}

  /** Same rule as the server: an Indian mobile (10 digits from 6–9), or + and 8–15 digits. */
  get valid(): boolean {
    const typed = this.mobile.trim();
    if (!/^[\d\s+()-]+$/.test(typed)) return false;
    let d = typed.replace(/\D/g, '');
    if (d.startsWith('0091')) d = d.slice(4);
    else if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
    else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
    return /^[6-9]\d{9}$/.test(d) || (typed.startsWith('+') && d.length >= 8 && d.length <= 15);
  }

  submit(): void {
    this.error = null;
    if (!this.valid) {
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
