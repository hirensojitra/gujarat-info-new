import { Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import Cropper from 'cropperjs';

import { AccountInfo, AccountService, ProfileChanges, plainError } from 'src/app/common/services/account.service';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { UpdateUserService } from 'src/app/common/services/update-user.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { Language, UserPublicInfo } from 'src/app/graphql/types/login.types';
import { environment } from 'src/environments/environment';

export const GENDERS = [
  { value: 'MALE', label: 'Male' },
  { value: 'FEMALE', label: 'Female' },
  { value: 'NONBINARY', label: 'Non-binary' },
  { value: 'OTHER', label: 'Other' },
];
export const MARITAL_STATUSES = [
  { value: 'SINGLE', label: 'Single' },
  { value: 'MARRIED', label: 'Married' },
  { value: 'DIVORCED', label: 'Divorced' },
  { value: 'WIDOWED', label: 'Widowed' },
];

/** One thing still missing from the profile, and where to fix it. */
export interface MissingItem {
  label: string;
  fix: 'photo' | 'about' | 'security';
}

/** What a complete profile has; drives the completion bar and the "still missing" list. */
export function missingItems(user: UserPublicInfo, hasPhoto: boolean): MissingItem[] {
  const checks: [boolean, MissingItem][] = [
    [hasPhoto, { label: 'Profile photo', fix: 'photo' }],
    [!!(user.firstname && user.lastname), { label: 'Full name', fix: 'about' }],
    [!!user.birthday, { label: 'Birthday', fix: 'about' }],
    [!!user.gender, { label: 'Gender', fix: 'about' }],
    [!!user.marital_status, { label: 'Marital status', fix: 'about' }],
    [!!user.language?.id, { label: 'Language', fix: 'about' }],
    [!!user.number, { label: 'Mobile number', fix: 'security' }],
    [!!user.username, { label: 'Username', fix: 'security' }],
  ];
  return checks.filter(([done]) => !done).map(([, item]) => item);
}
export const PROFILE_CHECK_COUNT = 8;

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const PHOTO_SIZE = 400;

@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
})
export class ProfileComponent implements OnInit, OnDestroy {
  account: AccountInfo | null = null;
  loading = true;
  loadError = '';

  editing = false;
  saving = false;
  form!: FormGroup;
  languages: Language[] = [];
  readonly genders = GENDERS;
  readonly maritalStatuses = MARITAL_STATUSES;
  readonly today = new Date().toISOString().slice(0, 10);

  photoUrl = '';
  photoBroken = false;
  photoBusy = false;
  cropSource = '';
  confirmRemovePhoto = false;
  private cropper?: Cropper;
  @ViewChild('photoInput') photoInput!: ElementRef<HTMLInputElement>;

  @ViewChild('cropImage') set cropImage(el: ElementRef<HTMLImageElement> | undefined) {
    this.cropper?.destroy();
    this.cropper = undefined;
    if (el) {
      this.cropper = new Cropper(el.nativeElement, {
        aspectRatio: 1,
        viewMode: 1,
        dragMode: 'move',
        autoCropArea: 1,
        background: false,
      });
    }
  }

  constructor(
    private accounts: AccountService,
    private auth: AuthenticationService,
    private users: UpdateUserService,
    private toast: ToastService,
    private fb: FormBuilder,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.load();
    this.users.getLanguages().subscribe((list) => (this.languages = list || []));
  }

  ngOnDestroy(): void {
    this.cropper?.destroy();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.accounts.load().subscribe({
      next: (a) => {
        this.account = a;
        this.loading = false;
        this.accounts.remember(a.user);
        this.refreshPhoto();
      },
      error: (err) => {
        this.loading = false;
        this.loadError = plainError(err);
      },
    });
  }

  get user(): UserPublicInfo | null {
    return this.account?.user ?? null;
  }

  get fullName(): string {
    const u = this.user;
    return u ? [u.firstname, u.middlename, u.lastname].filter(Boolean).join(' ') : '';
  }

  get initials(): string {
    const u = this.user;
    const text = `${u?.firstname?.[0] ?? ''}${u?.lastname?.[0] ?? ''}`;
    return (text || u?.email?.[0] || '?').toUpperCase();
  }

  get missing(): MissingItem[] {
    return this.account ? missingItems(this.account.user, this.account.has_photo) : [];
  }

  get completion(): number {
    return Math.round(((PROFILE_CHECK_COUNT - this.missing.length) / PROFILE_CHECK_COUNT) * 100);
  }

  labelOf(list: { value: string; label: string }[], value: string | null | undefined): string {
    return list.find((x) => x.value === value)?.label ?? '';
  }

  fixMissing(item: MissingItem): void {
    if (item.fix === 'photo') this.choosePhoto();
    else if (item.fix === 'about') this.startEdit();
    else this.router.navigate(['/settings/security']);
  }

  // ── About you ─────────────────────────────────────────────

