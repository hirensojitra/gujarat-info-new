import { Component, Input } from '@angular/core';
import { FormGroup } from '@angular/forms';

/**
 * "Box & layout" settings of a text layer: text type, box size, line limit,
 * shrinking, "…", justify and which point of the text sits on its position.
 * Works on the layer's `text` form group (see text-layout.helper).
 */
@Component({
  selector: 'app-text-box-settings',
  templateUrl: './text-box-settings.component.html',
  styleUrls: ['./text-box-settings.component.scss'],
})
export class TextBoxSettingsComponent {
  /** The layer's `text` form group. */
  @Input() group!: FormGroup;
  /** Poster width, for the default box width and the slider. */
  @Input() posterWidth = 1024;
  /** Makes element ids unique when several panels are on the page. */
  @Input() idPrefix = 'tb';

  readonly modes = [
    { id: '', label: 'Free', hint: 'Lines break only where you press Enter. Long text can run off the poster.' },
    { id: 'single', label: 'Single line', hint: 'Always one line. Long text gets smaller, then ends with "…".' },
    { id: 'lines', label: 'Limited lines', hint: 'Wraps inside the box, up to the line limit. Long text gets smaller, then ends with "…".' },
    { id: 'paragraph', label: 'Paragraph', hint: 'Wraps freely inside the box. With a box height, long text gets smaller to fit it.' },
  ];

  get mode(): string {
    return this.group?.get('layout')?.value || '';
  }

  get hint(): string {
    return this.modes.find((m) => m.id === this.mode)?.hint || '';
  }

  get ellipsisOn(): boolean {
    return this.group?.get('ellipsis')?.value !== false;
  }

  setMode(mode: string): void {
    const patch: Record<string, any> = { layout: mode || null };
    if (mode && !(Number(this.group.get('boxWidth')?.value) > 0)) {
      patch['boxWidth'] = this.defaultBoxWidth();
    }
    if (mode === 'lines' && !(Number(this.group.get('maxLines')?.value) > 0)) {
      patch['maxLines'] = 2;
    }
    this.group.patchValue(patch);
    this.group.markAsDirty();
  }

  /** 60% of the poster, but never past its edge from where the text is placed. */
  private defaultBoxWidth(): number {
    const W = Number(this.posterWidth) || 1024;
    const x = Number(this.group.get('x')?.value) || 0;
    const margin = Math.round(W * 0.04);
    const anchor = this.group.get('textAnchor')?.value || 'start';
    const room = anchor === 'middle' ? 2 * Math.min(x, W - x) : anchor === 'end' ? x : W - x;
    return Math.round(Math.max(100, Math.min(W * 0.6, room - margin)));
  }

  setEllipsis(event: Event): void {
    this.group.get('ellipsis')?.setValue((event.target as HTMLInputElement).checked);
    this.group.markAsDirty();
  }
}
