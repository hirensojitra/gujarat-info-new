import { Component, OnInit } from '@angular/core';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { DataDeletionRequest, TrackAuditEntry, TrackCleanupCount, TrackPrivacy, TrackService } from 'src/app/common/services/track.service';

export const RETENTION_CHOICES = [3, 6, 12, 24, 36, 60];

const ACTIONS: { code: string; label: string }[] = [
  { code: '', label: 'Everything' },
  { code: 'export', label: 'Exports and printouts' },
  { code: 'delete', label: 'Deletions' },
  { code: 'bulk', label: 'Bulk changes' },
  { code: 'opt_out', label: 'Opt-outs' },
  { code: 'opt_in', label: 'Opt-outs undone' },
  { code: 'retention', label: 'Retention clean-ups' },
  { code: 'cleanup', label: 'Leftover clean-ups' },
  { code: 'settings', label: 'Settings' },
];

/** One entry's name in the log. */
const ACTION_NAMES: Record<string, string> = {
  export: 'Export',
  delete: 'Deletion',
  bulk: 'Bulk change',
  opt_out: 'Opt-out',
  opt_in: 'Opt-out undone',
  retention: 'Retention clean-up',
  cleanup: 'Leftover clean-up',
  settings: 'Setting',
};

@Component({
  selector: 'app-track-privacy',
  templateUrl: './privacy.component.html',
  styleUrls: ['./privacy.component.scss'],
})
export class PrivacyComponent implements OnInit {
  readonly choices = RETENTION_CHOICES;
  readonly actions = ACTIONS;

  info: TrackPrivacy | null = null;
  loading = true;
  errorMessage: string | null = null;

  /** '' keeps forms until deleted by hand. */
  months: number | '' = '';
  preview: TrackCleanupCount | null = null;
  previewing = false;
  busy = false;

  log: TrackAuditEntry[] = [];
  logTotal = 0;
  logPage = 1;
  readonly logSize = 25;
  logAction = '';
  logLoading = false;

  /** null until loaded. */
  requests: DataDeletionRequest[] | null = null;
  requestsError: string | null = null;

  constructor(
    private trackService: TrackService,
    private confirmDialog: ConfirmDialogService,
    private toast: ToastService,
    private i18n: I18n
  ) {}

  ngOnInit(): void {
    this.load();
    this.loadRequests();
    this.loadLog();
  }

  loadRequests(): void {
    this.requestsError = null;
    this.trackService.getDeletionRequests().subscribe({
      next: (r) => (this.requests = r),
      error: (err) => (this.requestsError = err?.message || 'Could not load the deletion requests.'),
    });
  }

  daysLabel(r: DataDeletionRequest): string {
    const n = Math.abs(r.days_left);
    if (!n) return this.i18n.t('Due today');
    return this.i18n.t(r.days_left < 0 ? '{n} day late|{n} days late' : '{n} day left|{n} days left', { n });
  }

  /** Why Delete is off for this request, or null. */
  requestBlocked(r: DataDeletionRequest): string | null {
    if (!r.account) return null;
    return r.account.blocked || (this.info && !this.info.can_manage ? 'Only the Owner can delete an account.' : null);
  }

  async approve(r: DataDeletionRequest): Promise<void> {
    if (this.busy) return;
    const found = !!(r.contact || r.account);
    const forms = this.i18n.t('{n} form|{n} forms', { n: r.contact?.forms ?? 0 });
    const pictures = this.i18n.t('{n} picture|{n} pictures', { n: r.account?.pictures ?? 0 });
    const goes = [
      r.contact && this.i18n.t('the contact, their notes and {forms}', { forms }),
      r.account && this.i18n.t('the account and {pictures}', { pictures }),
    ].filter(Boolean).join('; ');
    const ok = await this.confirmDialog.ask({
      title: found ? 'Delete this person\'s data?' : 'Close this request?',
      message: found
        ? this.i18n.t('This removes: {goes}. It cannot be undone. Continue only if you have checked with the person that the number or email is theirs.', { goes })
        : 'Nothing was found for this number or email. The request is closed, and the number and email in it are removed.',
      confirmText: found ? 'Delete for good' : 'Close request',
      danger: found,
    });
    if (!ok) return;
    this.busy = true;
    this.trackService.approveDeletion(r.id).subscribe({
      next: () => this.requestDone(found ? 'The data was deleted' : 'Request closed'),
      error: (err) => this.requestFailed(err),
    });
  }

  async reject(r: DataDeletionRequest): Promise<void> {
    if (this.busy) return;
    const ok = await this.confirmDialog.ask({
      title: 'Reject this request?',
      message: 'Nothing about the person is deleted. The request is closed, and the number and email in it are removed.',
      confirmText: 'Reject request',
      danger: true,
    });
    if (!ok) return;
    this.busy = true;
    this.trackService.rejectDeletion(r.id).subscribe({
      next: () => this.requestDone('Request rejected'),
      error: (err) => this.requestFailed(err),
    });
  }

  private requestDone(message: string): void {
    this.busy = false;
    this.toast.show(message, { class: 'bg-success text-light', delay: 4000 });
    this.load();
    this.loadRequests();
    this.loadLog();
  }

