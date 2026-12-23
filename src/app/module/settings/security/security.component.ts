import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { Subject, Subscription, debounceTime, distinctUntilChanged, switchMap, of, catchError } from 'rxjs';

import { AccountInfo, AccountService, UsernameCheck, plainError } from 'src/app/common/services/account.service';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';

type Section = 'number' | 'username' | 'password' | null;

/** The sign-up password rules, shown as a live checklist. */
export const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: (p: string) => p.length >= 8 },
  { label: 'An upper case letter', test: (p: string) => /[A-Z]/.test(p) },
  { label: 'A lower case letter', test: (p: string) => /[a-z]/.test(p) },
  { label: 'A number', test: (p: string) => /[0-9]/.test(p) },
  { label: 'A symbol, like ! @ # or -', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

function strongPassword(c: AbstractControl): ValidationErrors | null {
  const p = c.value || '';
  return PASSWORD_RULES.every((r) => r.test(p)) ? null : { weak: true };
}

function sameAsNew(group: AbstractControl): ValidationErrors | null {
  const a = group.get('newPassword')?.value;
  const b = group.get('confirm')?.value;
  return a && b && a !== b ? { mismatch: true } : null;
}

export const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{2,29}$/;
export const MOBILE_PATTERN = /^[6-9]\d{9}$/;

@Component({
  selector: 'app-security',
  templateUrl: './security.component.html',
})
export class SecurityComponent implements OnInit, OnDestroy {
  account: AccountInfo | null = null;
  loading = true;
  loadError = '';

  open: Section = null;
  busy = false;
  showPasswords = false;
  confirmSignOutOthers = false;
  readonly passwordRules = PASSWORD_RULES;

  numberForm!: FormGroup;
  usernameForm!: FormGroup;
  passwordForm!: FormGroup;

  usernameCheck: UsernameCheck | null = null;
  checkingUsername = false;
  private usernameTyped = new Subject<string>();
  private subs = new Subscription();

  constructor(
    private accounts: AccountService,
    private auth: AuthenticationService,
    private toast: ToastService,
    private fb: FormBuilder
  ) {}

  ngOnInit(): void {
    this.load();
    this.subs.add(
      this.usernameTyped
        .pipe(
          debounceTime(400),
          distinctUntilChanged(),
          switchMap((name) => {
            if (!USERNAME_PATTERN.test(name) || name === this.user?.username) {
              return of(null);
            }
            this.checkingUsername = true;
            return this.accounts.usernameAvailable(name).pipe(catchError(() => of(null)));
          })
        )
        .subscribe((result) => {
          this.checkingUsername = false;
          this.usernameCheck = result;
        })
    );
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  load(): void {
    this.loading = true;
    this.loadError = '';
    this.accounts.load().subscribe({
      next: (a) => {
        this.account = a;
        this.loading = false;
        this.accounts.remember(a.user);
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

  toggle(section: Section): void {
    if (this.busy) return;
    this.open = this.open === section ? null : section;
    this.showPasswords = false;
    const u = this.user;
    if (this.open === 'number') {
      this.numberForm = this.fb.group({
        number: [u?.number ?? '', [Validators.required, Validators.pattern(MOBILE_PATTERN)]],
      });
    } else if (this.open === 'username') {
      this.usernameCheck = null;
      this.usernameForm = this.fb.group({
        username: [u?.username ?? '', [Validators.required, Validators.pattern(USERNAME_PATTERN)]],
      });
    } else if (this.open === 'password') {
      this.passwordForm = this.fb.group(
        {
          currentPassword: ['', this.account?.has_password ? Validators.required : []],
          newPassword: ['', [Validators.required, strongPassword]],
          confirm: ['', Validators.required],
        },
        { validators: sameAsNew }
      );
    }
  }

  invalid(form: FormGroup, name: string): boolean {
    const c = form?.get(name);
    return !!c && c.invalid && (c.touched || c.dirty);
  }

  // ── Mobile number ─────────────────────────────────────────

  saveNumber(): void {
    this.numberForm.markAllAsTouched();
    if (this.numberForm.invalid || this.busy) return;
    const number = String(this.numberForm.value.number).trim();
    if (number === this.user?.number) {
      this.open = null;
      return;
    }
    this.run(this.accounts.updateProfile({ number }), 'Your mobile number is saved.');
  }

  // ── Username ──────────────────────────────────────────────

  onUsernameInput(value: string): void {
    this.usernameCheck = null;
    this.usernameTyped.next(value.trim());
  }

  get usernameReady(): boolean {
    const name = String(this.usernameForm?.value.username || '').trim();
    if (!USERNAME_PATTERN.test(name)) return false;
    if (name === this.user?.username) return false;
    return !!this.usernameCheck?.available && !this.checkingUsername;
  }

  saveUsername(): void {
    if (!this.usernameReady || this.busy) return;
    const name = String(this.usernameForm.value.username).trim();
    this.run(this.accounts.setUsername(name), `Your username is now @${name}.`);
  }

  // ── Password ──────────────────────────────────────────────

  ruleMet(rule: (typeof PASSWORD_RULES)[number]): boolean {
    return rule.test(this.passwordForm?.value.newPassword || '');
  }

  savePassword(): void {
    this.passwordForm.markAllAsTouched();
    if (this.passwordForm.invalid || this.busy) return;
    const { currentPassword, newPassword } = this.passwordForm.value;
    const hadPassword = !!this.account?.has_password;
    this.run(
      this.accounts.changePassword(hadPassword ? currentPassword : null, newPassword),
      hadPassword
        ? 'Your password is changed. Other devices were signed out.'
        : 'Your password is set. You can now also sign in with email and password.',
      () => (this.account = { ...this.account!, has_password: true })
    );
  }

  // ── Devices ───────────────────────────────────────────────

  signOutOthers(): void {
    this.confirmSignOutOthers = false;
    this.run(this.accounts.signOutOtherDevices(), 'You are signed out on all other devices.');
  }

  signOut(): void {
    this.auth.logout();
  }

  private run(request: ReturnType<AccountService['setUsername']>, done: string, after?: () => void): void {
    this.busy = true;
    request.subscribe({
      next: (user) => {
        this.account = { ...this.account!, user };
        after?.();
        this.busy = false;
        this.open = null;
        this.toast.show(done, { class: 'bg-success' });
      },
      error: (err) => {
        this.busy = false;
        this.toast.show(plainError(err), { class: 'bg-danger' });
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.confirmSignOutOthers = false;
  }
}
