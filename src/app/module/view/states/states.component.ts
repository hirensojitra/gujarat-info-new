import { ChangeDetectionStrategy, Component, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import { IndianState, StateInput, StateLanguage, StatesService, errorText } from 'src/app/common/services/states.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { INDIAN_STATES } from './indian-states';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { I18nModule } from 'src/app/common/i18n/i18n.module';
import { placeName } from 'src/app/common/helpers/place.helper';

const COMMON = ['en', 'hi'];

/** Owner: which states there are, the languages each one uses, and which are open to visitors. */
@Component({
  selector: 'app-states',
  standalone: true,
  imports: [FormsModule, RouterLink, I18nModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './states.component.html',
  styleUrl: './states.component.scss',
})
export class StatesComponent implements OnInit {
  private service = inject(StatesService);
  private toast = inject(ToastService);
  readonly i18n = inject(I18n);
  readonly placeName = placeName;
  private confirm = inject(ConfirmDialogService);

  readonly states = signal<IndianState[]>([]);
  readonly languages = signal<StateLanguage[]>([]);
  readonly status = signal<'loading' | 'ready' | 'failed'>('loading');

  // The form in the dialog
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly editing = signal<IndianState | null>(null);
  readonly own = signal<string[]>([]);
  readonly saving = signal(false);
  readonly problem = signal('');
  form = { code: '', name: '', names: {} as Record<string, string>, is_active: false };

  /** The states not added yet, to choose from. */
  readonly suggestions = computed(() => {
    const added = new Set(this.states().map((state) => state.code));
    return INDIAN_STATES.filter((state) => !added.has(state.code));
  });
  readonly choices = computed(() => this.languages().filter((lang) => !COMMON.includes(lang.code)));
  /** The languages the state's name is written in: its own, then Hindi. */
  readonly nameLanguages = computed(() =>
    [...this.own(), 'hi'].map((code) => this.languages().find((lang) => lang.code === code)).filter((l): l is StateLanguage => !!l)
  );

  ngOnInit(): void {
    this.load();
  }

  async load(): Promise<void> {
    if (!this.states().length) this.status.set('loading');
    try {
      const [states, languages] = await Promise.all([
        firstValueFrom(this.service.states()),
        firstValueFrom(this.service.languages()),
      ]);
      this.states.set(states);
      this.languages.set(languages);
      this.status.set('ready');
    } catch {
      this.status.set('failed');
    }
  }

  open(state: IndianState | null): void {
    this.editing.set(state);
    this.problem.set('');
    this.own.set((state?.languages || []).map((lang) => lang.code).filter((code) => !COMMON.includes(code)));
    this.form = {
      code: state?.code || '',
      name: state?.name || '',
      names: { ...state?.names },
      is_active: !!state?.is_active,
    };
    this.dialog().nativeElement.showModal();
  }

  /** Fill the form from the list of states. */
  suggest(code: string): void {
    const found = INDIAN_STATES.find((state) => state.code === code);
    if (!found) return;
    this.form = { ...this.form, code: found.code, name: found.name, names: { ...found.names } };
    this.own.set([...found.languages]);
  }

  toggleLanguage(code: string, on: boolean): void {
    this.own.update((own) => (on ? [...own, code] : own.filter((lang) => lang !== code)));
  }

  async save(): Promise<void> {
    if (this.saving()) return;
    if (!this.form.code) {
      this.problem.set('Choose a state.');
      return;
    }
    const names = Object.fromEntries(this.nameLanguages().map(({ code }) => [code, (this.form.names[code] || '').trim()]));
    const input: StateInput = { code: this.form.code, name: this.form.name, names, languages: this.own(), is_active: this.form.is_active };
    this.saving.set(true);
    this.problem.set('');
    try {
      await firstValueFrom(this.service.saveState(this.editing()?.id ?? null, input));
      this.dialog().nativeElement.close();
      this.toast.show(this.i18n.t('{name} saved', { name: placeName(input, this.i18n.lang()) }), { class: 'bg-success', title: 'States' });
      await this.load();
    } catch (error) {
      this.problem.set(errorText(error));
    } finally {
      this.saving.set(false);
    }
  }

  async remove(state: IndianState): Promise<void> {
    const sure = await this.confirm.ask({
      title: this.i18n.t('Delete {name}?', { name: placeName(state, this.i18n.lang()) }),
      message: 'Its languages and name are removed. This cannot be undone.',
      confirmText: 'Delete state',
      danger: true,
    });
    if (!sure) return;
    try {
      await firstValueFrom(this.service.deleteState(state.id));
      await this.load();
    } catch (error) {
      this.toast.show(errorText(error), { class: 'bg-danger', title: 'States' });
    }
  }
}
