import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PAGE_STATUS } from 'src/app/common/helpers/page-status';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

/** For an address that leads nowhere. */
@Component({
  standalone: true,
  imports: [RouterLink, I18nModule],
  template: `
    <header>
      <a routerLink="/latest" [attr.aria-label]="'PostNew home page' | t">
        <img src="assets/images/svg/logo-large.svg" alt="PostNew.in" width="200" height="40">
      </a>
      <app-language-switch></app-language-switch>
    </header>
    <main>
      <h1>{{ 'This page was not found' | t }}</h1>
      <p>{{ 'The link may be wrong, or the page was removed.' | t }}</p>
      <a class="btn" routerLink="/latest">{{ 'See new posters' | t }}</a>
    </main>
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-height: 100dvh; background: #eceff6; color: #1e2333; font: 16px 'Hind Vadodara', 'Hind', sans-serif; }
    header { display: flex; align-items: center; justify-content: space-between; min-height: 52px; padding-inline: max(16px, calc((100% - 1256px) / 2)); background: #fff; }
    img { display: block; width: auto; height: 28px; }
    main { flex-grow: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 32px 20px; text-align: center; }
    h1 { margin: 0; font: 700 26px/1.2 'Anek Gujarati', 'Anek Devanagari', 'Hind Vadodara', sans-serif; }
    p { margin: 0; color: #4a5068; }
    .btn { display: inline-flex; align-items: center; min-height: 48px; margin-top: 16px; padding-inline: 32px; border-radius: 12px; background: #3963ee; color: #fff; font-size: 18px; font-weight: 600; }
    .btn:hover { background: #2d4fd6; color: #fff; }
  `,
})
export class NotFoundComponent {
  constructor() {
    const status = inject(PAGE_STATUS, { optional: true });
    if (status) status.code = 404;
  }
}
