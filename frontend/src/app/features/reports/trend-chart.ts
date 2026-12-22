import { Component, ElementRef, OnDestroy, effect, input, viewChild } from '@angular/core';
import {
  CategoryScale, Chart, Filler, Legend, LineController, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js';

Chart.register(LineController, LineElement, PointElement, LinearScale, CategoryScale, Tooltip, Legend, Filler);

export interface TrendSeries {
  label: string;
  values: number[];
  color: string;
  dashed?: boolean;
}

/** Line chart of income and expenses over time. One shared y-axis, dinars. */
@Component({
  selector: 'app-trend-chart',
  template: `<div class="wrap"><canvas #canvas [attr.aria-label]="ariaLabel()" role="img"></canvas></div>`,
  styles: `.wrap { position: relative; height: 300px; }`,
})
export class TrendChart implements OnDestroy {
  readonly labels = input.required<string[]>();
  readonly series = input.required<TrendSeries[]>();
  readonly ariaLabel = input('');
  readonly locale = input('en-GB');
  readonly rtl = input(false);
  readonly unit = input('IQD');

  private canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private chart?: Chart;

  constructor() {
    effect(() => this.render());
  }

  ngOnDestroy() {
    this.chart?.destroy();
  }

  private render() {
    const labels = this.labels();
    const series = this.series();
    const fmt = new Intl.NumberFormat(this.locale(), { maximumFractionDigits: 0 });
    const compact = new Intl.NumberFormat(this.locale(), { notation: 'compact', maximumFractionDigits: 1 });
    const unit = this.unit();
    this.chart?.destroy();
    const text = '#5f5d66';
    this.chart = new Chart(this.canvas().nativeElement, {
      type: 'line',
      data: {
        labels,
        datasets: series.map((s) => ({
          label: s.label,
          data: s.values,
          borderColor: s.color,
          backgroundColor: s.color,
          borderWidth: 2,
          borderDash: s.dashed ? [6, 4] : [],
          pointRadius: labels.length > 20 ? 0 : 4,
          pointHoverRadius: 5,
          pointHitRadius: 12,
          tension: 0,
        })),
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { left: 24, right: 24 } },
        interaction: { mode: 'index', intersect: false },
        locale: this.locale(),
        plugins: {
          legend: {
            position: 'top',
            align: 'start',
            rtl: this.rtl(),
            labels: { usePointStyle: true, pointStyle: 'line', color: text, boxWidth: 24 },
          },
          tooltip: {
            rtl: this.rtl(),
            callbacks: { label: (c) => ` ${c.dataset.label}: ${fmt.format(c.parsed.y ?? 0)} ${unit}` },
          },
        },
        scales: {
          x: {
            reverse: this.rtl(),
            grid: { display: false },
            ticks: { color: text, maxRotation: 0, autoSkipPadding: 16 },
            border: { color: '#cac4d0' },
          },
          y: {
            position: this.rtl() ? 'right' : 'left',
            beginAtZero: true,
            grid: { color: '#ece6ee' },
            border: { display: false },
            ticks: { color: text, callback: (v) => compact.format(Number(v)) },
          },
        },
      },
    });
  }
}
