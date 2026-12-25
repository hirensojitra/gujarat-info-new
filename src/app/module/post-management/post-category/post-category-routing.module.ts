import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PostCategoryComponent } from './post-category.component';

const routes: Routes = [{
  path: '',
  component: PostCategoryComponent,
  data: { title: 'Categories' }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PostCategoryRoutingModule { }
