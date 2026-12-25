import { FormControl, FormGroup } from '@angular/forms';
import { TextPropertiesComponent } from './text-properties.component';
import { isDistrictList, placeName, placesUrl } from 'src/app/common/helpers/place.helper';

const lang = (code: string, name: string) => ({ id: code, code, name, local_name: name });

describe('text languages of a poster', () => {
  const panel = (now: string, languages = [lang('en', 'English'), lang('mr', 'Marathi'), lang('hi', 'Hindi')]) => {
    const component = new TextPropertiesComponent({} as any, { fontFamilies: [] } as any);
    component.formGroupData = new FormGroup({ lang: new FormControl(now) });
    component.languages = languages;
    return component.languageChoices.map((choice) => choice.name + (choice.unused ? ' (not used)' : ''));
  };

  it("offers the state's languages", () => {
    expect(panel('en')).toEqual(['English', 'Marathi', 'Hindi']);
    expect(panel('gu', [])).toEqual(['English', 'Gujarati', 'Hindi']);
  });

  it('keeps a language the text already has', () => {
    expect(panel('gu')).toEqual(['English', 'Marathi', 'Hindi', 'Gujarati (not used)']);
  });
});

describe('place names and lists', () => {
  const pune = { id: 1, name: 'Pune', gu_name: '', names: { mr: 'पुणे' } };

  it('names a place in the language, else in English', () => {
    expect(['en', 'mr', 'hi', 'gu', null].map((code) => placeName(pune, code))).toEqual(['Pune', 'पुणे', 'Pune', 'Pune', 'Pune']);
  });

  it('adds the state only to the list of districts', () => {
    const root = 'https://api.postnew.in/api/v1';
    expect(placesUrl(`${root}/district`, 'MH')).toBe(`${root}/district?state=MH`);
    expect(placesUrl(`${root}/taluka/district/13`, 'MH')).toBe(`${root}/taluka/district/13`);
    expect(isDistrictList(`${root}/district/`)).toBeTrue();
  });
});
