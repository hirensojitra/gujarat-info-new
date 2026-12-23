import {
  normalizeFontSizeAdjust,
  normalizePostTextData,
  sanitizeSvgTextAttributes,
} from './svg-text-attributes.helper';

describe('svg-text-attributes helper', () => {
  const base = {
    'data-type': 'text',
    'font-size': '40px',
    fill: '#000000',
  };

  describe('sanitizeSvgTextAttributes', () => {
    it('drops font-size-adjust when it is 0', () => {
      const out = sanitizeSvgTextAttributes({ ...base, 'font-size-adjust': '0' });
      expect('font-size-adjust' in out).toBeFalse();
    });

    it('keeps font-size-adjust when it is 0.5', () => {
      const out = sanitizeSvgTextAttributes({ ...base, 'font-size-adjust': '0.5' });
      expect(out['font-size-adjust']).toBe('0.5');
    });

    it('drops font-size-adjust when it is empty, negative or not a number', () => {
      for (const v of ['', '-1', 'none', 'abc']) {
        const out = sanitizeSvgTextAttributes({ ...base, 'font-size-adjust': v });
        expect('font-size-adjust' in out).withContext(v).toBeFalse();
      }
    });

    it('always drops kerning', () => {
      expect('kerning' in sanitizeSvgTextAttributes({ ...base, kerning: '0' })).toBeFalse();
      expect('kerning' in sanitizeSvgTextAttributes({ ...base, kerning: '2' })).toBeFalse();
    });

    it('drops textLength and lengthAdjust when textLength is 0 or empty', () => {
      for (const v of ['0', '']) {
        const out = sanitizeSvgTextAttributes({ ...base, textLength: v, lengthAdjust: 'spacing' });
        expect('textLength' in out).withContext(v).toBeFalse();
        expect('lengthAdjust' in out).withContext(v).toBeFalse();
      }
    });

    it('keeps textLength and lengthAdjust when textLength is positive', () => {
      const out = sanitizeSvgTextAttributes({ ...base, textLength: '300', lengthAdjust: 'spacingAndGlyphs' });
      expect(out['textLength']).toBe('300');
      expect(out['lengthAdjust']).toBe('spacingAndGlyphs');
    });

    it('drops stroke when stroke-width is 0 and keeps it when positive', () => {
      const zero = sanitizeSvgTextAttributes({ ...base, stroke: '#000000', 'stroke-width': '0' });
      expect('stroke' in zero).toBeFalse();
      expect(zero['stroke-width']).toBe('0');

      const two = sanitizeSvgTextAttributes({ ...base, stroke: '#ff0000', 'stroke-width': '2' });
      expect(two['stroke']).toBe('#ff0000');
    });

    it('leaves other attributes and the input object unchanged', () => {
      const input = { ...base, 'font-size-adjust': '0' };
      const out = sanitizeSvgTextAttributes(input);
      expect(out['fill']).toBe('#000000');
      expect(out['font-size']).toBe('40px');
      expect(input['font-size-adjust']).toBe('0');
    });
  });

  describe('normalizeFontSizeAdjust', () => {
    it('maps 0, "0", "" and nullish values to null', () => {
      for (const v of [0, '0', '', null, undefined, 'none', -0.5]) {
        expect(normalizeFontSizeAdjust(v)).withContext(String(v)).toBeNull();
      }
    });

    it('keeps positive numbers', () => {
      expect(normalizeFontSizeAdjust(0.5)).toBe(0.5);
      expect(normalizeFontSizeAdjust('0.5')).toBe(0.5);
    });
  });

  describe('normalizePostTextData', () => {
    it('rewrites fontSizeAdjust 0 to null and leaves other items alone', () => {
      const post = {
        data: [
          { text: { text: 'આપનું નામ', fontSizeAdjust: 0 } },
          { text: { text: 'x', fontSizeAdjust: '0' } },
          { text: { text: 'y', fontSizeAdjust: 0.5 } },
          { text: { text: 'z' } },
          { image: { imageUrl: 'a.png' } },
        ],
      };
      normalizePostTextData(post);
      expect((post.data[0] as any).text.fontSizeAdjust).toBeNull();
      expect((post.data[1] as any).text.fontSizeAdjust).toBeNull();
      expect((post.data[2] as any).text.fontSizeAdjust).toBe(0.5);
      expect('fontSizeAdjust' in (post.data[3] as any).text).toBeFalse();
    });

    it('handles posts without data', () => {
      expect(() => normalizePostTextData(undefined)).not.toThrow();
      expect(() => normalizePostTextData({} as any)).not.toThrow();
    });
  });
});
