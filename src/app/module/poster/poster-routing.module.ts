import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PosterComponent } from './poster.component';

const routes: Routes = [{
  path: '',
  component: PosterComponent,
  data: {
    title: 'પોસ્ટર બનાવો | PostNew',
    description: 'તહેવાર, અભિનંદન, જન્મદિવસ, શ્રદ્ધાંજલી અને કાર્યક્રમનાં ગુજરાતી પોસ્ટર તમારા નામ અને ફોટા સાથે બનાવો.',
    robots: 'index, follow',
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PosterRoutingModule { }
