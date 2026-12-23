import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { CaptchaDirective } from '../directives/captcha.directive';
import { TogglePasswordDirective } from '../directives/toggle-password.directive';
import { AccordionActiveDirective } from '../directives/accordion-active.directive';
import { SelectDropdownDirective } from '../directives/select-dropdown.directive';
import { AsteriskDirective } from '../directives/asterisk.directive';
import { DraggableDirective } from '../directives/draggable.directive';  // Add this line
import { KeysPipe } from '../pipes/keys.pipe';
import { ColorService } from '../services/color.service';
import { ColorPickerComponent } from '../controllers/color-picker/color-picker.component';
import { PaginationDirective } from '../directives/pagination.directive';
import { DependencyListPipe } from '../pipes/dependency-list.pipe';
import { SvgResponseDirective } from '../directives/svg-response.directive';
import { ScrollCenterDirective } from '../directives/scroll-center.directive';
import { DecimalDirective } from '../directives/decimal.directive';
import { ConfirmationModalComponent } from '../component/confirmation-modal/confirmation-modal.component';
import { RemSizeDirective } from '../directives/rem-size.directive';
import { TextBoxSettingsComponent } from '../controllers/text-box-settings/text-box-settings.component';
import { TextEffectsSettingsComponent } from '../controllers/text-effects-settings/text-effects-settings.component';
import { FileSizePipe } from '../pipes/filesize.pipe';
import { SquareSizeDirective } from '../directives/square-size.directive';

@NgModule({
  imports: [
    ReactiveFormsModule,
    CommonModule,
    FormsModule
  ],
  declarations: [
    TextBoxSettingsComponent,
    TextEffectsSettingsComponent,
    CaptchaDirective,
    TogglePasswordDirective,
    AccordionActiveDirective,
    SelectDropdownDirective,
    AsteriskDirective,
    DecimalDirective,
    DraggableDirective,
    KeysPipe,
    DependencyListPipe,
    ColorPickerComponent,
    PaginationDirective,
    SvgResponseDirective,
    ScrollCenterDirective,
    ConfirmationModalComponent,
    RemSizeDirective,
    FileSizePipe,
    SquareSizeDirective
  ],
  exports: [
    TextBoxSettingsComponent,
    TextEffectsSettingsComponent,
    CaptchaDirective,
    TogglePasswordDirective,
    AccordionActiveDirective,
    SelectDropdownDirective,
    AsteriskDirective,
    DecimalDirective,
    DraggableDirective,
    KeysPipe,
    DependencyListPipe,
    ColorPickerComponent,
    PaginationDirective,
    SvgResponseDirective,
    ScrollCenterDirective,
    ConfirmationModalComponent,
    RemSizeDirective,
    FileSizePipe,
    SquareSizeDirective
  ],
  providers: [KeysPipe, ColorService, ColorPickerComponent, DependencyListPipe, RemSizeDirective, SquareSizeDirective]
})
export class SharedModule { }