  startEdit(): void {
    const u = this.user;
    if (!u) return;
    this.form = this.fb.group({
      firstname: [u.firstname ?? '', [Validators.required, Validators.maxLength(50)]],
      middlename: [u.middlename ?? '', Validators.maxLength(50)],
      lastname: [u.lastname ?? '', [Validators.required, Validators.maxLength(50)]],
      birthday: [u.birthday ?? ''],
      gender: [u.gender ?? ''],
      marital_status: [u.marital_status ?? ''],
      language_id: [u.language?.id ? String(u.language.id) : ''],
    });
    this.editing = true;
  }

  cancelEdit(): void {
    this.editing = false;
  }

  invalid(name: string): boolean {
    const c = this.form?.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  get birthdayProblem(): string {
    const value: string = this.form?.get('birthday')?.value || '';
    if (!value) return '';
    if (value > this.today) return 'Birthday cannot be in the future.';
    if (value < '1900-01-01') return 'Please check the year.';
    return '';
  }

  save(): void {
    if (!this.user || this.saving) return;
    this.form.markAllAsTouched();
    if (this.form.invalid || this.birthdayProblem) return;

    const u = this.user;
    const v = this.form.value;
    const trim = (s: string) => (s || '').trim();
    const current: Record<string, string> = {
      firstname: u.firstname ?? '',
      middlename: u.middlename ?? '',
      lastname: u.lastname ?? '',
      birthday: u.birthday ?? '',
      gender: u.gender ?? '',
      marital_status: u.marital_status ?? '',
      language_id: u.language?.id ? String(u.language.id) : '',
    };
    const changes: ProfileChanges = {};
    for (const key of Object.keys(current)) {
      const next = trim(v[key]);
      if (next !== current[key]) (changes as any)[key] = next === '' ? null : next;
    }
    if (!Object.keys(changes).length) {
      this.editing = false;
      return;
    }

    this.saving = true;
    this.accounts.updateProfile(changes).subscribe({
      next: (user) => {
        this.account = { ...this.account!, user };
        this.saving = false;
        this.editing = false;
        this.toast.show('Your profile is saved.', { class: 'bg-success' });
      },
      error: (err) => {
        this.saving = false;
        this.toast.show(plainError(err), { class: 'bg-danger' });
      },
    });
  }

  // ── Photo ─────────────────────────────────────────────────

  private refreshPhoto(): void {
    const a = this.account;
    this.photoBroken = false;
    if (!a?.has_photo) {
      this.photoUrl = '';
      this.auth.setImageUrl(null);
      return;
    }
    const base = `${environment.MasterApi}/auth/avatar/${a.user.id}`;
    this.photoUrl = `${base}?v=${Date.now()}`;
    this.auth.setImageUrl(base);
  }

  choosePhoto(): void {
    const input = this.photoInput?.nativeElement;
    if (!input) return;
    input.value = '';
    input.click();
  }

  onPhotoChosen(input: HTMLInputElement): void {
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.toast.show('Please choose a photo (JPG, PNG or WebP).', { class: 'bg-danger' });
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      this.toast.show('That photo is larger than 10 MB. Please choose a smaller one.', { class: 'bg-danger' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => (this.cropSource = String(reader.result));
    reader.readAsDataURL(file);
  }

  rotate(degrees: number): void {
    this.cropper?.rotate(degrees);
  }

  closeCrop(): void {
    this.cropSource = '';
  }

  saveCrop(): void {
    if (!this.cropper || this.photoBusy) return;
    const canvas = this.cropper.getCroppedCanvas({
      width: PHOTO_SIZE,
      height: PHOTO_SIZE,
      imageSmoothingQuality: 'high',
    });
    canvas.toBlob((blob) => {
      if (!blob) {
        this.toast.show('Could not read that photo. Please try another.', { class: 'bg-danger' });
        return;
      }
      this.uploadPhoto(new File([blob], `profile-${Date.now()}.png`, { type: 'image/png' }), true);
    }, 'image/png');
  }

  removePhoto(): void {
    this.confirmRemovePhoto = false;
    // The server treats a file named delete.txt as "remove my photo".
    this.uploadPhoto(new File(['delete'], 'delete.txt', { type: 'text/plain' }), false);
  }

  private uploadPhoto(file: File, hasPhoto: boolean): void {
    this.photoBusy = true;
    this.accounts.updateProfile({}, file).subscribe({
      next: (user) => {
        this.account = { ...this.account!, user, has_photo: hasPhoto };
        this.photoBusy = false;
        this.cropSource = '';
        this.refreshPhoto();
        this.toast.show(hasPhoto ? 'Your photo is updated.' : 'Your photo is removed.', { class: 'bg-success' });
      },
      error: (err) => {
        this.photoBusy = false;
        this.toast.show(plainError(err), { class: 'bg-danger' });
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.photoBusy) return;
    this.cropSource = '';
    this.confirmRemovePhoto = false;
  }
}
