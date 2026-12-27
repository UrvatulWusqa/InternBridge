import { Component, ElementRef, OnDestroy, afterRenderEffect, computed, inject, input, signal, viewChild } from '@angular/core';
import { ArcElement, BarController, BarElement, CategoryScale, Chart, ChartConfiguration, DoughnutController, LinearScale, Plugin, Tooltip } from 'chart.js';

Chart.register(ArcElement, BarController, BarElement, CategoryScale, DoughnutController, LinearScale, Tooltip); // Only the parts that are used.

/** `color` is the name of a CSS variable. Only the doughnut needs one for each part. */
export interface Count { label: string; count: number; color?: string }

const FONT = { family: 'Figtree', size: 15 };

/** Writes the count at the end of each bar. */
const countLabels = (color: string): Plugin<'bar'> => ({
  id: 'countLabels',
  afterDatasetsDraw(chart) {
    const { ctx, data, options } = chart;
    const across = options.indexAxis === 'y';
    ctx.save();
    ctx.font = `700 15px ${FONT.family}`;
    ctx.fillStyle = color;
    ctx.textAlign = across ? 'left' : 'center';
    ctx.textBaseline = across ? 'middle' : 'bottom';
    chart.getDatasetMeta(0).data.forEach((bar, i) => ctx.fillText(String(data.datasets[0].data[i]), bar.x + (across ? 8 : 0), bar.y - (across ? 0 : 6)));
    ctx.restore();
  }
});

/** Counts as columns, bars or a doughnut. Columns become bars on a narrow screen. Screen readers get the same numbers as a list. */
@Component({
  selector: 'app-count-chart',
  template: `
    <div class="wrap" [class.round]="kind() === 'doughnut'">
      <div class="box" [style.height.px]="height()">
        <canvas #canvas aria-hidden="true"></canvas>
        @if (kind() === 'doughnut') { <div class="middle" aria-hidden="true"><span class="count">{{ total() }}</span><span class="small">in total</span></div> }
      </div>
      <ul [class.hidden]="kind() !== 'doughnut'" [attr.aria-label]="label()">
        @for (item of items(); track item.label) {
          <li>@if (item.color) { <span class="key" [style.background]="'var(' + item.color + ')'"></span> }<span class="name">{{ item.label }}</span> <strong>{{ item.count }}</strong></li>
        }
      </ul>
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .box { position: relative; min-width: 0; }
    .round { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 20px 32px; }
    .round .box { width: 200px; }
    .middle { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; pointer-events: none; }
    ul { list-style: none; margin: 0; padding: 0; flex: 1 1 150px; max-width: 260px; display: grid; gap: 12px; }
    li { display: flex; align-items: center; gap: 10px; }
    .key { width: 12px; height: 12px; border-radius: 3px; flex: none; }
    .name { flex: 1; }
    .hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  `
})
export class CountChart implements OnDestroy {
  readonly items = input.required<Count[]>();
  readonly label = input.required<string>();
  readonly kind = input.required<'columns' | 'bars' | 'doughnut'>();
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly narrow = signal(false);
  protected readonly total = computed(() => this.items().reduce((sum, item) => sum + item.count, 0));
  private readonly across = computed(() => this.kind() === 'bars' || this.narrow());
  protected readonly height = computed(() => (this.kind() === 'doughnut' ? 200 : this.across() ? this.items().length * 54 : 280));
  private readonly observer = new ResizeObserver(([{ contentRect }]) => this.narrow.set(contentRect.width > 0 && contentRect.width < 620));
  private chart?: Chart;

  constructor() {
    this.observer.observe(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement);
    // After the page has the new height, because the chart takes its size from the box around it.
    afterRenderEffect(() => {
      const canvas = this.canvas().nativeElement;
      const config = this.kind() === 'doughnut' ? this.doughnut() : this.bars();
      this.chart?.destroy();
      this.chart = new Chart(canvas, config as ChartConfiguration);
    });
  }

  ngOnDestroy(): void { this.observer.disconnect(); this.chart?.destroy(); }

  private color(name: string): string { return getComputedStyle(this.canvas().nativeElement).getPropertyValue(name).trim(); }

  /** What every kind has in common. Pointing at a part shows its share. */
  private common() {
    return {
      maintainAspectRatio: false,
      animation: false as const, // Nothing is empty for a moment after a resize or while printing.
      plugins: { tooltip: { backgroundColor: this.color('--text'), titleFont: FONT, bodyFont: FONT, padding: 10, displayColors: false,
        callbacks: {
          title: ([item]: { dataIndex: number }[]) => this.items()[item.dataIndex].label,
          label: ({ dataIndex }: { dataIndex: number }) => {
            const { count } = this.items()[dataIndex];
            return `${count} of ${this.total()} (${Math.round((count / (this.total() || 1)) * 100)}%)`;
          }
        } } }
    };
  }

  private bars(): ChartConfiguration<'bar', number[], string | string[]> {
    const across = this.across();
    const items = this.items();
    const text = this.color('--text');
    const none = { grid: { display: false }, border: { display: false } };
    const values = { display: false, beginAtZero: true, suggestedMax: 1 };
    return {
      type: 'bar',
      data: {
        labels: items.map(({ label }) => (across ? label : label.split(' '))), // One word on each line below a column.
        datasets: [{ data: items.map((item) => item.count), backgroundColor: this.color('--primary'), hoverBackgroundColor: this.color('--primary-hover'),
          borderRadius: 4, barThickness: across ? 14 : 24 }]
      },
      options: {
        ...this.common(),
        indexAxis: across ? 'y' : 'x',
        interaction: { mode: 'index', axis: across ? 'y' : 'x', intersect: false }, // The whole row or column reacts.
        layout: { padding: across ? { right: 36 } : { top: 26 } },
        scales: across
          ? { x: values, y: { ...none, ticks: { mirror: true, padding: 0, labelOffset: -20, autoSkip: false, color: text, font: FONT } } }
          : { y: values, x: { grid: { display: false }, border: { color: this.color('--line') }, ticks: { autoSkip: false, maxRotation: 0, color: text, font: FONT } } }
      },
      plugins: [countLabels(text)]
    };
  }

  private doughnut(): ChartConfiguration<'doughnut', number[], string> {
    const items = this.items();
    return {
      type: 'doughnut',
      data: {
        labels: items.map((item) => item.label),
        // The white line between the parts keeps them apart without relying on colour.
        datasets: [{ data: items.map((item) => item.count), backgroundColor: items.map((item) => this.color(item.color ?? '--primary')), borderColor: '#fff', borderWidth: 2 }]
      },
      options: { ...this.common(), cutout: '70%' }
    };
  }
}
