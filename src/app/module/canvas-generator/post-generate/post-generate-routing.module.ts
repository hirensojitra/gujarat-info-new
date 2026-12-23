import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PostGenerateComponent } from './post-generate.component';

const routes: Routes = [{
  path: '',
  component: PostGenerateComponent,
  // Ask before leaving with unsaved changes.
  canDeactivate: [(component: PostGenerateComponent) => component.canLeave()],
  data: { title: 'Post Generate', breadcrumb: 'Post Generate' }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PostGenerateRoutingModule { }
