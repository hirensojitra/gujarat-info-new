import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ResetPasswordComponent } from './reset-password.component';

const routes: Routes = [{
    path: '',
    component: ResetPasswordComponent,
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
export class ResetPasswordRoutingModule { }
