import { ChangeDetectionStrategy, Component } from '@angular/core';

@Component({
  selector: 'app-about-us',
  templateUrl: './about-us.component.html',
  styleUrls: ['./about-us.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutUsComponent {
  /** Opens a chat with the first message already written. */
  readonly whatsapp =
    'https://wa.me/919429558759?text=' + encodeURIComponent('નમસ્તે, મારે PostNew પર પોસ્ટર મુકાવવું છે.');
}
