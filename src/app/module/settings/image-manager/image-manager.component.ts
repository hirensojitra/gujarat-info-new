import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Subject, Subscription, debounceTime, distinctUntilChanged, from, mergeMap, finalize } from 'rxjs';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';
import {
  FolderScope,
  FolderShare,
  ImageManagerService,
  ManagedFolder,
  ManagedImage,
  SharePermission,
  UPLOAD_RULES,
  folderAbilities,
  uploadProblem,
} from './image-manager.service';
import { I18n } from 'src/app/common/i18n/i18n.service';

interface UploadItem {
  name: string;
  status: 'queued' | 'uploading' | 'done' | 'error';
  error?: string;
}

type Dialog =
  | { kind: 'none' }
  | { kind: 'rename-folder'; folder: ManagedFolder; value: string; error?: string; busy?: boolean }
  | { kind: 'rename-image'; image: ManagedImage; value: string; error?: string; busy?: boolean }
  | { kind: 'move'; imageIds: string[]; target: string; error?: string; busy?: boolean }
  | { kind: 'confirm'; title: string; message: string; action: () => void; busy?: boolean }
  | {
      kind: 'share';
      folder: ManagedFolder;
      shares: FolderShare[];
      email: string;
      permission: SharePermission;
      error?: string;
      busy?: boolean;
      loading?: boolean;
    }
  | { kind: 'preview'; index: number };

const UPLOAD_CONCURRENCY = 3;

@Component({
  selector: 'app-image-manager',
  templateUrl: './image-manager.component.html',
})
export class ImageManagerComponent implements OnInit, OnDestroy {
  readonly apiUrl = environment.MasterApi;
  readonly uploadRules = UPLOAD_RULES;

  // Folders
  folders: ManagedFolder[] = [];
  selectedFolder: ManagedFolder | null = null;
  folderScope: FolderScope = 'all';
  folderSearch = '';
  newFolderName = '';
  folderError = '';
  creatingFolder = false;

  // Images
  images: ManagedImage[] = [];
  totalImages = 0;
  imagePage = 1;
  imageLimit = 24;
  imageSearch = '';
  imageSort: 'newest' | 'oldest' | 'name-asc' | 'name-desc' = 'newest';
  selected = new Set<string>();

  // Uploads
  uploads: UploadItem[] = [];
  dragging = false;
  private dragDepth = 0;

  loading = { folders: false, images: false };
  dialog: Dialog = { kind: 'none' };

  private folderSearch$ = new Subject<string>();
  private imageSearch$ = new Subject<string>();
  private subs = new Subscription();
  private imagesSub?: Subscription;

  constructor(private api: ImageManagerService, private toast: ToastService, private i18n: I18n) {}

