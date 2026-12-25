import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import {
  TRACK_CONTACT_STATUSES,
  TrackAssignee,
  TrackContact,
  TrackContactNote,
  TrackContactStatus,
  TrackContactUpdate,
  TrackService,
  TrackSubmission,
} from 'src/app/common/services/track.service';
import { I18n } from 'src/app/common/i18n/i18n.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { ConfirmDialogService } from 'src/app/common/services/confirm-dialog.service';
import {
  DEFAULT_WHATSAPP_TEMPLATE,
  dateInputValue,
  daysFromToday,
  fillTemplate,
  followUpFromDateInput,
  formatMobile,
  isDue,
  saveWhatsappTemplate,
  statusClass,
  statusLabel,
  telLink,
  whatsappLink,
  whatsappTemplate,
} from '../contact-utils';

/** What the edit form holds; compared with the saved contact to spot changes. */
interface EditState {
  name: string;
  village: string;
  status: TrackContactStatus;
  tags: string[];
  assigned_to: string;
  follow_up: string; // yyyy-mm-dd or ''
}

@Component({
  selector: 'app-contact-detail',
  templateUrl: './contact-detail.component.html',
  styleUrls: ['./contact-detail.component.scss'],
})
export class ContactDetailComponent implements OnInit, OnDestroy {
  readonly statuses = TRACK_CONTACT_STATUSES;
  readonly formatMobile = formatMobile;
  readonly statusLabel = statusLabel;
  readonly statusClass = statusClass;
  readonly isDue = isDue;
  readonly MAX_TAGS = 20;

  id = '';
  contact: TrackContact | null = null;
  submissions: TrackSubmission[] = [];
  notes: TrackContactNote[] = [];
  assignees: TrackAssignee[] = [];
  loading = true;
  errorMessage: string | null = null;

  edit: EditState | null = null;
  private saved: EditState | null = null;
  newTag = '';
  saving = false;

  noteText = '';
  addingNote = false;
  busyNote: string | null = null;
  busySubmission: string | null = null;
  deleting = false;

  template = whatsappTemplate();
  editingTemplate = false;

