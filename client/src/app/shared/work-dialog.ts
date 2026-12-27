import { Component, Injectable, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogModule } from '@angular/material/dialog';
import { WeeklyLog, WorkDocument } from '../core/models';
import { WorkContent } from './work-content';
import { titleOf } from './work';

@Component({
  imports: [MatDialogModule, WorkContent],
  template: `
    <div class="dialog">
      <h2 mat-dialog-title>{{ title }}</h2>
      <app-work-content [item]="item" />
      <div class="row"><button class="btn btn-outline" type="button" mat-dialog-close>Close</button></div>
    </div>
  `,
  // Only the content scrolls, so the title and the Close button always stay on the screen.
  styles: `.dialog { max-height: 94dvh; } .dialog > * { flex-shrink: 0; } app-work-content { flex: 0 1 auto !important; min-height: 0; overflow-y: auto; }`
})
export class WorkDialog {
  protected readonly item = inject<WeeklyLog | WorkDocument>(MAT_DIALOG_DATA);
  protected readonly title = titleOf(this.item);
}

/** Opens a log or document for reading. */
@Injectable({ providedIn: 'root' })
export class WorkViewer {
  private readonly dialogs = inject(MatDialog);
  open(item: WeeklyLog | WorkDocument): void { this.dialogs.open(WorkDialog, { data: item, width: item.file ? '900px' : '680px', maxWidth: '94vw', autoFocus: 'first-heading' }); }
}
