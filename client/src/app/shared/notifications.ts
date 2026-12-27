import { DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { ExtrasService } from '../core/extras.service';
import { NotificationItem } from '../core/models';
import { ListState } from './list-state';
import { Loader } from './loader';
import { PageHeader } from './page-header';
import { Panel } from './panel';
import { StatusBadge } from './status-badge';

@Component({
  imports: [DatePipe, ListState, PageHeader, Panel, StatusBadge],
  template: `
    <app-page-header heading="Notifications" [intro]="extras.unread() ? extras.unread() + ' unread' : 'You have read everything.'">
      @if (extras.unread()) { <button class="btn btn-outline" type="button" (click)="readAll()">Mark all as read</button> }
    </app-page-header>
    <app-panel [flush]="true">
      <app-list-state [loading]="!list.value() && list.loading()" [error]="list.error()" [empty]="!list.value()?.items?.length" emptyText="No notifications yet." (retry)="list.load()" />
      @if (list.value()?.items?.length) {
        <table class="table">
          <thead><tr><th>Message</th><th style="width: 24%">When</th><th style="width: 12%"></th></tr></thead>
          <tbody>
            @for (n of list.value()!.items; track n.id) {
              <tr>
                <td><button class="link" [style.font-weight]="n.read ? 400 : 600" [class.old]="n.outdated" type="button" (click)="open(n)">{{ n.message }}</button></td>
                <td data-label="When">{{ n.createdAt | date: 'd MMM y, h:mm a' }}</td>
                <td>@if (n.outdated) { <app-status-badge [status]="n.outdated" tone="neutral" /> } @else if (!n.read) { <app-status-badge status="New" tone="info" /> }</td>
              </tr>
            }
          </tbody>
        </table>
      }
    </app-panel>
  `
})
export class NotificationsPage implements OnInit {
  protected readonly extras = inject(ExtrasService);
  private readonly router = inject(Router);
  protected readonly list = new Loader(() => this.extras.notifications());

  ngOnInit(): void { this.list.load(); }

  protected open(notification: NotificationItem): void {
    if (!notification.read) this.extras.markRead(notification.id).subscribe({ error: () => {} });
    this.router.navigateByUrl(notification.link);
  }

  protected readAll(): void {
    this.extras.markAllRead().subscribe({ next: (list) => this.list.value.set(list), error: () => {} });
  }
}
