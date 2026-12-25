import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthenticationComponent } from './authentication.component';
import { guestGuard } from 'src/app/common/guards/guest.guard';

const routes: Routes = [{
    path: '',
    component: AuthenticationComponent,
    data: {
      title: 'PostNew | Authentication',
      description: 'Login or register to PostNew portal for accessing services',
      keywords: 'PostNew, login, register, authentication, portal',
      robots: 'index, follow',
    },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'login' },
      { path: 'login', canActivate: [guestGuard], loadChildren: () => import('./login/login.module').then(m => m.LoginModule) },
      { path: 'register', canActivate: [guestGuard], loadChildren: () => import('./register/register.module').then(m => m.RegisterModule) },
      { path: 'forgot-password', canActivate: [guestGuard], loadChildren: () => import('./forgot-password/forgot-password.module').then(m => m.ForgotPasswordModule) },
      { path: 'reset-password', loadChildren: () => import('./reset-password/reset-password.module').then(m => m.ResetPasswordModule) },
      { path: 'verify-email', loadChildren: () => import('./verify-email/verify-email.module').then(m => m.VerifyEmailModule) },
      { path: 'two-step', loadChildren: () => import('./two-step/two-step.module').then(m => m.TwoStepModule) },
    ]
  }];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AuthenticationRoutingModule { }
