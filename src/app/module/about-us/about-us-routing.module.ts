import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AboutUsComponent } from './about-us.component';

const routes: Routes = [
  {
    path: '',
    component: AboutUsComponent,
    data: {
      title: 'About PostNew: posters with your name and photo',
      description: 'Choose a poster on PostNew, add a photo and name and download it. Parties, organisations and businesses can also have a poster for their own event.',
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
