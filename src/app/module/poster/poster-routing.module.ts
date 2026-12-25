import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PosterComponent } from './poster.component';

const routes: Routes = [{
  path: '',
  component: PosterComponent,
  data: {
    title: 'Make a poster | PostNew',
    description: 'Make posters for festivals, congratulations, birthdays, tributes and events with your name and photo.',
    robots: 'index, follow',
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PosterRoutingModule { }
