import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { catchError, of } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { I18nModule } from 'src/app/common/i18n/i18n.module';
import { TrackService } from 'src/app/common/services/track.service';

/** The four tracking pages, on top of each of them. */
@Component({
  selector: 'app-track-tabs',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, I18nModule],
  template: `
    <nav [attr.aria-label]="'Tracking pages' | t">
      <a routerLink="/track" [class.on]="!contacts.isActive && !insights.isActive && !privacy.isActive"
         [attr.aria-current]="!contacts.isActive && !insights.isActive && !privacy.isActive ? 'page' : null">{{ 'Posters' | t }}</a>
      <a routerLink="/track/contacts" routerLinkActive="on" ariaCurrentWhenActive="page" #contacts="routerLinkActive">{{ 'Contacts' | t }}</a>
      <a routerLink="/track/insights" routerLinkActive="on" ariaCurrentWhenActive="page" #insights="routerLinkActive">{{ 'Insights' | t }}</a>
      <a routerLink="/track/privacy" routerLinkActive="on" ariaCurrentWhenActive="page" #privacy="routerLinkActive">{{ 'Privacy' | t }}
        @if (toDelete()) {
          <span class="count" data-test="deletion-count">{{ '{n} to delete' | t: { n: toDelete()! } }}</span>
        }
      </a>
    </nav>
  `,
  styleUrl: './track-tabs.component.scss',
})
export class TrackTabsComponent {
  /** Data deletion requests waiting on the Privacy page. */
  readonly toDelete = toSignal(inject(TrackService).getDeletionRequestCount().pipe(catchError(() => of(0))), { initialValue: 0 });
}
