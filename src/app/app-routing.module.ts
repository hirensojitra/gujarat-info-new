import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { LayoutComponent } from './layout/layout.component';
import { AuthGuard } from './common/guards/auth.guard';
import { RoleGuard } from './common/guards/role.guard';

const routes: Routes = [
  // The poster list is the site's front page. Its earlier address still leads there.
  { path: 'latest', redirectTo: '', pathMatch: 'full' },
  { path: 'poster', redirectTo: '', pathMatch: 'full' },
  {
    path: '',
    component: LayoutComponent,
    data: { layout: 'empty-layout' },
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadChildren: () => import('./module/latest/latest.module').then((m) => m.LatestModule),
      },
      {
        path: 'fabric-canvas',
        loadChildren: () =>
          import('./module/fabric-canvas/fabric-canvas.module').then(
            (m) => m.FabricCanvasModule
          ),
      },
      {
        path: 'home',
        canActivate: [AuthGuard],
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/home/home.module').then((m) => m.HomeModule),
          },
        ],
      },
      {
        path: 'shape-manager',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/shape-manager/shape-manager.module').then(
                (m) => m.ShapeManagerModule
              ),
          },
        ],
      },
      {
        path: 'broken-pages',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/broken-pages/broken-pages.module').then(
                (m) => m.BrokenPagesModule
              ),
          },
        ],
      },
      {
        path: 'poster/:img',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/poster/poster.module').then(
                (m) => m.PosterModule
              ),
          },
        ],
      },
      {
        path: 'support/:orgSlug',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/support/support.module').then(
                (m) => m.SupportModule
              ),
          },
        ],
      },
      
      {
        path: 'authentication',
        loadChildren: () =>
          import('./module/authentication/authentication.module').then(
            (m) => m.AuthenticationModule
          ),
      },
      {
        path: 'authentication-action',
        loadChildren: () =>
          import(
            './module/authentication-action/authentication-action.module'
          ).then((m) => m.AuthenticationActionModule),
      },
      {
        path: 'about-us',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/about-us/about-us.module').then(
                (m) => m.AboutUsModule
              ),
          },
        ],
      },
      {
        path: 'stop-contact',
        loadChildren: () =>
          import('./module/stop-contact/stop-contact.module').then((m) => m.StopContactModule),
      },
      {
        path: 'privacy-policy',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/privacy-policy/privacy-policy.module').then(
                (m) => m.PrivacyPolicyModule
              ),
          },
        ],
      },
      {
        path: 'data-deletion-instructions',
        children: [
          {
            path: '',
            loadChildren: () =>
              import(
                './module/data-deletion-instructions/data-deletion-instructions.module'
              ).then((m) => m.DataDeletionInstructionsModule),
          },
        ],
      },
      {
        // For /latest/org-showcase/… and /latest/candidate-showcase/…
        path: 'latest',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/latest/latest.module').then(
                (m) => m.LatestModule
              ),
          },
        ],
      },
      {
        path: 'img-upload',
        component: LayoutComponent,
        data: { roleCode: ['ADMINISTRATOR', 'OWNER'] },
        canActivate: [AuthGuard, RoleGuard],
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/img-upload/img-upload.module').then(
                (m) => m.ImgUploadModule
              ),
          },
        ],
      },
      // Old email links: verification now works with a code on this page.
      { path: 'verify-email', redirectTo: '/authentication/verify-email', pathMatch: 'full' },
    ],
  },
  {
    path: '',
    component: LayoutComponent,
    data: { layout: 'user-layout' },
    canActivate: [AuthGuard],
    children: [
      {
        path: 'dashboard',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/dashboard/dashboard.module').then(
                (m) => m.DashboardModule
              ),
          },
        ],
      },
      {
        path: 'settings',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/settings/settings.module').then(
                (m) => m.SettingsModule
              ),
          },
        ],
      },
      {
        path: 'images',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/canvas-generator/canvas-generator.module').then(
                (m) => m.CanvasGeneratorModule
              ),
          },
        ],
      },
      
      {
        path: 'post-management',
        canActivate: [AuthGuard, RoleGuard],
        data: { roleCode: ['OWNER'] },
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/post-management/post-management.module').then(
                (m) => m.PostManagementModule
              ),
          },
        ],
      },
      {
        path: 'file-manager',
        canActivate: [AuthGuard],
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/file-manager/file-manager.module').then(
                (m) => m.FileManagerModule
              ),
          },
        ],
      },
      {
        path: 'view',
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/view/view.module').then((m) => m.ViewModule),
            canActivate: [AuthGuard, RoleGuard],
            data: { roleCode: ['OWNER', 'ADMINISTRATOR'] },
          },
          {
            path: 'users',
            canActivate: [AuthGuard, RoleGuard],
            data: { roleCode: ['OWNER'] },
            loadChildren: () =>
              import('./module/all-users/all-users.module').then(
                (m) => m.AllUsersModule
              ),
          },
        ],
      },
      // The older Images page was retired: the Image Manager does the same, with sharing.
      { path: 'img', redirectTo: '/settings/image-manager', pathMatch: 'full' },
      {
        path: 'user-img',
        canActivate: [AuthGuard],
        children: [
          {
            path: '',
            loadChildren: () =>
              import('./module/user-img/user-img.module').then(
                (m) => m.UserImgModule
              ),
          },
        ],
      },
      {
        path: 'track',
        canActivate: [AuthGuard, RoleGuard],
        data: { roleCode: ['OWNER', 'ADMINISTRATOR'] },
        loadChildren: () =>
          import('./module/track/track.module').then(
            (m) => m.TrackModule
          ),
      },
      {
        path: 'election',
        canActivate: [AuthGuard, RoleGuard],
        data: { roleCode: ['OWNER', 'ADMINISTRATOR'] },
        loadChildren: () =>
          import('./module/election/election.module').then(
            (m) => m.ElectionModule
          ),
      },
    ],
  },
  {
    path: '',
    component: LayoutComponent,
    data: { layout: 'empty-layout' },
    canActivate: [AuthGuard],
    children: [],
  },
  {
    path: '**',
    component: LayoutComponent,
    data: { layout: 'empty-layout' },
    children: [
      {
        path: '',
        loadComponent: () => import('./module/not-found/not-found.component').then((m) => m.NotFoundComponent),
        data: { title: 'Page not found | PostNew', robots: 'noindex' },
      },
    ],
  },
];
@NgModule({
  imports: [
    RouterModule.forRoot(routes, {
      initialNavigation: 'enabledBlocking',
      urlUpdateStrategy: 'deferred',
    }),
  ],
  exports: [RouterModule],
})
export class AppRoutingModule {}
