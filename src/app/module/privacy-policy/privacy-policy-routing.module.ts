import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PrivacyPolicyComponent } from './privacy-policy.component';

const routes: Routes = [{
  path: '',
  component: PrivacyPolicyComponent,
  data: {
    title: 'Privacy policy | PostNew',
    description: 'What PostNew collects, why, and how to have it deleted. The photo you put on a poster stays on your phone.',
    robots: 'index, follow',
    canonical: 'https://www.postnew.in/privacy-policy',
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PrivacyPolicyRoutingModule { }
