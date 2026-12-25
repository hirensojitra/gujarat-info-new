import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { catchError, of } from 'rxjs';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { TrackInsights, TrackService } from 'src/app/common/services/track.service';
import { statusLabel } from '../contact-utils';

/** One column of the chart: a day, or a week when the period is long. */
interface Column {
  label: string; // "24 Dec" or "Week of 2 Dec"
  from: string; // yyyy-mm-dd, for the link to Contacts
  to: string;
  submissions: number;
  newPeople: number;
  x: number;
  y: number;
  w: number;
  h: number;
  path: string;
}

interface Tick {
  y: number;
  label: string;
}

const RANGES = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: 'Year' },
];

/** yyyy-mm-dd for today plus n days, in India. */
function istDay(offset = 0): string {
  return new Date(Date.now() + 5.5 * 3600e3 + offset * 86400e3).toISOString().slice(0, 10);
}

@Component({
  selector: 'app-insights',
  templateUrl: './insights.component.html',
  styleUrls: ['./insights.component.scss'],
})
export class InsightsComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly ranges = RANGES;
  readonly statusLabel = statusLabel;

  // Chart geometry in real pixels: W follows the box's width so text keeps its size.
  W = 800;
  readonly H = 240;
  readonly pad = { top: 12, right: 8, bottom: 28, left: 40 };

  rangeDays: number | null = 30;
  from = istDay(-29);
  to = istDay(0);
  posterId = '';
  posters: { id: string; title: string }[] = [];

  data: TrackInsights | null = null;
  loading = true;
  errorMessage: string | null = null;

  columns: Column[] = [];
  ticks: Tick[] = [];
  xLabels: { x: number; label: string }[] = [];
  weekly = false;
  hover: Column | null = null;
  showTable = false;

  private request = 0;
  private resize?: ResizeObserver;
  private boxEl?: HTMLElement;

  @ViewChild('chartBox') set chartBox(ref: ElementRef<HTMLElement> | undefined) {
    // The box comes and goes with the table view and loading; watch whichever is on screen.
    this.resize?.disconnect();
    this.boxEl = ref?.nativeElement;
    if (this.boxEl && typeof ResizeObserver !== 'undefined') {
      this.resize = new ResizeObserver(() => this.zone.run(() => this.fitWidth()));
      this.resize.observe(this.boxEl);
    }
  }

  constructor(
    private trackService: TrackService,
    private route: ActivatedRoute,
    public router: Router,
    private zone: NgZone,
    private i18n: I18n
  ) {
    // The chart's dates are drawn once, so draw them again in the new language.
    this.i18n.changed.pipe(takeUntilDestroyed()).subscribe(() => this.data && this.buildChart(this.data));
  }

  ngAfterViewInit(): void {
    this.fitWidth();
  }

  ngOnDestroy(): void {
    this.resize?.disconnect();
  }

  private fitWidth(): void {
    const w = Math.round(this.boxEl?.clientWidth || 0);
    if (w > 0 && Math.abs(w - this.W) > 1) {
      this.W = Math.max(280, w);
      if (this.data) this.buildChart(this.data);
    }
  }

  ngOnInit(): void {
    const p = this.route.snapshot.queryParams;
    const day = /^\d{4}-\d{2}-\d{2}$/;
    if (day.test(p['from'] || '') && day.test(p['to'] || '')) {
      this.from = p['from'];
      this.to = p['to'];
      this.rangeDays = null;
    } else if (RANGES.some((r) => r.days === +p['days'])) {
      this.setRange(+p['days'], false);
    }
    this.posterId = p['poster'] || '';
    this.trackService
      .getAllTrackedPosters()
      .pipe(catchError(() => of([] as any[])))
      .subscribe((list) => {
        this.posters = (list || [])
          .map((x: any) => ({ id: x.img_id, title: x.title || x.img_id }))
          .sort((a: any, b: any) => a.title.localeCompare(b.title));
      });
    this.load();
  }

  setRange(days: number, reload = true): void {
    this.rangeDays = days;
    this.to = istDay(0);
    this.from = istDay(-(days - 1));
    if (reload) this.changed();
  }

  customDates(): void {
    this.rangeDays = null;
    if (this.from && this.to) this.changed();
  }

  changed(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      replaceUrl: true,
      queryParams: {
        days: this.rangeDays || null,
        from: this.rangeDays ? null : this.from,
        to: this.rangeDays ? null : this.to,
        poster: this.posterId || null,
      },
    });
    this.load();
  }

  load(): void {
    const request = ++this.request;
    this.loading = true;
    this.errorMessage = null;
    this.trackService.getInsights(this.from, this.to, this.posterId).subscribe({
      next: (d) => {
        if (request !== this.request) return;
        this.data = d;
        this.loading = false;
        this.buildChart(d);
      },
      error: (err) => {
        if (request !== this.request) return;
        this.loading = false;
        this.errorMessage = err?.message || 'Could not load the insights.';
      },
    });
  }

  /** Share of the biggest value, for the ranked bars (0–100). */
  pct(value: number, list: { count?: number; submissions?: number }[]): number {
    const max = Math.max(1, ...list.map((x) => x.count ?? x.submissions ?? 0));
    return value / max;
  }

  /** A ranked bar's width: its share of the row, leaving room for the number at its end. */
  barWidth(share: number): string {
    return `calc((100% - 3rem) * ${Math.max(0, Math.min(1, share)).toFixed(4)})`;
  }

  get statusMax(): number {
    return Math.max(1, ...(this.data?.statuses || []).map((s) => s.count));
  }

  get returningShare(): number {
    return this.data && this.data.people ? Math.round((this.data.returning_people / this.data.people) * 100) : 0;
  }

  /** Contacts filtered to this period (and poster). */
  contactsQuery(from = this.data?.from, to = this.data?.to): Record<string, string> {
    const q: Record<string, string> = {};
    if (from) q['from'] = from;
    if (to) q['to'] = to;
    if (this.posterId) q['poster'] = this.posterId;
    return q;
  }

  private buildChart(d: TrackInsights): void {
    // Over 92 days, one column per week keeps the columns readable.
    this.weekly = d.days.length > 92;
    // The server's days are India's; read as UTC so no time zone moves them.
    const shortDay = (day: string) => this.i18n.day(day, 'short', 'UTC');
    const raw: Omit<Column, 'x' | 'y' | 'w' | 'h' | 'path'>[] = [];
    if (this.weekly) {
      for (let i = 0; i < d.days.length; i += 7) {
        const chunk = d.days.slice(i, i + 7);
        raw.push({
          label: this.i18n.t('Week of {date}', { date: shortDay(chunk[0].day) }),
          from: chunk[0].day,
          to: chunk[chunk.length - 1].day,
          submissions: chunk.reduce((a, x) => a + x.submissions, 0),
          newPeople: chunk.reduce((a, x) => a + x.new_people, 0),
        });
      }
    } else {
      d.days.forEach((x) => raw.push({ label: shortDay(x.day), from: x.day, to: x.day, submissions: x.submissions, newPeople: x.new_people }));
    }

    const innerW = this.W - this.pad.left - this.pad.right;
    const innerH = this.H - this.pad.top - this.pad.bottom;
    const max = Math.max(...raw.map((c) => c.submissions), 0);
    const step = niceStep(max);
    const top = Math.max(step * Math.ceil(max / step), step);
    this.ticks = [];
    for (let v = 0; v <= top; v += step) this.ticks.push({ y: this.pad.top + innerH - (v / top) * innerH, label: String(v) });

    const band = innerW / Math.max(raw.length, 1);
    // Thin columns: at most 24 units wide, with air between them (2 units at least).
    const w = Math.max(1, Math.min(24, band * 0.7, band - 2));
    const base = this.pad.top + innerH;
    this.columns = raw.map((c, i) => {
      const h = (c.submissions / top) * innerH;
      const x = this.pad.left + i * band + (band - w) / 2;
      const y = base - h;
      return { ...c, x, y, w, h, path: columnPath(x, y, w, h) };
    });

    // About six date labels, evenly spaced, so they never collide.
    const every = Math.max(1, Math.ceil(raw.length / Math.max(2, Math.min(6, Math.floor(this.W / 110)))));
    this.xLabels = this.columns
      .map((c, i) => ({ c, i }))
      .filter(({ i }) => i % every === 0)
      .map(({ c }) => ({ x: c.x + c.w / 2, label: this.weekly ? shortDay(c.from) : c.label }));
  }

  /** Where the tooltip sits, as a share of the chart's width (so it scales with the SVG). */
  tipLeft(c: Column): number {
    return ((c.x + c.w / 2) / this.W) * 100;
  }

  tipTop(c: Column): number {
    return (c.y / this.H) * 100;
  }

  /** A tall column would push the tooltip over the heading: show it inside the plot instead. */
  tipBelow(c: Column): boolean {
    return c.y < this.H * 0.4;
  }

  bandX(i: number): number {
    const innerW = this.W - this.pad.left - this.pad.right;
    return this.pad.left + i * (innerW / Math.max(this.columns.length, 1));
  }

  get bandW(): number {
    return (this.W - this.pad.left - this.pad.right) / Math.max(this.columns.length, 1);
  }
}

/** 1, 2 or 5 times a power of ten, giving about four grid lines. */
function niceStep(max: number): number {
  if (max <= 4) return 1;
  const rough = max / 4;
  const p = Math.pow(10, Math.floor(Math.log10(rough)));
  const n = rough / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

/** A column with a 4-unit rounded top and a square base on the baseline. */
function columnPath(x: number, y: number, w: number, h: number): string {
  if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
