import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { MC_COLORS } from '../../structure/minecraft_color';

@Component({
  selector: 'app-pixel-pie',
  template: `<canvas #canvas class="pie" [width]="size" [height]="size + 2"
               (mousemove)="onMove($event)" (mouseleave)="hover.emit(-1)"></canvas>`,
  styles: [`.pie { width: 16vw; image-rendering: pixelated; }`],
})
export class PieComponent {
  @Input() values: number[] = [];      // 每個選項的票數
  @Input() size = 32;                  // 畫布解析度，越小越「方塊」
  @Output() hover = new EventEmitter<number>();   // 滑鼠指到第幾塊（-1 = 沒有）
  @ViewChild('canvas') canvas!: ElementRef<HTMLCanvasElement>;

  ngAfterViewInit() { this.draw(); }
  ngOnChanges() { if (this.canvas) this.draw(); }

  /** 某個像素屬於第幾個扇形（-1 = 在圓外） */
  private sliceAt(x: number, y: number): number {
    const r = this.size / 2, dx = x + 0.5 - r, dy = y + 0.5 - r;
    if (dx * dx + dy * dy > r * r) return -1;
    const total = this.values.reduce((a, b) => a + b, 0);
    if (total === 0) return -1;
    // 從 12 點鐘方向開始，順時針
    let angle = Math.atan2(dx, -dy);
    if (angle < 0) angle += Math.PI * 2;
    let acc = 0;
    for (let i = 0; i < this.values.length; i++) {
      acc += this.values[i] / total * Math.PI * 2;
      if (angle < acc) return i;
    }
    return this.values.length - 1;
  }

  private draw() {
    const ctx = this.canvas.nativeElement.getContext('2d')!;
    ctx.clearRect(0, 0, this.size, this.size + 2);
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        const i = this.sliceAt(x, y);
        if (i === -1) continue;
        // 立體感：先在下方 2 格畫一層深色
        ctx.fillStyle = '#1D1D21';
        ctx.fillRect(x, y + 2, 1, 1);
        // 外框和分隔線：上下左右任一格屬於不同扇形（或在圓外）就畫深色
        const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([ox, oy]) => this.sliceAt(x + ox, y + oy) !== i);
        // 材質感：用座標算出固定的亮度變化，每次重畫都一樣
        const noise = ((x * 7 + y * 13) % 5 - 2) * 6;
        ctx.fillStyle = edge ? '#1D1D21' : shade(MC_COLORS[i % MC_COLORS.length], noise);
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  onMove(e: MouseEvent) {
    const rect = this.canvas.nativeElement.getBoundingClientRect();
    const x = Math.floor((e.clientX - rect.left) / rect.width * this.size);
    const y = Math.floor((e.clientY - rect.top) / rect.width * this.size);
    this.hover.emit(this.sliceAt(x, y));
  }
}

/** 把 #RRGGBB 的亮度加減 amount */
function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const c = (v: number) => Math.max(0, Math.min(255, v + amount));
  return `rgb(${c(n >> 16)}, ${c((n >> 8) & 255)}, ${c(n & 255)})`;
}
