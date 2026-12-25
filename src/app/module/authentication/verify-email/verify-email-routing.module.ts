import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { VerifyEmailComponent } from './verify-email.component';

const routes: Routes = [{
  path: '',
  component: VerifyEmailComponent,
  data: {
    title: 'Sign in | PostNew',
    description: 'Sign in to PostNew or create an account.',
    keywords: 'PostNew, login, register, portal',
    robots: 'index, follow',
    image: 'https://www.postnew.in/assets/images/jpg/share-1.jpg'
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class VerifyEmailRoutingModule { }
