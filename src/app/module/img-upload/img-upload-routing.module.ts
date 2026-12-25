import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { ImgUploadComponent } from './img-upload.component';

const routes: Routes = [
  {
    path: '',
    component: ImgUploadComponent,
    data: {
      title: 'Mobile back cover | PostNew',
      description: 'Put your photo on a mobile back cover and download the design.',
      robots: 'index, follow',
      'og:image': 'https://api.postnew.in/api/v1/img/uploads/wLmyK?quality=10',
      'og:image:alt': 'PostNew Logo',
      'og:image:type': 'image/svg+xml',
      'og:image:width': '1200',
      'og:image:height': '630',
      'og:title': 'Mobile back cover | PostNew',
      'og:description': 'Put your photo on a mobile back cover and download the design.',
    }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class ImgUploadRoutingModule { }
