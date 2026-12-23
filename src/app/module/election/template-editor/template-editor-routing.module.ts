import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TemplateEditorComponent } from './template-editor.component';
import { TemplateListComponent } from './template-list/template-list.component';

const routes: Routes = [
  {
    path: '',
    component: TemplateListComponent,
    data: { title: 'Templates · Election | PostNew', breadcrumb: 'Templates' }
  },
  {
    path: 'new',
    component: TemplateEditorComponent,
    canDeactivate: [(c: TemplateEditorComponent) => c.canLeave()],
    data: { title: 'New template · Election | PostNew', breadcrumb: 'New Template' }
  },
  {
    path: ':id',
    component: TemplateEditorComponent,
    canDeactivate: [(c: TemplateEditorComponent) => c.canLeave()],
    data: { title: 'Edit template · Election | PostNew', breadcrumb: 'Edit Template' }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TemplateEditorRoutingModule { }
