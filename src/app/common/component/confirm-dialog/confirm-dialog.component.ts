import { AsyncPipe, NgIf } from '@angular/common';
import { AfterViewChecked, Component, ElementRef, HostListener, ViewChild } from '@angular/core';
import { TPipe } from '../../i18n/t.pipe';
import { ConfirmDialogService } from '../../services/confirm-dialog.service';

/** Host for ConfirmDialogService; placed once in the app root. */
@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  imports: [NgIf, AsyncPipe, TPipe],
  template: `
    <ng-container *ngIf="dialog.current$ | async as req">
      <div class="cd-backdrop" (click)="dialog.answer(false)"></div>
      <div class="cd-box" role="alertdialog" aria-modal="true" aria-labelledby="cdTitle"
        [attr.aria-describedby]="req.message ? 'cdMessage' : null">
        <div class="cd-head">
          <h2 id="cdTitle" class="h6 mb-0">
            <i class="fa me-2" [class.fa-exclamation-triangle]="req.danger" [class.text-danger]="req.danger"
              [class.fa-question-circle]="!req.danger" [class.text-primary]="!req.danger" aria-hidden="true"></i>{{ req.title | t }}
          </h2>
          <button type="button" class="btn-close" [attr.aria-label]="'Close' | t" (click)="dialog.answer(false)"></button>
        </div>
        <div class="cd-body" *ngIf="req.subject || req.message">
          <p class="mb-1 fw-semibold text-break" *ngIf="req.subject">{{ req.subject }}</p>
          <p id="cdMessage" class="mb-0 small text-muted" *ngIf="req.message">{{ req.message | t }}</p>
        </div>
        <div class="cd-foot">
          <button #cancelBtn type="button" class="btn btn-outline-secondary" (click)="dialog.answer(false)">{{ req.cancelText || 'Cancel' | t }}</button>
          <button #confirmBtn type="button" class="btn" [class.btn-danger]="req.danger" [class.btn-primary]="!req.danger"
            (click)="dialog.answer(true)">{{ req.confirmText || 'Delete' | t }}</button>
        </div>
      </div>
    </ng-container>
  `,
  styles: [`
    .cd-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 2000; }
    .cd-box {
      position: fixed; z-index: 2001; top: 50%; left: 50%; transform: translate(-50%, -50%);
      width: min(440px, calc(100vw - 1.5rem)); background: #fff; border-radius: .6rem;
      box-shadow: 0 12px 40px rgba(0,0,0,.25); overflow: hidden;
    }
    .cd-head, .cd-foot { display: flex; align-items: center; gap: .5rem; padding: .75rem 1rem; }
    .cd-head { justify-content: space-between; border-bottom: 1px solid #e9ecef; }
    .cd-body { padding: 1rem; }
    .cd-foot { justify-content: flex-end; border-top: 1px solid #e9ecef; }
  `],
})
export class ConfirmDialogComponent implements AfterViewChecked {
  @ViewChild('confirmBtn') confirmBtn?: ElementRef<HTMLButtonElement>;
  @ViewChild('cancelBtn') cancelBtn?: ElementRef<HTMLButtonElement>;
  private focused = false;

  constructor(public dialog: ConfirmDialogService) {}

  ngAfterViewChecked(): void {
    // Put the keyboard on the dialog when it opens. For a risky action it starts
    // on Cancel, so a stray Enter never deletes anything; Esc always cancels.
    if (this.confirmBtn && !this.focused) {
      this.focused = true;
      const danger = this.dialog.current$.value?.danger;
      (danger ? this.cancelBtn : this.confirmBtn)?.nativeElement.focus();
    } else if (!this.confirmBtn) {
      this.focused = false;
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.dialog.current$.value) this.dialog.answer(false);
  }
}
