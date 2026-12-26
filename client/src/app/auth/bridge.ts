import { Component } from '@angular/core';

/** The drawing on the sign-in page. */
@Component({
  selector: 'app-bridge',
  template: `
    <svg viewBox="0 0 400 220" role="img" aria-label="A bridge joining a university building to a company building">
      <g fill="#2C6B78"><rect x="0" y="92" width="62" height="78" /><path d="M-4 92 L31 64 L66 92 Z" /><rect x="338" y="40" width="62" height="130" /></g>
      <g fill="#0E4A57">
        <rect x="10" y="106" width="8" height="64" /><rect x="27" y="106" width="8" height="64" /><rect x="44" y="106" width="8" height="64" />
        <rect x="349" y="54" width="14" height="14" /><rect x="375" y="54" width="14" height="14" /><rect x="349" y="84" width="14" height="14" />
        <rect x="375" y="84" width="14" height="14" /><rect x="349" y="114" width="14" height="14" /><rect x="375" y="114" width="14" height="14" />
      </g>
      <g stroke="#F4B740" stroke-width="2.5" fill="none">
        <path d="M62 166 L130 62 Q200 200 270 62 L338 166" />
        <path d="M96 114 V168 M113 88 V168 M150 98 V168 M170 122 V168 M190 131 V168 M210 131 V168 M230 122 V168 M250 98 V168 M287 88 V168 M304 114 V168" />
      </g>
      <g fill="#FFFFFF"><rect x="126" y="54" width="8" height="150" /><rect x="266" y="54" width="8" height="150" /><rect x="0" y="168" width="400" height="8" /></g>
    </svg>
  `,
  styles: `:host { margin: auto 0; } svg { display: block; width: 100%; height: auto; }`
})
export class Bridge {}
