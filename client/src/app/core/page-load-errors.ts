import { inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { NavigationError } from '@angular/router';

// Chrome and Edge, Firefox, and Safari each use their own words.
const NOT_LOADED = /dynamically imported module|Importing a module script failed/i;
const KEY = 'internbridge.reloadedAt';

/**
 * Every screen is a separate file, and its name changes with each new version of the site.
 * A tab that was open during an update asks for a file that is gone, so the page has to load again.
 */
export function onNavigationError({ error, url }: NavigationError): void {
  if (!NOT_LOADED.test(String(error?.message))) return;
  const messages = inject(MatSnackBar);
  const tell = (text: string) => messages.open(text, 'Close', { duration: 10_000 });
  // Without a connection, loading again would replace the app with the error page of the browser.
  fetch('/api/health', { cache: 'no-store' }).then((reply) => {
    if (!reply.ok) throw new Error('The server is not ready');
    // Once is enough. If it did not help, loading again and again would not help either.
    if (Date.now() - Number(sessionStorage.getItem(KEY)) < 30_000) return void tell('This page could not be opened. Please try again in a minute.');
    sessionStorage.setItem(KEY, String(Date.now()));
    location.assign(url);
  }).catch(() => tell('The server cannot be reached. Check your connection and try again.'));
}
