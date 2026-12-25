import { ChangeDetectionStrategy, Component, ElementRef, Input, computed, inject, signal, viewChild } from '@angular/core';
import { IndianState, StatesService } from '../services/states.service';
import { I18n } from './i18n.service';
import { DEFAULT_LANGUAGE, LANGUAGES } from './languages';
import { TPipe } from './t.pipe';

/** The language button in a page's header, and the box where a visitor chooses state and language. */
@Component({
  selector: 'app-language-switch',
  standalone: true,
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="ls-open" [class.ls-light]="light" (click)="open()" aria-haspopup="dialog"
      [attr.aria-label]="('Language' | t) + ': ' + current()">
      <i class="fa fa-globe" aria-hidden="true"></i><span>{{ current() }}</span>
    </button>
    <dialog #dialog aria-labelledby="lsTitle" (click)="onBackdrop($event)">
      <div class="ls-box">
        <div class="ls-head">
          <h2 id="lsTitle">{{ 'Choose your language' | t }}</h2>
          <button type="button" class="ls-close" (click)="dialog.close()" [attr.aria-label]="'Close' | t"><span aria-hidden="true">&times;</span></button>
        </div>
        @if (states().length > 1) {
          <label for="lsState">{{ 'State' | t }}</label>
          <select id="lsState" (change)="chooseState($any($event.target).value)">
            @for (state of states(); track state.code) {
              <option [value]="state.code" [selected]="state.code === i18n.state()">{{ state.names[i18n.lang()] || state.name }}</option>
            }
          </select>
        }
        <ul>
          @for (lang of choices(); track lang.code) {
            <li>
              <button type="button" [lang]="lang.code" [attr.aria-pressed]="lang.code === i18n.lang()" (click)="choose(lang.code)">
                {{ lang.local_name }}
                @if (lang.code === i18n.lang()) { <i class="fa fa-check" aria-hidden="true"></i> }
              </button>
            </li>
          }
        </ul>
        @if (failed()) { <p role="alert">{{ 'The language did not load. Check your internet and try again.' | t }}</p> }
      </div>
    </dialog>
  `,
  styleUrl: './language-switch.component.scss',
})
export class LanguageSwitchComponent {
  /** On a dark header. */
  @Input() light = false;

  readonly i18n = inject(I18n);
  private readonly service = inject(StatesService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly states = signal<IndianState[]>([]);
  readonly failed = signal(false);
  readonly current = computed(() => LANGUAGES.find((lang) => lang.code === this.i18n.lang())!.local_name);
  /** The chosen state's languages that the app is ready in. Until the states have loaded: all of them. */
  readonly choices = computed(() => {
    const state = this.states().find((s) => s.code === this.i18n.state());
    if (!state) return LANGUAGES;
    return state.languages.flatMap(({ code }) => LANGUAGES.filter((lang) => lang.code === code));
  });

  open(): void {
    this.failed.set(false);
    this.dialog().nativeElement.showModal();
    if (this.states().length) return;
    this.service.states().subscribe({
      next: (states) => this.states.set(states.filter((state) => state.is_active)),
      error: () => {}, // the languages can still be chosen
    });
  }

  chooseState(code: string): void {
    this.i18n.useState(code);
    // A language the new state does not have can't stay.
    if (!this.choices().some((lang) => lang.code === this.i18n.lang())) this.i18n.use(DEFAULT_LANGUAGE);
  }

  async choose(code: string): Promise<void> {
    this.failed.set(false);
    await this.i18n.use(code);
    if (this.i18n.lang() === code) this.dialog().nativeElement.close();
    else this.failed.set(true);
  }

  /** A press beside the box closes it. */
  onBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
