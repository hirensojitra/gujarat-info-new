import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';

import { PostCategoryRoutingModule } from './post-category-routing.module';
import { SharedModule } from 'src/app/common/shared/shared.module';
import { PostCategoryComponent } from './post-category.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { I18nModule } from 'src/app/common/i18n/i18n.module';

@NgModule({
  declarations: [PostCategoryComponent],
  imports: [
    I18nModule,
    CommonModule,
    PostCategoryRoutingModule,
    SharedModule,
    ReactiveFormsModule,
    FormsModule,
  ],
})
export class PostCategoryModule {}
