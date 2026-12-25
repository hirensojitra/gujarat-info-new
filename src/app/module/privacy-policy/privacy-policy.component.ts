import { Component, inject } from '@angular/core';
import { I18n } from 'src/app/common/i18n/i18n.service';

@Component({
  selector: 'app-privacy-policy',
  templateUrl: './privacy-policy.component.html',
  styleUrl: './privacy-policy.component.scss'
})
export class PrivacyPolicyComponent {
  readonly i18n = inject(I18n);

}