  private requestFailed(err: any): void {
    this.failed(err);
    this.loadRequests();
  }

  load(): void {
    this.loading = true;
    this.errorMessage = null;
    this.trackService.getPrivacy().subscribe({
      next: (p) => {
        this.info = p;
        this.months = p.retention_months ?? '';
        this.preview = p.retention;
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = err?.message || 'Could not load the privacy settings.';
      },
    });
  }

  get changed(): boolean {
    return !!this.info && (this.months || null) !== this.info.retention_months;
  }

  monthsLabel(m: number): string {
    return m % 12 ? this.i18n.t('{n} month|{n} months', { n: m }) : this.i18n.t('{n} year|{n} years', { n: m / 12 });
  }

  /** Shows what the chosen period would remove, before it is saved. */
  choose(): void {
    this.preview = null;
    if (!this.months) return;
    this.previewing = true;
    this.trackService.previewRetention(+this.months).subscribe({
      next: (p) => {
        this.previewing = false;
        this.preview = p;
      },
      error: () => (this.previewing = false),
    });
  }

  async saveRetention(): Promise<void> {
    if (!this.info?.can_manage || this.busy) return;
    const months = this.months ? +this.months : null;
    if (months && this.preview && (this.preview.forms || this.preview.people)) {
      const ok = await this.confirmDialog.ask({
        title: this.i18n.t('Keep forms for {time}?', { time: this.monthsLabel(months) }),
        message: this.i18n.t(
          'From now on, forms older than that are deleted every day, and people with nothing newer go with them. The first clean-up runs within a day and removes {count}. This cannot be undone.',
          { count: this.count(this.preview) }
        ),
        confirmText: 'Save',
        danger: true,
      });
      if (!ok) return;
    }
    this.busy = true;
    this.trackService.setRetention(months).subscribe({
      next: () => {
        this.busy = false;
        this.toast.show(months ? this.i18n.t('Forms are kept for {time}', { time: this.monthsLabel(months) }) : 'Forms are kept until deleted by hand', {
          class: 'bg-success text-light',
          delay: 3000,
        });
        this.load();
        this.loadLog();
      },
      error: (err) => this.failed(err),
    });
  }

  async runNow(): Promise<void> {
    if (!this.info?.can_manage || !this.info.retention_months || this.busy) return;
    const p = this.info.retention;
    const ok = await this.confirmDialog.ask({
      title: 'Clean up old forms now?',
      message: this.i18n.t('Removes forms older than {time} and people with nothing newer: {count}. This cannot be undone.', {
        time: this.monthsLabel(this.info.retention_months),
        count: this.count(p),
      }),
      confirmText: 'Clean up now',
      danger: true,
    });
    if (!ok) return;
    this.busy = true;
    this.trackService.runRetention().subscribe({
      next: (r) => this.cleaned(r),
      error: (err) => this.failed(err),
    });
  }

  async purge(includeDeleted: boolean): Promise<void> {
    if (!this.info?.can_manage || this.busy) return;
    const l = this.info.leftovers;
    const count = this.i18n.t('{n} form|{n} forms', { n: l.tracking_off + (includeDeleted ? l.poster_gone : 0) });
    const ok = await this.confirmDialog.ask({
      title: includeDeleted ? 'Remove forms of deleted posters too?' : 'Remove forms of posters with tracking off?',
      message: this.i18n.t(
        '{count} will be removed for good, and people who filled in nothing else go with them. People you have worked on (a status, tags, notes or an assignee) are kept.',
        { count }
      ),
      confirmText: this.i18n.t('Remove {count}', { count }),
      danger: true,
    });
    if (!ok) return;
    this.busy = true;
    this.trackService.purgeLeftovers(includeDeleted).subscribe({
      next: (r) => this.cleaned(r),
      error: (err) => this.failed(err),
    });
  }

  /** "3 forms, 1 person" */
  private count(c: { forms: number; people: number } | null | undefined): string {
    return `${this.i18n.t('{n} form|{n} forms', { n: c?.forms ?? 0 })}, ${this.i18n.t('{n} person|{n} people', { n: c?.people ?? 0 })}`;
  }

  private cleaned(r: TrackCleanupCount): void {
    this.busy = false;
    this.toast.show(this.i18n.t('Removed: {count}', { count: this.count(r) }), { class: 'bg-success text-light', delay: 4000 });
    this.load();
    this.loadLog();
  }

  private failed(err: any): void {
    this.busy = false;
    this.toast.show(err?.message || 'That did not work.', { class: 'bg-danger text-light', delay: 5000 });
  }

  loadLog(page = 1): void {
    this.logPage = page;
    this.logLoading = true;
    this.trackService.getAuditLog(page, this.logSize, this.logAction).subscribe({
      next: (r) => {
        this.log = r.items;
        this.logTotal = r.total;
        this.logLoading = false;
      },
      error: () => (this.logLoading = false),
    });
  }

  get logPages(): number {
    return Math.max(1, Math.ceil(this.logTotal / this.logSize));
  }

  actionLabel(code: string): string {
    return ACTION_NAMES[code] || code;
  }
}
