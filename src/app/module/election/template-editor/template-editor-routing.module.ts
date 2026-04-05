import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { TemplateEditorComponent } from './template-editor.component';
import { TemplateListComponent } from './template-list/template-list.component';

const routes: Routes = [
  {
    path: '',
    component: TemplateListComponent,
    data: { title: 'Election Templates', breadcrumb: 'Templates' }
  },
  {
    path: 'new',
    component: TemplateEditorComponent,
    data: { title: 'New Template', breadcrumb: 'New Template' }
  },
  {
    path: ':id',
    component: TemplateEditorComponent,
    data: { title: 'Edit Template', breadcrumb: 'Edit Template' }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class TemplateEditorRoutingModule { }
