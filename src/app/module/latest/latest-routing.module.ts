import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LatestComponent } from './latest.component';
import { CandidateShowcaseComponent } from './candidate-showcase/candidate-showcase.component';
import { OrgShowcaseComponent } from './org-showcase/org-showcase.component';

const routes: Routes = [{
  path: '',
  component: LatestComponent,
  data: {
    title: 'Make a poster with your name and photo | PostNew',
    description: 'Posters for festivals, congratulations, birthdays, tributes and events. Choose a poster, add your name and photo and download it.',
    robots: 'index, follow',
    image: 'https://www.postnew.in/assets/images/jpg/share-1.jpg',
    canonical: 'https://www.postnew.in/latest',
    paged: true,
  }
}, {
  path: 'candidate-showcase/:id',
  component: CandidateShowcaseComponent
}, {
  path: 'org-showcase/:id',
  component: OrgShowcaseComponent
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class LatestRoutingModule { }
