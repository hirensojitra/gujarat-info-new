import { I18n } from 'src/app/common/i18n/i18n.service';
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { CookieService } from 'ngx-cookie-service';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { PendingTwoStep, TwoStepService } from 'src/app/common/services/two-step.service';
import { ToastService } from 'src/app/common/services/toast.service';

/** Second step of signing in: a code from the authenticator app, or a recovery code. */
@Component({
  selector: 'app-two-step',
  templateUrl: './two-step.component.html',
})
export class TwoStepComponent implements OnInit {
  pending: PendingTwoStep | null = null;
  code = '';
  useRecovery = false;
  loading = false;
  errorMessage = '';

  constructor(
    private i18n: I18n,
    private twoStep: TwoStepService,
    private auth: AuthenticationService,
    private cookie: CookieService,
    private toast: ToastService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.pending = this.twoStep.pending();
    if (!this.pending) this.router.navigate(['/authentication/login']);
  }

  get ready(): boolean {
    const c = this.code.replace(/\s/g, '');
    return this.useRecovery ? /^[a-z0-9]{4}-?[a-z0-9]{4}$/i.test(c) : /^\d{6}$/.test(c);
  }

  toggleRecovery(): void {
    this.useRecovery = !this.useRecovery;
    this.code = '';
    this.errorMessage = '';
  }

  submit(): void {
    if (!this.pending || !this.ready || this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    this.twoStep.complete(this.pending.challenge, this.code.trim()).subscribe({
      next: ({ user, requiresPassword }) => {
        const p = this.pending!;
        this.twoStep.clearPending();
        this.auth.saveSession(null, user, p.rememberMe);
        this.toast.show(this.i18n.t('Signed in.'), { class: 'bg-success' });
        if (requiresPassword) {
          this.cookie.set('requires_password', 'true', { path: '/', secure: location.protocol === 'https:', sameSite: 'Lax' });
          this.cookie.set('google_user_id', user.id, { path: '/', secure: location.protocol === 'https:', sameSite: 'Lax' });
          this.router.navigate(['/authentication-action/set-password']);
        } else if (!user.email_verified) {
          this.router.navigate(['/authentication/verify-email'], { queryParams: { returnUrl: p.returnUrl } });
        } else {
          this.router.navigateByUrl(p.returnUrl);
        }
      },
      error: (err) => {
        this.loading = false;
        const msg = String(err?.message || '').replace(/^GraphQL error:\s*/, '');
        this.errorMessage = this.i18n.t(msg || 'That code didn\'t work.');
        if (/expired/i.test(msg)) {
          this.twoStep.clearPending();
          this.toast.show(this.i18n.t(msg), { class: 'bg-danger' });
          this.router.navigate(['/authentication/login']);
        }
      },
    });
  }

  cancel(): void {
    this.twoStep.clearPending();
    this.router.navigate(['/authentication/login']);
  }
}
