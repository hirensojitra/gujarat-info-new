import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AboutUsComponent } from './about-us.component';

const routes: Routes = [
  {
    path: '',
    component: AboutUsComponent,
    data: {
      title: 'PostNew વિશે: તમારા નામ અને ફોટા સાથે ગુજરાતી પોસ્ટર',
      description: 'PostNew પર પોસ્ટર પસંદ કરો, ફોટો અને નામ ઉમેરો અને ડાઉનલોડ કરો. પાર્ટી, સંસ્થા અને વ્યવસાય પોતાના કાર્યક્રમનું પોસ્ટર પણ મુકાવી શકે છે.',
      image: 'https://www.postnew.in/assets/images/jpg/share-about-1.jpg',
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
