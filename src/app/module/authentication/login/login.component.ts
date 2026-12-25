import { I18n } from 'src/app/common/i18n/i18n.service';
import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { LoginService } from 'src/app/common/services/login.service';
import { ToastService } from 'src/app/common/services/toast.service';
import { TwoStepService } from 'src/app/common/services/two-step.service';
import { RememberMeService } from 'src/app/common/services/remember-me.service';
import { safeReturnUrl } from 'src/app/common/helpers/return-url.helper';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent implements OnInit {
  loginForm!: FormGroup;
  loading = false;
  errorMessage = '';
  private returnUrl = '/home';

  constructor(
    private i18n: I18n,
    private fb: FormBuilder,
    private loginService: LoginService,
    private authService: AuthenticationService,
    private router: Router,
    private route: ActivatedRoute,
    private toast: ToastService,
    private twoStep: TwoStepService,
    private rememberMe: RememberMeService
  ) {}

  ngOnInit(): void {
    // Read the returnUrl from query params, default to /home
    this.returnUrl = safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));

    this.loginForm = this.fb.group({
      login_id: ['', [Validators.required]],
      pass_key: ['', [Validators.required, Validators.minLength(6)]],
      rememberMe: [false] // Add this line
    });
    // Share the choice with the Google button, which sits outside this form.
    this.rememberMe.value = false;
    this.loginForm.get('rememberMe')!.valueChanges.subscribe((v) => (this.rememberMe.value = !!v));
  }

  login(): void {
    if (this.loginForm.invalid) return;
    this.loading = true;
    const input = this.loginForm.value;
    this.loginService.login(input).subscribe({
      next: (res) => {
        this.loading = false;
        // Two-step sign-in on: the code comes next, on its own page.
        if (this.twoStep.handOff(res, { rememberMe: input.rememberMe, returnUrl: this.returnUrl })) return;
        this.authService.saveSession(res.token, res.user, input.rememberMe);
        this.toast.show(this.i18n.t('Login successful!'), { class: 'bg-success' });
        if (res.user.email_verified) {
          this.router.navigateByUrl(this.returnUrl);
        } else {
          this.router.navigate(['/authentication/verify-email'], {
            queryParams: { returnUrl: this.returnUrl },
          });
        }
      },
      error: (err) => {
        this.loading = false;
        
        this.toast.show(this.i18n.t(err.message || 'Login failed.'), { class: 'bg-danger' });
      },
    });
  }
}
