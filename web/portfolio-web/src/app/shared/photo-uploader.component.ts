import { Component, inject, input, output, signal } from '@angular/core';
import { finalize } from 'rxjs';
import { ApiService } from '../core/api.service';
import { errMsg } from '../core/models';
import { ToastService } from '../core/toast.service';
import { IconComponent } from './icon.component';
import { imageToBlob } from './image-utils';

/** Profile photo picker: resizes in the browser, uploads straight to the configured storage, and reports the new link. */
@Component({
  selector: 'app-photo-uploader', standalone: true, imports: [IconComponent],
  template: `
  <div class="uploader">
    @if (url()) { <img class="avatar xl" [src]="url()" alt="Profile photo"> } @else { <span class="avatar xl empty"><app-icon name="user" /></span> }
    <div class="uploader-actions">
      <label class="btn ghost sm" style="cursor:pointer">
        <app-icon name="plus" />{{ busy() ? 'Uploading…' : url() ? 'Change photo' : 'Upload photo' }}
        <input type="file" accept="image/*" hidden (change)="pick($event)" [disabled]="busy() || disabled()">
      </label>
      @if (url() && !busy()) { <button type="button" class="btn ghost sm" (click)="remove()" [disabled]="disabled()"><app-icon name="trash" />Remove</button> }
    </div>
  </div>`,
})
export class PhotoUploaderComponent {
  url = input('');
  disabled = input(false);
  changed = output<string>();
  private api = inject(ApiService); private toast = inject(ToastService);
  busy = signal(false);

  async pick(ev: Event) {
    const input = ev.target as HTMLInputElement; const file = input.files?.[0]; input.value = '';
    if (!file) return;
    let blob: Blob;
    try { blob = await imageToBlob(file); } catch (e) { this.toast.error('Photo not used', (e as Error).message); return; }
    this.busy.set(true);
    this.api.uploadPhoto(blob).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: r => { this.toast.success('Photo updated', 'Your new photo is live on your page.'); this.changed.emit(r.url); },
      error: e => this.toast.error('Photo upload failed', errMsg(e, 'Please try again.')) });
  }
  remove() {
    this.busy.set(true);
    this.api.deletePhoto().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => { this.toast.success('Photo removed'); this.changed.emit(''); },
      error: e => this.toast.error('Could not remove the photo', errMsg(e, 'Please try again.')) });
  }
}