  private subs = new Subscription();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private trackService: TrackService,
    private toast: ToastService,
    private confirmDialog: ConfirmDialogService,
    private i18n: I18n
  ) {}

  ngOnInit(): void {
    this.subs.add(
      this.route.paramMap.subscribe((p) => {
        this.id = p.get('id') || '';
        this.load();
      })
    );
    this.trackService.getAssignees().subscribe({ next: (a) => (this.assignees = a), error: () => {} });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  get dirty(): boolean {
    return !!this.edit && !!this.saved && JSON.stringify(this.edit) !== JSON.stringify(this.saved);
  }

  /** The newest poster this person made, for the WhatsApp message. */
  get latestPoster(): string | null {
    return this.submissions[0]?.title || null;
  }

  get whatsappMessage(): string {
    return this.contact ? fillTemplate(this.template, this.contact, this.latestPoster) : '';
  }

  get whatsappHref(): string {
    return this.contact ? whatsappLink(this.contact.mobile, this.whatsappMessage) : '';
  }

  get telHref(): string {
    return this.contact ? telLink(this.contact.mobile) : '';
  }

  load(): void {
    if (!/^\d+$/.test(this.id)) {
      this.loading = false;
      this.errorMessage = 'This contact does not exist.';
      return;
    }
    this.loading = true;
    this.errorMessage = null;
    this.trackService.getContact(this.id).subscribe({
      next: (d) => {
        this.submissions = d.submissions;
        this.notes = d.notes;
        this.setContact(d.contact);
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.errorMessage = /not found/i.test(err?.message || '')
          ? 'This contact does not exist. It may have been deleted.'
          : err?.message || 'Could not load this contact.';
      },
    });
  }

  private setContact(c: TrackContact): void {
    this.contact = c;
    this.saved = {
      name: c.name || '',
      village: c.village || '',
      status: c.status,
      tags: [...c.tags],
      assigned_to: c.assigned_to || '',
      follow_up: dateInputValue(c.follow_up_at),
    };
    this.edit = JSON.parse(JSON.stringify(this.saved));
  }

  addTag(): void {
    if (!this.edit) return;
    const tag = this.newTag.trim().replace(/\s+/g, ' ');
    if (!tag) return;
    if (tag.length > 40) {
      this.toast.show('A tag can be at most 40 characters.', { class: 'bg-warning text-dark', delay: 3000 });
      return;
    }
    if (!this.edit.tags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
      if (this.edit.tags.length >= this.MAX_TAGS) {
        this.toast.show(this.i18n.t('A contact can have at most {n} tags.', { n: this.MAX_TAGS }), { class: 'bg-warning text-dark', delay: 3000 });
        return;
      }
      this.edit.tags.push(tag);
    }
    this.newTag = '';
  }

  removeTag(tag: string): void {
    if (this.edit) this.edit.tags = this.edit.tags.filter((t) => t !== tag);
  }

  setFollowUp(days: number | null): void {
    if (this.edit) this.edit.follow_up = days === null ? '' : daysFromToday(days);
  }

  save(): void {
    if (!this.edit || !this.saved || !this.dirty || this.saving) return;
    if (this.newTag.trim()) this.addTag();
    const e = this.edit;
    const s = this.saved;
    const input: TrackContactUpdate = {};
    if (e.name.trim() !== s.name) input.name = e.name.trim();
    if (e.village.trim() !== s.village) input.village = e.village.trim();
    if (e.status !== s.status) input.status = e.status;
    if (JSON.stringify(e.tags) !== JSON.stringify(s.tags)) input.tags = e.tags;
    if (e.assigned_to !== s.assigned_to) input.assigned_to = e.assigned_to;
    if (e.follow_up !== s.follow_up) input.follow_up_at = followUpFromDateInput(e.follow_up);
    if (!Object.keys(input).length) {
      this.setContact(this.contact!);
      return;
    }
    this.saving = true;
    this.trackService.updateContact(this.id, input).subscribe({
      next: (c) => {
        this.saving = false;
        this.setContact(c);
        this.toast.show('Contact saved', { class: 'bg-success text-light', delay: 2500 });
      },
      error: (err) => {
        this.saving = false;
        this.toast.show(err?.message || 'The contact could not be saved.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  /** One click: change the status and save straight away (e.g. after a call). */
  quickStatus(status: TrackContactStatus): void {
    if (!this.edit || this.saving) return;
    this.edit.status = status;
    this.save();
  }

  addNote(): void {
    const body = this.noteText.trim();
    if (!body || this.addingNote) return;
    this.addingNote = true;
    this.trackService.addNote(this.id, body).subscribe({
      next: (n) => {
        this.addingNote = false;
        this.notes = [n, ...this.notes];
        this.noteText = '';
      },
      error: (err) => {
        this.addingNote = false;
        this.toast.show(err?.message || 'The note could not be saved.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  async deleteNote(note: TrackContactNote): Promise<void> {
    const ok = await this.confirmDialog.ask({ title: 'Delete this note?', message: note.body.slice(0, 200), confirmText: 'Delete', danger: true });
    if (!ok) return;
    this.busyNote = note.id;
    this.trackService.deleteNote(note.id).subscribe({
      next: () => {
        this.busyNote = null;
        this.notes = this.notes.filter((n) => n.id !== note.id);
      },
      error: (err) => {
        this.busyNote = null;
        this.toast.show(err?.message || 'The note could not be deleted.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  async deleteSubmission(sub: TrackSubmission): Promise<void> {
    const last = this.submissions.length === 1;
    const ok = await this.confirmDialog.ask({
      title: 'Delete this form?',
      message: last
        ? 'This is the only form this person filled in. If they have no notes, tags or status, the contact goes too.'
        : 'The form is removed for good. The contact and their other forms stay.',
      subject: sub.title || sub.img_id,
      confirmText: 'Delete',
      danger: true,
    });
    if (!ok) return;
    this.busySubmission = sub.id;
    this.trackService.deleteSubmission(sub.id).subscribe({
      next: () => {
        this.busySubmission = null;
        this.toast.show('Form deleted', { class: 'bg-success text-light', delay: 2500 });
        this.load();
      },
      error: (err) => {
        this.busySubmission = null;
        this.toast.show(err?.message || 'The form could not be deleted.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  optingOut = false;

  async setOptOut(optedOut: boolean): Promise<void> {
    if (!this.contact || this.optingOut) return;
    if (!optedOut) {
      const ok = await this.confirmDialog.ask({
        title: 'Contact this person again?',
        message: 'Do this only if they asked to be contacted again. It is recorded in the activity log.',
        subject: `${this.contact.name || this.i18n.t('No name')} · ${formatMobile(this.contact.mobile)}`,
        confirmText: 'Allow contact',
        danger: false,
      });
      if (!ok) return;
    }
    this.optingOut = true;
    this.trackService.setOptOut(this.id, optedOut).subscribe({
      next: (c) => {
        this.optingOut = false;
        this.contact = { ...this.contact!, opted_out: c.opted_out, opted_out_at: c.opted_out_at, opt_out_source: c.opt_out_source };
        this.toast.show(optedOut ? 'Marked: do not contact' : 'They can be contacted again', { class: 'bg-success text-light', delay: 3000 });
      },
      error: (err) => {
        this.optingOut = false;
        this.toast.show(err?.message || 'Could not change it.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  async deleteContact(): Promise<void> {
    if (!this.contact || this.deleting) return;
    const n = this.submissions.length;
    const ok = await this.confirmDialog.ask({
      title: 'Delete this person everywhere?',
      message: this.i18n.t('Their contact, their notes and the {n} form they filled in are removed for good. Use this when someone asks to be deleted.|Their contact, their notes and all {n} forms they filled in are removed for good. Use this when someone asks to be deleted.', { n }),
      subject: `${this.contact.name || this.i18n.t('No name')} · ${formatMobile(this.contact.mobile)}`,
      confirmText: 'Delete everywhere',
      danger: true,
    });
    if (!ok) return;
    this.deleting = true;
    this.trackService.deleteContact(this.id).subscribe({
      next: () => {
        this.toast.show('Contact and their forms deleted', { class: 'bg-success text-light', delay: 3000 });
        this.router.navigate(['/track/contacts']);
      },
      error: (err) => {
        this.deleting = false;
        this.toast.show(err?.message || 'The contact could not be deleted.', { class: 'bg-danger text-light', delay: 5000 });
      },
    });
  }

  saveTemplate(): void {
    saveWhatsappTemplate(this.template);
    this.template = whatsappTemplate();
    this.editingTemplate = false;
  }

  resetTemplate(): void {
    this.template = DEFAULT_WHATSAPP_TEMPLATE;
  }

  /** Form values without the mobile number, which is shown at the top already. */
  fields(sub: TrackSubmission): { key: string; value: string }[] {
    return Object.entries(sub.values || {})
      .filter(([k]) => k !== 'mobile')
      .map(([key, value]) => ({ key, value: String(value ?? '') }));
  }

  copyNumber(): void {
    if (!this.contact) return;
    navigator.clipboard?.writeText(this.contact.mobile).then(
      () => this.toast.show('Number copied', { class: 'bg-success text-light', delay: 2000 }),
      () => {}
    );
  }

  /** Used by the route: ask before leaving with unsaved changes. */
  canLeave(): boolean {
    return !this.dirty || confirm(this.i18n.t('You have unsaved changes to this contact. Leave without saving?'));
  }

  @HostListener('window:beforeunload', ['$event'])
  onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  trackById(_: number, item: { id: string }): string {
    return item.id;
  }
}
