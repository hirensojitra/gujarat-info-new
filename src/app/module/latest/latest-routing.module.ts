import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LatestComponent } from './latest.component';
import { CandidateShowcaseComponent } from './candidate-showcase/candidate-showcase.component';
import { OrgShowcaseComponent } from './org-showcase/org-showcase.component';

const routes: Routes = [{
  path: '',
  component: LatestComponent,
  data: {
    title: 'તમારા નામ અને ફોટા સાથે પોસ્ટર બનાવો | PostNew',
    description: 'તહેવાર, અભિનંદન, જન્મદિવસ, શ્રદ્ધાંજલી અને કાર્યક્રમનાં ગુજરાતી પોસ્ટર. પોસ્ટર પસંદ કરો, તમારું નામ અને ફોટો ઉમેરો અને ડાઉનલોડ કરો.',
    robots: 'index, follow',
    image: 'https://www.postnew.in/assets/images/jpg/share-1.jpg',
    canonical: 'https://www.postnew.in/latest',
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
