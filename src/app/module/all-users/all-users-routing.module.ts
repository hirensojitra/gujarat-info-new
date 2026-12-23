import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AllUsersComponent } from './all-users.component';
import { AuthGuard } from 'src/app/common/guards/auth.guard';
import { RoleGuard } from 'src/app/common/guards/role.guard';

const routes: Routes = [
  {
    path: '',
    component: AllUsersComponent,
    canActivate: [AuthGuard, RoleGuard],
    data: { 
      roleCode: ['OWNER'],
      title: 'All Users | PostNew'
    }
  }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class AllUsersRoutingModule { }