  // ── Lifecycle ──────────────────────────────────────────────
  ngOnInit(): void {
    this.subs.add(
      this.folderSearch$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => this.loadFolders())
    );
    this.subs.add(
      this.imageSearch$.pipe(debounceTime(300), distinctUntilChanged()).subscribe(() => {
        this.imagePage = 1;
        this.loadImages();
      })
    );
    this.loadFolders();
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
    this.imagesSub?.unsubscribe();
  }

  // ── Permissions (the server enforces these; the UI only hides what won't work) ──
  get can() {
    return folderAbilities(this.selectedFolder?.access);
  }
  abilities(folder: ManagedFolder) {
    return folderAbilities(folder.access);
  }
  accessLabel(folder: ManagedFolder): string {
    if (folder.is_mine) return 'Owner';
    return { manage: 'Full access', edit: 'Can edit', view: 'View only' }[folder.access || 'view'];
  }
  get editableFolders(): ManagedFolder[] {
    return this.folders.filter((f) => this.abilities(f).edit);
  }

  // ── Folders ────────────────────────────────────────────────
  loadFolders(keepSelection = true): void {
    this.loading.folders = true;
    this.api
      .getFolders({ search: this.folderSearch.trim(), scope: this.folderScope, sortBy: 'name', order: 'ASC' })
      .pipe(finalize(() => (this.loading.folders = false)))
      .subscribe({
        next: ({ folders }) => {
          this.folders = folders;
          const current = keepSelection && this.selectedFolder && folders.find((f) => f.id === this.selectedFolder!.id);
          if (current) {
            this.selectedFolder = current;
          } else {
            this.openFolder(folders[0] || null);
          }
        },
        error: (err) => this.fail(err, 'Could not load folders.'),
      });
  }

  onFolderSearch(value: string): void {
    this.folderSearch$.next(value.trim());
  }

  setScope(scope: FolderScope): void {
    if (this.folderScope === scope) return;
    this.folderScope = scope;
    this.loadFolders(false);
  }

  openFolder(folder: ManagedFolder | null): void {
    if (folder && folder.id === this.selectedFolder?.id) return;
    this.selectedFolder = folder;
    this.imagePage = 1;
    this.imageSearch = '';
    this.selected.clear();
    this.images = [];
    this.totalImages = 0;
    this.loadImages();
  }

  createFolder(): void {
    const name = this.newFolderName.trim();
    if (!name || this.creatingFolder) return;
    this.creatingFolder = true;
    this.folderError = '';
    this.api
      .createFolder(name)
      .pipe(finalize(() => (this.creatingFolder = false)))
      .subscribe({
        next: (folder) => {
          this.newFolderName = '';
          this.toast.show(this.i18n.t('Folder "{name}" created', { name: folder.name }), { class: 'bg-success' });
          this.selectedFolder = folder;
          this.loadFolders();
          this.loadImages();
        },
        error: (err) => (this.folderError = this.message(err, 'Could not create the folder.')),
      });
  }

  askRenameFolder(folder: ManagedFolder): void {
    this.dialog = { kind: 'rename-folder', folder, value: folder.name };
  }

  askDeleteFolder(folder: ManagedFolder): void {
    const count = folder.image_count;
    this.dialog = {
      kind: 'confirm',
      title: this.i18n.t('Delete folder "{name}"?', { name: folder.name }),
      message:
        [
          count
            ? this.i18n.t('Its {n} image will be deleted too, and any poster using it will lose that picture.|Its {n} images will be deleted too, and any poster using them will lose that picture.', { n: count })
            : '',
          folder.share_count
            ? this.i18n.t('It is shared with {n} person, who will lose access.|It is shared with {n} people, who will lose access.', { n: folder.share_count })
            : '',
          this.i18n.t('This cannot be undone.'),
        ].filter(Boolean).join(' '),
      action: () =>
        this.api.deleteFolder(folder.id).subscribe({
          next: () => {
            this.closeDialog();
            this.toast.show(this.i18n.t('Folder "{name}" deleted', { name: folder.name }), { class: 'bg-success' });
            if (this.selectedFolder?.id === folder.id) this.selectedFolder = null;
            this.loadFolders();
          },
          error: (err) => this.dialogError(err, 'Could not delete the folder.'),
        }),
    };
  }

  // ── Sharing ────────────────────────────────────────────────
  openShare(folder: ManagedFolder): void {
    this.dialog = { kind: 'share', folder, shares: [], email: '', permission: 'view', loading: true };
    this.api.getShares(folder.id).subscribe({
      next: (shares) => this.patchShare({ shares, loading: false }),
      error: (err) => this.patchShare({ loading: false, error: this.message(err, 'Could not load sharing.') }),
    });
  }

  addShare(): void {
    const d = this.dialog;
    if (d.kind !== 'share' || d.busy) return;
    const email = d.email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.patchShare({ error: 'Enter a valid email address.' });
      return;
    }
    this.patchShare({ busy: true, error: undefined });
    this.api.shareFolder(d.folder.id, email, d.permission).subscribe({
      next: (shares) => {
        this.patchShare({ shares, email: '', busy: false });
        this.refreshFolderCounts();
      },
      error: (err) => this.patchShare({ busy: false, error: this.message(err, 'Could not share the folder.') }),
    });
  }

  changeShare(share: FolderShare, permission: SharePermission): void {
    const d = this.dialog;
    if (d.kind !== 'share' || !share.email || permission === share.permission) return;
    this.patchShare({ busy: true, error: undefined });
    this.api.shareFolder(d.folder.id, share.email, permission).subscribe({
      next: (shares) => this.patchShare({ shares, busy: false }),
      error: (err) => this.patchShare({ busy: false, error: this.message(err, 'Could not change access.') }),
    });
  }

  removeShare(share: FolderShare): void {
    const d = this.dialog;
    if (d.kind !== 'share') return;
    this.patchShare({ busy: true, error: undefined });
    this.api.unshareFolder(d.folder.id, share.user_id).subscribe({
      next: (shares) => {
        this.patchShare({ shares, busy: false });
        this.refreshFolderCounts();
      },
      error: (err) => this.patchShare({ busy: false, error: this.message(err, 'Could not remove access.') }),
    });
  }

  private patchShare(patch: Partial<Extract<Dialog, { kind: 'share' }>>): void {
    if (this.dialog.kind === 'share') this.dialog = { ...this.dialog, ...patch };
  }

  // ── Images ─────────────────────────────────────────────────
  loadImages(): void {
    this.imagesSub?.unsubscribe();
    if (!this.selectedFolder) {
      this.images = [];
      this.totalImages = 0;
      return;
    }
    const [sortBy, sort] = {
      newest: ['created_at', 'DESC'],
      oldest: ['created_at', 'ASC'],
      'name-asc': ['name', 'ASC'],
      'name-desc': ['name', 'DESC'],
    }[this.imageSort] as ['created_at' | 'name', 'ASC' | 'DESC'];
    this.loading.images = true;
    this.imagesSub = this.api
      .getImages({
        folderId: this.selectedFolder.id,
        page: this.imagePage,
        limit: this.imageLimit,
        search: this.imageSearch.trim(),
        sortBy,
        sort,
      })
      .pipe(finalize(() => (this.loading.images = false)))
      .subscribe({
        next: ({ images, total }) => {
          this.images = images;
          this.totalImages = total;
          // Keep only selections still on screen.
          const onPage = new Set(images.map((i) => i.id));
          this.selected.forEach((id) => !onPage.has(id) && this.selected.delete(id));
        },
        error: (err) => this.fail(err, 'Could not load images.'),
      });
  }

  onImageSearch(value: string): void {
    this.imageSearch$.next(value.trim());
  }

  onSortChange(): void {
    this.imagePage = 1;
    this.loadImages();
  }

  onImagePageChange(page: number): void {
    if (page === this.imagePage) return;
    this.imagePage = page;
    this.selected.clear();
    this.loadImages();
  }

  onImagePageSizeChange(size: number): void {
    if (size === this.imageLimit) return;
    this.imageLimit = size;
    this.imagePage = 1;
    this.loadImages();
  }

  /** Bumped when an image is replaced: its link stays the same, so the browser would show the old picture. */
  private replacedAt: { [imageId: string]: number } = {};
  private version(image: ManagedImage): string {
    const v = this.replacedAt[image.id];
    return v ? `v=${v}` : '';
  }
  thumbUrl(image: ManagedImage): string {
    const v = this.version(image);
    return `${this.apiUrl}/user-img/uploads/${image.id}?thumb=medium${v ? '&' + v : ''}`;
  }
  /** The full picture for the preview (the copied link stays without the version). */
  previewUrl(image: ManagedImage): string {
    const v = this.version(image);
    return this.fullUrl(image) + (v ? '?' + v : '');
  }
  fullUrl(image: ManagedImage): string {
    return `${this.apiUrl}/user-img/uploads/${image.id}`;
  }

  // ── Selection ──────────────────────────────────────────────
  toggleSelect(image: ManagedImage, event?: Event): void {
    event?.stopPropagation();
    this.selected.has(image.id) ? this.selected.delete(image.id) : this.selected.add(image.id);
  }
  get selectedIds(): string[] {
    return Array.from(this.selected);
  }
  get allSelected(): boolean {
    return this.images.length > 0 && this.images.every((i) => this.selected.has(i.id));
  }
  toggleSelectAll(): void {
    if (this.allSelected) this.selected.clear();
    else this.images.forEach((i) => this.selected.add(i.id));
  }
  clearSelection(): void {
    this.selected.clear();
  }

  // ── Image actions ──────────────────────────────────────────
  askRenameImage(image: ManagedImage): void {
    this.dialog = { kind: 'rename-image', image, value: image.name };
  }

  askMove(imageIds: string[]): void {
    const target = this.editableFolders.find((f) => f.id !== this.selectedFolder?.id)?.id || '';
    this.dialog = { kind: 'move', imageIds, target };
  }

  askDelete(imageIds: string[]): void {
    const n = imageIds.length;
    const one = n === 1 ? this.images.find((i) => i.id === imageIds[0]) : null;
    this.dialog = {
      kind: 'confirm',
      title: one ? this.i18n.t('Delete "{name}"?', { name: one.name }) : this.i18n.t('Delete {n} image?|Delete {n} images?', { n }),
      message: this.i18n.t(n === 1 ? 'Any poster using this image will lose that picture. This cannot be undone.' : 'Any poster using these images will lose that picture. This cannot be undone.'),
      action: () =>
        this.api.deleteImages(imageIds).subscribe({
          next: (deleted) => {
            this.closeDialog();
            this.toast.show(this.i18n.t('{n} image deleted|{n} images deleted', { n: deleted }), { class: 'bg-success' });
            imageIds.forEach((id) => this.selected.delete(id));
            if (this.images.length === imageIds.length && this.imagePage > 1) this.imagePage--;
            this.loadImages();
            this.refreshFolderCounts();
          },
          error: (err) => this.dialogError(err, 'Could not delete.'),
        }),
    };
  }

  replaceImage(image: ManagedImage): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = UPLOAD_RULES.accept;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file || !this.selectedFolder) return;
      const problem = uploadProblem(file);
      if (problem) {
        this.toast.show(`${file.name}: ${problem}`, { class: 'bg-danger' });
        return;
      }
      this.api.replaceImage(this.selectedFolder.id, image.id, file).subscribe({
        next: () => {
          this.replacedAt[image.id] = Date.now();
          this.toast.show(`"${image.name}" replaced`, { class: 'bg-success' });
          this.loadImages();
        },
        error: (err) => this.fail(err, 'Could not replace the image.'),
      });
    };
    input.click();
  }

  copyUrl(image: ManagedImage): void {
    const url = this.fullUrl(image);
    const done = () => this.toast.show('Image link copied', { class: 'bg-success' });
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(url).then(done, () => this.fallbackCopy(url, done));
    } else {
      this.fallbackCopy(url, done);
    }
  }

  private fallbackCopy(text: string, done: () => void): void {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    done();
  }

  // ── Preview ────────────────────────────────────────────────
  openPreview(image: ManagedImage): void {
    this.dialog = { kind: 'preview', index: this.images.indexOf(image) };
  }
  get previewImage(): ManagedImage | null {
    return this.dialog.kind === 'preview' ? this.images[this.dialog.index] || null : null;
  }
  stepPreview(delta: number): void {
    if (this.dialog.kind !== 'preview' || !this.images.length) return;
    const n = this.images.length;
    this.dialog = { kind: 'preview', index: (this.dialog.index + delta + n) % n };
  }

  // ── Uploads ────────────────────────────────────────────────
  onFilesChosen(input: HTMLInputElement): void {
    if (input.files?.length) this.upload(Array.from(input.files));
    input.value = ''; // allow choosing the same file again
  }

  onDragEnter(event: DragEvent): void {
    if (!this.can.edit || !event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    this.dragDepth++;
    this.dragging = true;
  }
  onDragOver(event: DragEvent): void {
    if (this.can.edit && event.dataTransfer?.types.includes('Files')) event.preventDefault();
  }
  onDragLeave(): void {
    this.dragDepth = Math.max(0, this.dragDepth - 1);
    if (this.dragDepth === 0) this.dragging = false;
  }
  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragDepth = 0;
    this.dragging = false;
    if (this.can.edit && event.dataTransfer?.files?.length) this.upload(Array.from(event.dataTransfer.files));
  }

  upload(files: File[]): void {
    const folder = this.selectedFolder;
    if (!folder || !this.can.edit) return;
    this.uploads = this.uploads.filter((u) => u.status === 'queued' || u.status === 'uploading');

    const accepted: { file: File; item: UploadItem }[] = [];
    for (const file of files) {
      const problem = uploadProblem(file);
      const item: UploadItem = { name: file.name, status: problem ? 'error' : 'queued', error: problem || undefined };
      this.uploads.push(item);
      if (!problem) accepted.push({ file, item });
    }
    if (!accepted.length) return;

    let ok = 0;
    from(accepted)
      .pipe(
        mergeMap(({ file, item }) => {
          item.status = 'uploading';
          const name = file.name.replace(/\.[^.]+$/, '');
          return new Promise<void>((resolve) =>
            this.api.uploadImage(folder.id, file, name).subscribe({
              next: () => {
                item.status = 'done';
                ok++;
                resolve();
              },
              error: (err) => {
                item.status = 'error';
                item.error = this.message(err, 'Upload failed');
                resolve();
              },
            })
          );
        }, UPLOAD_CONCURRENCY),
        finalize(() => {
          if (ok) this.toast.show(`${ok} image${ok === 1 ? '' : 's'} uploaded`, { class: 'bg-success' });
          if (this.selectedFolder?.id === folder.id) {
            this.imageSort = 'newest';
            this.imagePage = 1;
            this.loadImages();
          }
          this.refreshFolderCounts();
        })
      )
      .subscribe();
  }

  get uploadsActive(): boolean {
    return this.uploads.some((u) => u.status === 'queued' || u.status === 'uploading');
  }
  get uploadSummary(): string {
    const done = this.uploads.filter((u) => u.status === 'done').length;
    const failed = this.uploads.filter((u) => u.status === 'error').length;
    return this.i18n.t('{done} of {total} uploaded', { done, total: this.uploads.length }) + (failed ? ', ' + this.i18n.t('{n} failed', { n: failed }) : '');
  }
  dismissUploads(): void {
    if (!this.uploadsActive) this.uploads = [];
  }

  // ── Dialogs ────────────────────────────────────────────────
  submitDialog(): void {
    const d = this.dialog;
    if ('busy' in d && d.busy) return;
    if (d.kind === 'rename-folder') {
      const name = d.value.trim();
      if (!name) return this.setDialogError('Enter a folder name.');
      this.dialog = { ...d, busy: true, error: undefined };
      this.api.renameFolder(d.folder.id, name).subscribe({
        next: () => {
          this.closeDialog();
          this.loadFolders();
        },
        error: (err) => this.dialogError(err, 'Could not rename the folder.'),
      });
    } else if (d.kind === 'rename-image') {
      const name = d.value.trim();
      if (!name) return this.setDialogError('Enter an image name.');
      this.dialog = { ...d, busy: true, error: undefined };
      this.api.renameImage(d.image.id, name).subscribe({
        next: (img) => {
          this.closeDialog();
          const i = this.images.findIndex((x) => x.id === img.id);
          if (i >= 0) this.images[i] = { ...this.images[i], name: img.name };
        },
        error: (err) => this.dialogError(err, 'Could not rename the image.'),
      });
    } else if (d.kind === 'move') {
      if (!d.target) return this.setDialogError('Choose a folder.');
      this.dialog = { ...d, busy: true, error: undefined };
      const target = this.folders.find((f) => f.id === d.target);
      this.api.moveImages(d.imageIds, d.target).subscribe({
        next: (moved) => {
          this.closeDialog();
          this.toast.show(this.i18n.t('{n} image moved to "{name}"|{n} images moved to "{name}"', { n: moved, name: target?.name }), {
            class: 'bg-success',
          });
          d.imageIds.forEach((id) => this.selected.delete(id));
          this.loadImages();
          this.refreshFolderCounts();
        },
        error: (err) => this.dialogError(err, 'Could not move the images.'),
      });
    } else if (d.kind === 'confirm') {
      this.dialog = { ...d, busy: true };
      d.action();
    }
  }

  closeDialog(): void {
    this.dialog = { kind: 'none' };
  }

  private setDialogError(error: string): void {
    const d = this.dialog as any;
    if (d.kind !== 'none') this.dialog = { ...d, error, busy: false };
  }

  private dialogError(err: any, fallback: string): void {
    const d = this.dialog as any;
    if (d.kind === 'confirm') {
      this.closeDialog();
      this.fail(err, fallback);
    } else {
      this.setDialogError(this.message(err, fallback));
    }
  }

  @HostListener('document:keydown', ['$event'])
  onKey(event: KeyboardEvent): void {
    if (this.dialog.kind === 'none') return;
    if (event.key === 'Escape') this.closeDialog();
    if (this.dialog.kind === 'preview') {
      if (event.key === 'ArrowRight') this.stepPreview(1);
      if (event.key === 'ArrowLeft') this.stepPreview(-1);
    }
  }

  // ── Helpers ────────────────────────────────────────────────
  /** Re-read folder counts (images, shares) without changing what's open. */
  private refreshFolderCounts(): void {
    this.api
      .getFolders({ search: this.folderSearch.trim(), scope: this.folderScope, sortBy: 'name', order: 'ASC' })
      .subscribe({
        next: ({ folders }) => {
          this.folders = folders;
          if (this.selectedFolder) {
            this.selectedFolder = folders.find((f) => f.id === this.selectedFolder!.id) || this.selectedFolder;
          }
        },
      });
  }

  private message(err: any, fallback: string): string {
    return err?.graphQLErrors?.[0]?.message || (err?.networkError ? 'Server unavailable, try again.' : '') || fallback;
  }

  private fail(err: any, fallback: string): void {
    this.toast.show(this.message(err, fallback), { class: 'bg-danger' });
  }

  trackById = (_: number, item: { id: string }) => item.id;
}
