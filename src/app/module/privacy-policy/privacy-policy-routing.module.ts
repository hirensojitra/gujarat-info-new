import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { PrivacyPolicyComponent } from './privacy-policy.component';

const routes: Routes = [{
  path: '',
  component: PrivacyPolicyComponent,
  data: {
    title: 'ગોપનીયતા નીતિ (Privacy Policy) | PostNew',
    description: 'PostNew તમારી કઈ માહિતી લે છે, શા માટે લે છે અને તેને કેવી રીતે કઢાવવી. પોસ્ટર માટેનો ફોટો તમારા ફોનમાં જ રહે છે.',
    robots: 'index, follow',
    canonical: 'https://www.postnew.in/privacy-policy',
  }
}];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule]
})
export class PrivacyPolicyRoutingModule { }
