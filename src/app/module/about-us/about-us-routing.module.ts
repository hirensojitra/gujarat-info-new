import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AboutUsComponent } from './about-us.component';

const routes: Routes = [
  {
    path: '',
    component: AboutUsComponent,
    data: {
      title: 'PostNew વિશે',
      description: 'તહેવાર, અભિનંદન, જન્મદિવસ, શ્રદ્ધાંજલી અને કાર્યક્રમનાં ગુજરાતી પોસ્ટર તમારા નામ અને ફોટા સાથે બનાવો.',
      robots: 'index, follow',
      canonical: 'https://www.postnew.in/about-us',
    }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AboutUsRoutingModule { }
