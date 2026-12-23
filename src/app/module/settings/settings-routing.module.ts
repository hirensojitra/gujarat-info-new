import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { SettingsComponent } from './settings.component';

const routes: Routes = [
  // A content tool, not a personal setting: shown without the My Account tabs.
  {
    path: 'image-manager',
    loadChildren: () =>
      import('./image-manager/image-manager.module').then((m) => m.ImageManagerModule),
  },
  {
    path: '',
    component: SettingsComponent,
    data: { title: 'My Account | PostNew', robots: 'noindex, nofollow' },
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'profile' },
      {
        path: 'profile',
        loadChildren: () => import('./profile/profile.module').then((m) => m.ProfileModule),
      },
      {
        path: 'security',
        loadChildren: () => import('./security/security.module').then((m) => m.SecurityModule),
      },
      // Old addresses (earlier menus, bookmarks) lead to the matching tab.
      { path: 'change-password', redirectTo: 'security' },
      { path: 'logout', redirectTo: 'security' },
      { path: 'account', redirectTo: 'profile' },
      { path: 'notifications', redirectTo: 'profile' },
      { path: 'privacy', redirectTo: 'profile' },
      { path: 'billing', redirectTo: 'profile' },
      { path: 'help-support', redirectTo: 'profile' },
    ],
  },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class SettingsRoutingModule {}
