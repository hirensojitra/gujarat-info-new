import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { CanvasGeneratorComponent } from './canvas-generator.component';
import { RoleGuard } from 'src/app/common/guards/role.guard';
import { AuthGuard } from 'src/app/common/guards/auth.guard';

const routes: Routes = [{
  path: '',
  component: CanvasGeneratorComponent,
  data: {
    title: 'Canvas Generator', breadcrumb: 'Canvas Generator', layout: 'dense-layout'
  },
  children: [
    { path: '', pathMatch: 'full', redirectTo: 'list' },
    { path: 'list', loadChildren: () => import('./image-list/image-list.module').then(m => m.ImageListModule) },
    // Old image editor: everything it did is in the post editor. Query params such as ?img= are kept.
    { path: 'generate', redirectTo: 'post-generate' },
    { path: 'post-generate', data: { roleCode: ['OWNER', 'ADMINISTRATOR'] }, canActivate: [AuthGuard, RoleGuard], loadChildren: () => import('./post-generate/post-generate.module').then(m => m.PostGenerateModule) },
    { path: 'deleted', data: { roleCode: ['OWNER', 'ADMINISTRATOR'] }, canActivate: [AuthGuard, RoleGuard], loadChildren: () => import('./image-deleted/image-deleted.module').then(m => m.ImageDeletedModule) },
    // Old uploads page: replaced by Settings › Image Manager.
    { path: 'uploaded-images', redirectTo: '/settings/image-manager' },
    // The static poster-design mock-up was removed; old links go to the post list.
    { path: 'poster-design', redirectTo: 'list' },
  ]
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class CanvasGeneratorRoutingModule { }
