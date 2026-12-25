import { Component, ElementRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TrackedPoster, TrackService } from 'src/app/common/services/track.service';
import { environment } from 'src/environments/environment';

type PosterSort = 'latest' | 'forms' | 'week' | 'name';

const PAGE_SIZE = 25;
const SORTS: { code: PosterSort; label: string }[] = [
  { code: 'latest', label: 'Newest form first' },
  { code: 'week', label: 'Busiest in the last 7 days' },
  { code: 'forms', label: 'Most forms' },
  { code: 'name', label: 'Poster name' },
];

const nameOf = (p: TrackedPoster) => p.title || p.img_id;
const byLatest = (a: TrackedPoster, b: TrackedPoster) => (b.latest_download || '').localeCompare(a.latest_download || '');
const ORDER: Record<PosterSort, (a: TrackedPoster, b: TrackedPoster) => number> = {
  latest: byLatest,
  forms: (a, b) => b.total_downloads - a.total_downloads || byLatest(a, b),
  week: (a, b) => b.last_7_days - a.last_7_days || byLatest(a, b),
  name: (a, b) => nameOf(a).localeCompare(nameOf(b)),
};

/** Every poster that has saved forms; a row opens the poster's forms. */
@Component({
  selector: 'app-track-list',
  templateUrl: './track-list.component.html',
  styleUrl: './track-list.component.scss',
})
export class TrackListComponent {
  private readonly trackService = inject(TrackService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;

  readonly thumbUrl = environment.MasterApi + '/thumb-images/';
  readonly sorts = SORTS;

  readonly posters = signal<TrackedPoster[]>([]);
  readonly loading = signal(true);
  readonly problem = signal('');
  readonly noPicture = signal<ReadonlySet<string>>(new Set());

  // Kept in the address, so Back returns to the same list.
  private readonly params = this.route.snapshot.queryParamMap;
  readonly search = signal(this.params.get('search') || '');
  readonly sort = signal<PosterSort>(SORTS.find((s) => s.code === this.params.get('sort'))?.code || 'latest');
  readonly page = signal(Math.max(1, Math.floor(Number(this.params.get('page'))) || 1));

  readonly found = computed(() => {
    const term = this.search().trim().toLowerCase();
    return this.posters()
      .filter((p) => !term || nameOf(p).toLowerCase().includes(term) || p.img_id.toLowerCase().includes(term))
      .sort(ORDER[this.sort()]);
  });
  readonly pages = computed(() => Math.max(1, Math.ceil(this.found().length / PAGE_SIZE)));
  readonly current = computed(() => Math.min(this.page(), this.pages()));
  readonly shown = computed(() => this.found().slice((this.current() - 1) * PAGE_SIZE, this.current() * PAGE_SIZE));
  readonly forms = computed(() => this.posters().reduce((n, p) => n + p.total_downloads, 0));

  constructor() {
    this.load();
    effect(() => {
      const queryParams = {
        search: this.search().trim() || null,
        sort: this.sort() === 'latest' ? null : this.sort(),
        page: this.page() > 1 ? this.page() : null,
      };
      untracked(() => this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true }));
    });
  }

  load(): void {
    this.loading.set(true);
    this.problem.set('');
    this.trackService.getAllTrackedPosters().subscribe({
      next: (list) => {
        this.posters.set(list || []);
        this.loading.set(false);
      },
      error: (err) => {
        this.problem.set(err?.message || 'Could not load the tracking list.');
        this.loading.set(false);
      },
    });
  }

  find(text: string): void {
    this.search.set(text);
    this.page.set(1);
  }

  order(code: PosterSort): void {
    this.sort.set(code);
    this.page.set(1);
  }

  go(page: number): void {
    this.page.set(page);
    this.host.scrollIntoView();
  }

  pictureFailed(id: string): void {
    this.noPicture.update((s) => new Set(s).add(id));
  }
}
