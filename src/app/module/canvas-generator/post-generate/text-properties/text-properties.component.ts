import { HttpClient, HttpContext } from '@angular/common/http';
import {
  Component,
  Input,
  OnInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  Output,
  EventEmitter,
} from '@angular/core';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { Subscription, firstValueFrom } from 'rxjs';
import { FontService } from 'src/app/common/services/fonts.service';
import { SKIP_GLOBAL_LOADER } from 'src/app/common/interceptor/http-loader.interceptor';
import { currentApiUrl } from 'src/app/common/helpers/api-url.helper';
import { placeName, placesUrl } from 'src/app/common/helpers/place.helper';
import { HOME_STATE } from 'src/app/common/i18n/languages';
import { StateLanguage } from 'src/app/common/services/states.service';

const FIRST_LANGUAGES = [
  { code: 'en', name: 'English' },
  { code: 'gu', name: 'Gujarati' },
  { code: 'hi', name: 'Hindi' },
];

interface ShapeControl {
  id: string;
  title: string;
  active: boolean;
  icon: string;
}

@Component({
  selector: 'app-text-properties',
  templateUrl: './text-properties.component.html',
})
export class TextPropertiesComponent implements OnInit, OnChanges, OnDestroy {
  @Input() formGroupData!: AbstractControl;
  @Input() index!: number;
  @Input() controlSet!: ShapeControl[][];
  @Input() colorSet: string[];
  @Input() selectData: {
    [key: string]: {
      title: string;
      control: FormControl;
      api: string;
      dependency: string;
      lang: string;
    };
  } = {};
  /** The languages of the poster's state. */
  @Input() languages: StateLanguage[] = [];
  /** The code of the state whose districts are listed. */
  @Input() placesState = HOME_STATE;
  readonly placeName = placeName;
  @Output() apiDataChange = new EventEmitter<{ [key: string]: any[] }>();
  /** Option lists, loaded once by the editor and shared by every text panel. */
  @Input() apiData: { [key: string]: any[] } = {};
  fontFamilies: { family: string; variables: string[]; names: string[] }[] = [];
  formData:FormGroup;
  private _subscriptions: Subscription[] = [];

  constructor(private http: HttpClient, private fontService: FontService) {
    this.fontFamilies = this.fontService.fontFamilies;
  }

  ngOnInit(): void {
    this.formData = this.formGroupData as FormGroup;
    this.setupFontFamilySubscription();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['formGroupData'] && !changes['formGroupData'].isFirstChange()) {
      this.teardownSubscriptions();
      this.setupFontFamilySubscription();
    }
  }

  ngOnDestroy(): void {
    this.teardownSubscriptions();
  }

  /** The text panel's four tabs, and the settings sections each one shows. */
  private readonly textTabSections: { [tab: string]: string[] } = {
    tabText: ['edit'],
    tabFont: ['typography', 'opacity', 'textTransformation'],
    tabBox: ['textBox', 'rotate', 'position'],
    tabEffects: ['textEffectsPanel'],
  };
  getActiveControl(rectIndex: number, controlId: string): boolean {
    const controls = this.controlSet?.[rectIndex] || [];
    const active = controls.find((control) => control.active);
    if (!active) return false;
    return active.id === controlId || !!this.textTabSections[active.id]?.includes(controlId);
  }

  isRotationActive(deg: number): boolean {
    return +(this.formData?.get('rotate')?.value ?? -1) === deg;
  }

  getWeight(c: AbstractControl): string[] {
    const selectedFontFamily = c.value;
    const f = this.fontFamilies.find(family => family.family === selectedFontFamily);
    return f ? f.variables : [];
  }

  /** Before the states have loaded: Gujarat's. A language the text already has stays in the list. */
  get languageChoices(): { code: string; name: string; unused?: boolean }[] {
    const list = this.languages.length ? this.languages : FIRST_LANGUAGES;
    const now = this.formGroupData.get('lang')?.value;
    if (!now || list.some((lang) => lang.code === now)) return list;
    return [...list, { code: now, name: FIRST_LANGUAGES.find((lang) => lang.code === now)?.name || now, unused: true }];
  }

  async syncData(control: AbstractControl | null) {
    if (!(control instanceof FormGroup)) {
      console.error('Invalid form group');
      return;
    }

    const dependency = control.get('dependency')?.value;
    const cn = control.get('controlName')?.value;
    let api = control.get('api')?.value;

    if (cn && api) {
      api = api.endsWith('/') ? api : `${api}/`;
      if (dependency && dependency !== 'none') {
        const dependencyValue = this.selectData[dependency]?.control?.value;
        if (dependencyValue) {
          api += dependencyValue;
        }
      }

      await this.loadData(cn, api);
    }
  }

  async fetchDataFromAPI(apiUrl: string, controlName: string): Promise<void> {
    try {
      const data = await firstValueFrom(this.http.get<any[]>(currentApiUrl(placesUrl(apiUrl, this.placesState)), {
          context: new HttpContext().set(SKIP_GLOBAL_LOADER, true),
        }));
      this.apiData[controlName] = data['data'] || data;
      this.apiDataChange.emit(this.apiData);
    } catch (error) {
      console.error(`Error fetching data from ${apiUrl}:`, error);
    }
  }

  updateFontWeights(c: AbstractControl): void {
    const selectedFontFamily = c.value;
    const parentFormGroup = c.parent;

    const font = this.fontFamilies.find(family => family.family === selectedFontFamily) || this.fontFamilies.find(f => f.family === 'Noto Sans Gujarati');
    const fontWeights = font ? font.variables : [];
    const currentValue = parentFormGroup?.get('fw')?.value;

    if (parentFormGroup && !fontWeights.includes(currentValue)) {
      parentFormGroup.get('fw')?.patchValue(fontWeights[0] || '400');
    }
  }

  getColorClass(isActive: boolean): string {
    return isActive ? '' : 'shadow border border-light border-3';
  }

  updateColor(event: Event, control: any): void {
    const value = (event.target as HTMLInputElement).value;
    control.setValue(value);
  }

  private setupFontFamilySubscription(): void {
    const fontFamilyControl = this.formGroupData?.get('fontFamily') as FormControl;
    if (fontFamilyControl) {
      this.updateFontWeights(fontFamilyControl);
      const sub = fontFamilyControl.valueChanges.subscribe(() => this.updateFontWeights(fontFamilyControl));
      this._subscriptions.push(sub);
    }
  }

  private teardownSubscriptions(): void {
    this._subscriptions.forEach(sub => sub.unsubscribe());
    this._subscriptions = [];
  }

  private async loadData(key: string, api: string): Promise<void> {
    if (!this.apiData[key]) {
      await this.fetchDataFromAPI(api, key);
    }
  }

}
