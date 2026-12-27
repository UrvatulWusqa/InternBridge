import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormKey, Internship } from '../core/models';
import { Panel } from '../shared/panel';

const BEFORE_START = ['Pending approval', 'Awaiting supervisor', 'Awaiting agreement'];
const STARTED = ['Active', 'Documents due', 'Under evaluation', 'Passed', 'Failed'];
export const hasStarted = (internship: Internship | null): boolean => STARTED.includes(internship?.status ?? '');
/** After the start, a missing form can still be added but not replaced. */
export const canUploadForm = (internship: Internship | null, key: FormKey): boolean =>
  !!internship && (BEFORE_START.includes(internship.status) || (['Active', 'Documents due'].includes(internship.status) && !internship.forms?.[key]));

/** Shown on the pages for logs, documents and the result before the internship has started. */
@Component({
  selector: 'app-no-work',
  imports: [RouterLink, Panel],
  template: `<app-panel><p>{{ text() }} <a routerLink="/student/internship"><strong>See your internship</strong></a></p></app-panel>`
})
export class NoWork { readonly text = input('This opens when your internship starts.'); }
