import { Component } from '@angular/core';
import { ListState } from '../shared/list-state';
import { PageHeader } from '../shared/page-header';
import { Panel } from '../shared/panel';

@Component({
  imports: [ListState, PageHeader, Panel],
  template: `
    <app-page-header heading="My interns" intro="Interns appear here when the Internship Office assigns them to you." />
    <app-panel [flush]="true"><app-list-state [empty]="true" emptyText="No interns are assigned to you yet." /></app-panel>
  `
})
export class FacultyDashboard {}
