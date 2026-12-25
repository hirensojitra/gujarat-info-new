import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnInit, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { combineLatest, firstValueFrom } from 'rxjs';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import {
  IndianState,
  Place,
  PlaceInput,
  PlaceKind,
  PlacePage,
  StatesService,
  errorText,
} from 'src/app/common/services/states.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { I18nModule } from 'src/app/common/i18n/i18n.module';
import { placeName } from 'src/app/common/helpers/place.helper';

const PAGE_SIZE = 20;
const EMPTY: PlacePage = { items: [], total: 0, active_count: 0, deleted_count: 0 };

/** One and many, for titles and buttons. */
const WORDS: Record<PlaceKind, [string, string]> = {
  district: ['district', 'districts'],
  taluka: ['taluka', 'talukas'],
  village: ['village', 'villages'],
  city: ['city', 'cities'],
};

interface Row {
  id?: string;
  name: string;
  names: Record<string, string>;
  is_metro: boolean;
}

/**
 * Districts, talukas, villages and cities: one page, told by the route which
 * kind it lists. The address holds the choices (state, district, taluka,
 * search, page), so Back, refresh and shared links keep them.
 */
@Component({
  selector: 'app-places',
  standalone: true,
  imports: [FormsModule, I18nModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './places.component.html',
  styleUrl: './places.component.scss',
})
export class PlacesComponent implements OnInit {
  private service = inject(StatesService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private toast = inject(ToastService);
  private confirm = inject(ConfirmDialogService);
  private destroyRef = inject(DestroyRef);
  readonly i18n = inject(I18n);
  readonly placeName = placeName;

  readonly kind = signal<PlaceKind>('district');
  readonly status = signal<'loading' | 'ready' | 'failed'>('loading');
  /** True while a list that is already shown is being replaced. */
  readonly busy = signal(false);

  readonly states = signal<IndianState[]>([]);
  readonly districts = signal<Place[]>([]);
  readonly talukas = signal<Place[]>([]);
  readonly state = signal<IndianState | null>(null);
  readonly districtId = signal('');
  readonly talukaId = signal('');

  readonly list = signal<PlacePage>(EMPTY);
  readonly deleted = signal(false);
  readonly search = signal('');
  readonly page = signal(1);
  readonly sort = signal('name');
  readonly chosen = signal<ReadonlySet<string>>(new Set());

  readonly one = computed(() => this.i18n.t(WORDS[this.kind()][0]));
  readonly many = computed(() => this.i18n.t(WORDS[this.kind()][1]));
  /** The languages names are written in, besides English. */
  readonly languages = computed(() => (this.state()?.languages || []).filter((lang) => lang.code !== 'en'));
  readonly pages = computed(() => Math.max(1, Math.ceil(this.list().total / PAGE_SIZE)));
  readonly allChosen = computed(() => this.list().items.length > 0 && this.list().items.every((p) => this.chosen().has(p.id)));
  /** What the listed places belong to. */
  readonly parentId = computed(() => {
    if (this.kind() === 'village') return this.talukaId();
    return this.kind() === 'taluka' ? this.districtId() : this.state()?.id || '';
  });

  // The form in the dialog
  readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  readonly rows = signal<Row[]>([]);
  readonly saving = signal(false);
  readonly problem = signal('');
  readonly editing = computed(() => !!this.rows()[0]?.id);
  moveTo = '';

  private params: Params = {};
  private latest = 0;
  private typing?: ReturnType<typeof setTimeout>;

  ngOnInit(): void {
    combineLatest([this.route.data, this.route.queryParams])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(([data, params]) => {
        this.kind.set(data['kind']);
        this.params = params;
        this.load();
      });
    this.destroyRef.onDestroy(() => clearTimeout(this.typing));
  }

  /** Read the choices from the address, fill in the missing ones, and load the list. */
  async load(): Promise<void> {
    const turn = ++this.latest;
    const { params } = this;
    const kind = this.kind();
    const old = () => turn !== this.latest; // a newer choice was made meanwhile
    this.status.set(this.status() === 'ready' ? 'ready' : 'loading');
    this.busy.set(true);
    try {
      const states = this.states().length ? this.states() : await firstValueFrom(this.service.states());
      if (old()) return;
      this.states.set(states);
      const code = params['state'] || this.service.lastState || 'GJ';
      const state = states.find((s) => s.code === code) || states.find((s) => s.code === 'GJ') || states[0];
      if (!state) throw new Error('No states');
      this.service.lastState = state.code;

      let districts: Place[] = [];
      let talukas: Place[] = [];
      let districtId = '';
      let talukaId = '';
      if (kind === 'taluka' || kind === 'village') {
        districts = (await firstValueFrom(this.service.places('district', state.id, { limit: 1000 }))).items;
        if (old()) return;
        districtId = pick(districts, params['district']);
        if (kind === 'village' && districtId) {
          talukas = (await firstValueFrom(this.service.places('taluka', districtId, { limit: 1000 }))).items;
          if (old()) return;
          talukaId = pick(talukas, params['taluka']);
        }
      }
      const parentId = kind === 'village' ? talukaId : kind === 'taluka' ? districtId : state.id;
      const deleted = params['deleted'] === '1';
      const search = params['search'] || '';
      const page = Math.max(1, Number(params['page']) || 1);
      const sort = ['name', '-name', '-id'].includes(params['sort']) ? params['sort'] : 'name';
      const list = parentId
        ? await firstValueFrom(
            this.service.places(kind, parentId, {
              deleted,
              search,
              page,
              limit: PAGE_SIZE,
              sortBy: sort.replace('-', ''),
              sortOrder: sort.startsWith('-') ? 'DESC' : 'ASC',
            })
          )
        : EMPTY;
      if (old()) return;
      if (!list.items.length && list.total && page > 1) {
        this.go({ page: null }); // the last place of the last page is gone
        return;
      }
      this.state.set(state);
      this.districts.set(districts);
      this.talukas.set(talukas);
      this.districtId.set(districtId);
      this.talukaId.set(talukaId);
      this.deleted.set(deleted);
      // Not while the person is still typing the next letters.
      if (!this.typing) this.search.set(search);
      this.page.set(page);
      this.sort.set(sort);
      this.list.set(list);
      this.chosen.set(new Set());
      this.status.set('ready');
    } catch {
      if (!old()) this.status.set('failed');
    } finally {
      if (!old()) this.busy.set(false);
    }
  }

  /** Change choices in the address; the list follows. Every change but the page itself starts at page 1. */
  go(changes: Params, replaceUrl = false): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { page: null, ...changes },
      queryParamsHandling: 'merge',
      replaceUrl,
    });
  }

  chooseState(code: string): void {
    this.go({ state: code, district: null, taluka: null, search: null });
  }

  chooseDistrict(id: string): void {
    this.go({ state: this.state()?.code, district: id, taluka: null, search: null });
  }

  chooseTaluka(id: string): void {
    this.go({ state: this.state()?.code, district: this.districtId(), taluka: id, search: null });
  }

  type(text: string): void {
    this.search.set(text);
    clearTimeout(this.typing);
    this.typing = setTimeout(() => {
      this.typing = undefined;
      this.go({ search: text.trim() || null }, true);
    }, 400);
  }

  choose(id: string, on: boolean): void {
    const next = new Set(this.chosen());
    on ? next.add(id) : next.delete(id);
    this.chosen.set(next);
  }

  chooseAll(on: boolean): void {
    this.chosen.set(new Set(on ? this.list().items.map((place) => place.id) : []));
  }

  open(places: Place[]): void {
    this.problem.set('');
    this.moveTo = this.parentId();
    this.rows.set(
      places.length
        ? places.map((p) => ({ id: p.id, name: p.name, names: { ...p.names }, is_metro: !!p.is_metro }))
        : [newRow()]
    );
    this.dialog().nativeElement.showModal();
  }

  openChosen(): void {
    this.open(this.list().items.filter((place) => this.chosen().has(place.id)));
  }

  addRow(): void {
    this.rows.update((rows) => [...rows, newRow()]);
  }

  removeRow(index: number): void {
    this.rows.update((rows) => rows.filter((_, i) => i !== index));
  }

  async save(): Promise<void> {
    if (this.saving()) return;
    // Rows left empty at the end of "add" are not places.
    const rows = this.editing() ? this.rows() : this.rows().filter((row) => row.name.trim() || Object.values(row.names).some((n) => n?.trim()));
    if (!rows.length || rows.some((row) => !row.name.trim())) {
      this.problem.set('Every place needs its English name.');
      return;
    }
    const languages = this.languages();
    const places: PlaceInput[] = rows.map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      name: row.name,
      names: Object.fromEntries(languages.map(({ code }) => [code, row.names[code] || ''])),
      ...(this.kind() === 'city' ? { is_metro: row.is_metro } : {}),
    }));
    this.saving.set(true);
    this.problem.set('');
    try {
      await firstValueFrom(this.service.savePlaces(this.kind(), this.parentId(), places));
      if (this.editing() && this.moveTo !== this.parentId()) {
        await firstValueFrom(this.service.movePlaces(this.kind(), rows.map((row) => row.id!), this.moveTo));
      }
      this.dialog().nativeElement.close();
      this.toast.show(rows.length === 1 ? this.i18n.t('{name} saved', { name: rows[0].name.trim() }) : this.i18n.t('{n} {places} saved', { n: rows.length, places: this.many() }), {
        class: 'bg-success',
        title: 'Saved',
      });
      this.load();
    } catch (error) {
      this.problem.set(errorText(error));
    } finally {
      this.saving.set(false);
    }
  }

  /** Delete, or bring back, one place or the chosen ones. */
  async setDeleted(places: Place[], deleted: boolean): Promise<void> {
    if (deleted) {
      const sure = await this.confirm.ask({
        title: places.length === 1 ? this.i18n.t('Delete this {place}?', { place: this.one() }) : this.i18n.t('Delete {n} {places}?', { n: places.length, places: this.many() }),
        subject: places.length === 1 ? places[0].name : undefined,
        message: 'You can bring it back from Deleted items.',
      });
      if (!sure) return;
    }
    try {
      await firstValueFrom(this.service.setPlacesDeleted(this.kind(), places.map((place) => place.id), deleted));
      this.load();
    } catch (error) {
      this.toast.show(errorText(error), { class: 'bg-danger', title: 'Not changed' });
    }
  }

  setChosenDeleted(deleted: boolean): void {
    this.setDeleted(this.list().items.filter((place) => this.chosen().has(place.id)), deleted);
  }
}

/** The asked-for place if it is in the list, else the first one. */
function pick(places: Place[], id?: string): string {
  return places.find((place) => place.id === id)?.id || places[0]?.id || '';
}

function newRow(): Row {
  return { name: '', names: {}, is_metro: false };
}
