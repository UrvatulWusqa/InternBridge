import { Component, ElementRef, OnDestroy, effect, input, viewChild } from '@angular/core';
import { BarController, BarElement, CategoryScale, Chart, LinearScale } from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale); // Only the parts for bar charts.

export interface Bar { label: string; count: number }

/** Horizontal bars with the name above each bar and the count on the right. Screen readers get the same numbers as a list. */
@Component({
  selector: 'app-bar-chart',
  template: `
    <div class="box" [style.height.px]="bars().length * 52"><canvas #canvas aria-hidden="true"></canvas></div>
    <ul class="hidden" [attr.aria-label]="label()">@for (bar of bars(); track bar.label) { <li>{{ bar.label }}: {{ bar.count }}</li> }</ul>
  `,
  styles: `
    .box { position: relative; }
    .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  `
})
export class BarChart implements OnDestroy {
  readonly bars = input.required<Bar[]>();
  readonly label = input.required<string>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart;

  constructor() {
    effect(() => {
      const bars = this.bars();
      const canvas = this.canvas().nativeElement;
      const color = (name: string) => getComputedStyle(canvas).getPropertyValue(name).trim();
      const max = Math.max(...bars.map((bar) => bar.count));
      const shape = { grouped: false, borderRadius: 3, barThickness: 8 };
      // Drawn inside the chart, above the bar.
      const ticks = { mirror: true, padding: 0, labelOffset: -18, color: color('--text'), autoSkip: false };
      const line = { grid: { display: false }, border: { display: false } };
      this.chart?.destroy();
      this.chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels: bars.map((bar) => bar.label),
          datasets: [
            { data: bars.map((bar) => bar.count), backgroundColor: color('--primary'), ...shape },
            // The grey track behind each bar.
            { data: bars.map(() => max), backgroundColor: color('--line'), ...shape }
          ]
        },
        options: {
          indexAxis: 'y', maintainAspectRatio: false, animation: false, events: [],
          scales: {
            x: { display: false, beginAtZero: true, max },
            y: { ...line, ticks: { ...ticks, font: { family: 'Figtree', size: 15 } } },
            counts: { type: 'category', axis: 'y', position: 'right', labels: bars.map((bar) => String(bar.count)), offset: true, ...line,
              ticks: { ...ticks, font: { family: 'Figtree', size: 15, weight: 'bold' } } }
          }
        }
      });
    });
  }

  ngOnDestroy(): void { this.chart?.destroy(); }
}
