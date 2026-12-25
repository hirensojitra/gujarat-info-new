import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from 'src/app/common/guards/auth.guard';
import { RoleGuard } from 'src/app/common/guards/role.guard';
import { ViewComponent } from './view.component';

/** Districts, talukas, villages and cities share one page. */
const places = (path: string, title: string) => ({
  path,
  data: { kind: path, title, robots: 'noindex, nofollow' },
  loadComponent: () => import('./places/places.component').then((m) => m.PlacesComponent),
});

const routes: Routes = [
  {
    path: '',
    component: ViewComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'district' },
      {
        path: 'states',
        data: { title: 'States | PostNew', robots: 'noindex, nofollow', roleCode: ['OWNER'] },
        canActivate: [AuthGuard, RoleGuard],
        loadComponent: () => import('./states/states.component').then((m) => m.StatesComponent),
      },
      places('district', 'Districts | PostNew'),
      places('taluka', 'Talukas | PostNew'),
      places('village', 'Villages | PostNew'),
      places('city', 'Cities | PostNew'),
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class ViewRoutingModule {}
