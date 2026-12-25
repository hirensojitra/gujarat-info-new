import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface ConfirmOptions {
  /** Short question, e.g. "Delete this party?" */
  title: string;
  /** What will happen, in plain words. */
  message?: string;
  /** The item affected, shown in bold (a name, a version...). */
  subject?: string;
  /** Label of the confirming button. Default "Delete". */
  confirmText?: string;
  /** Label of the cancelling button. Default "Cancel". */
  cancelText?: string;
  /** Red button and warning icon. Default true. */
  danger?: boolean;
}

export interface ConfirmRequest extends ConfirmOptions {
  resolve: (answer: boolean) => void;
}

/**
 * Ask the user to confirm an action in the page's own dialog (instead of the
 * browser's confirm()). Its texts are shown in the reader's language. Resolves true for the confirming button, false for
 * Cancel, Escape or a click outside.
 *
 *   if (!(await this.confirmDialog.ask({ title: 'Delete this party?', subject: party.name }))) return;
 */
@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
  readonly current$ = new BehaviorSubject<ConfirmRequest | null>(null);

  ask(options: ConfirmOptions): Promise<boolean> {
    // A new question answers any open one with "no".
    this.current$.value?.resolve(false);
    return new Promise<boolean>((resolve) => {
      this.current$.next({ danger: true, confirmText: 'Delete', ...options, resolve });
    });
  }

  answer(value: boolean): void {
    const req = this.current$.value;
    if (!req) return;
    this.current$.next(null);
    req.resolve(value);
  }
}
