import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ForgotPasswordComponent } from './forgot-password.component';

const routes: Routes = [{
    path: '',
    component: ForgotPasswordComponent,
    data: {
      title: 'Reset password | PostNew',
      description: 'Sign in to PostNew or create an account.',
      keywords: 'Forgot password, reset password',
      robots: 'noindex, nofollow'
    }
  }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ForgotPasswordRoutingModule { }
