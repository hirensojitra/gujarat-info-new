import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';

/**
 * "Effects" settings of a text layer: shadow, background box, outline, glow
 * and gradient. Works on the layer's `text` form group.
 */
@Component({
  selector: 'app-text-effects-settings',
  templateUrl: './text-effects-settings.component.html',
  styleUrls: ['./text-effects-settings.component.scss'],
})
export class TextEffectsSettingsComponent {
  /** The layer's `text` form group. */
  @Input() group!: FormGroup;
  /** Makes element ids unique when several panels are on the page. */
  @Input() idPrefix = 'te';

  on(path: string): boolean {
    return !!this.group?.get(path)?.value;
  }

  /**
   * Turning on a background or outline whose stored colour is the same as the
   * text colour (old layers store white for both) would hide the text: pick
   * black or white, whichever stands out from the text.
   */
  contrastOnEnable(enablePath: string, colorPath: string): void {
    if (!this.group.get(enablePath)?.value) return;
    const color = this.group.get(colorPath);
    const textColor = String(this.group.get('color')?.value || '#000000');
    if (!color || String(color.value || '').toLowerCase() !== textColor.toLowerCase()) return;
    color.setValue(this.isLight(textColor) ? '#000000' : '#ffffff');
  }

  private isLight(hex: string): boolean {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return true;
    const h = m[1].length === 3 ? m[1].split('').map((c) => c + c).join('') : m[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b > 150;
  }

  /** The drawing needs the main "effects" switch on whenever one effect is on. */
  syncEffects(): void {
    const fx = this.group.get('textEffects');
    if (!fx) return;
    const any = ['gradient', 'outline', 'glow'].some((k) => !!fx.get(`${k}.enable`)?.value);
    fx.get('enable')?.setValue(any);
    this.group.markAsDirty();
  }
}
