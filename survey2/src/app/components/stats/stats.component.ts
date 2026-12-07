import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonComponent } from '../../elements/button/button.component';
import { DropdownComponent, DropdownOption } from '../../elements/dropdown/dropdown.component';
import { PieComponent } from '../../elements/pie/pie.component';
import { TooltipComponent } from '../../elements/tooltip/tooltip.component';
import { MC_COLORS } from '../../structure/minecraft_color';
import {
  ResponseService, StatsAnswer, StatsBlock, StatsRespondent, SurveyStats
} from '../../services/response.service';
import { lockScroll } from '../../services/scroll-lock';

/** 資料顯示方式：每個人 / 圓餅 / 純數字 */
export type StatsMode = 'people' | 'pie' | 'number';

/** 每種題型可以選的顯示方式（第一個是預設值） */
const MODES: Record<string, StatsMode[]> = {
  SINGLE: ['pie', 'people', 'number'],
  MULTIPLE: ['number', 'people'],
  ESSAY: ['people'],
};

const MODE_NAMES: Record<StatsMode, string> = {
  people: '名單',
  pie: '圓餅',
  number: '票數',
};

/**
 * 顯示方式按鈕的總寬度要和選人下拉選單一樣（vw），
 * 不管這題有幾顆按鈕，加起來都是這個寬度。
 * 要和 stats.component.scss 的 .person_dropdown 寬度、.modes 的 gap 一致
 */
const TOOLBAR_WIDTH = 23;
const MODE_GAP = 0.3;
/** app-button 左右兩端圖片的寬度（2.5vw × 2） */
const BUTTON_CAPS = 5;

/** 分數分布的區間：0–20%、20–40%…80–100% */
const BIN_COUNT = 5;

@Component({
  selector: 'app-stats',
  imports: [ButtonComponent, DropdownComponent, FormsModule, PieComponent, TooltipComponent],
  templateUrl: './stats.component.html',
  styleUrl: './stats.component.scss'
})
export class StatsComponent {
  /** 這個覆蓋層開著時，背景不能捲動 */
  private scrollLock = lockScroll();

  private responseService = inject(ResponseService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly colors = MC_COLORS;
  readonly modeNames = MODE_NAMES;

  surveyId = 0;
  loading = true;
  error_message = '';

  stats: SurveyStats | null = null;
  /** 要顯示的題目（說明欄不用統計，跳過） */
  questions: StatsBlock[] = [];

  /** 第 1 頁是作答狀況，第 2 頁開始每頁一題 */
  now_page = 1;

  /** 上方下拉選單：null = 全部，否則只看這個人（responseId）的回答 */
  selected: number | null = null;
  /** 下拉選單的選項：全部 + 每個填答者（名字、填寫時間、分數） */
  personOptions: DropdownOption<number | null>[] = [];

  /** 每種題型各自記住上次選的顯示方式，互不影響 */
  modeByType: Record<string, StatsMode> = {
    SINGLE: MODES['SINGLE'][0],
    MULTIPLE: MODES['MULTIPLE'][0],
    ESSAY: MODES['ESSAY'][0],
  };

  /** 圓餅圖要隱藏的選項 id，key = blockId */
  hiddenOptions: Record<number, number[]> = {};
  /** 圓餅圖的數值（隱藏的選項給 0，這樣顏色不會跑掉）；換頁、勾選時才重算，避免每次變更偵測都重畫 */
  pieValues: number[] = [];
  /** 滑鼠指到圓餅的第幾塊（-1 = 沒有） */
  hoverIndex = -1;

  // 第一頁用：平均分、分數分布
  averageScore: number | null = null;
  bins: { label: string; count: number }[] = [];

  private respondentById = new Map<number, StatsRespondent>();
  /** blockId → responseId → 作答 */
  private answerMap = new Map<number, Map<number, StatsAnswer>>();

  // 捲動提示：內容超出可視範圍、且還沒捲到底時，顯示「還可以往下捲」（同 question 元件）
  @ViewChild('scrollContent') scrollContentRef?: ElementRef<HTMLDivElement>;
  can_scroll_down = false;

  // tooltip
  tooltipX = 0;
  tooltipY = 0;

  ngOnInit() {
    this.surveyId = Number(this.route.snapshot.paramMap.get('id'));
    this.responseService.getStats(this.surveyId).subscribe({
      next: s => {
        this.setup(s);
        this.loading = false;
        this.afterContentChange(true);
      },
      error: err => {
        this.loading = false;
        this.error_message =
          err.status === 403 ? '只能查看自己問卷的結果' :
            err.status === 404 ? '問卷不存在' :
              err.status === 401 ? '登入已過期，請重新登入' :
                err.status === 0 ? '連不到伺服器，請確認後端是否已啟動' :
                  err.error?.message ?? '讀取結果失敗，請稍後再試';
      }
    });
  }

  private setup(s: SurveyStats) {
    this.stats = s;
    this.questions = s.blocks.filter(b => b.type in MODES);
    this.personOptions = [
      { value: null, label: '全部', info: `${s.responseCount} 人` },
      ...s.respondents.map(r => ({
        value: r.responseId,
        label: r.userName,
        info: this.formatTime(r.time) + (s.point ? `・${r.score ?? 0} 分` : ''),
      })),
    ];
    this.respondentById = new Map(s.respondents.map(r => [r.responseId, r]));
    this.answerMap = new Map(this.questions.map(b => [b.blockId, new Map(b.answers.map(a => [a.responseId, a]))]));

    // 平均分、分數分布（只有計分問卷）
    const scores = s.respondents.map(r => r.score ?? 0);
    if (s.point && scores.length > 0) {
      this.averageScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    }
    if (s.point && s.total) {
      const total = s.total;
      this.bins = Array.from({ length: BIN_COUNT }, (_, i) => ({
        label: `${i * 100 / BIN_COUNT}–${(i + 1) * 100 / BIN_COUNT}%`,
        count: 0,
      }));
      for (const score of scores) {
        // 100% 歸在最後一格
        const i = Math.min(BIN_COUNT - 1, Math.floor(score / total * BIN_COUNT));
        this.bins[Math.max(0, i)].count++;
      }
    }
    this.refreshPie();
  }

  // ===== 翻頁 =====

  get page_count(): number {
    return this.questions.length + 1;
  }

  /** 目前這頁的題目；第 1 頁（作答狀況）是 undefined */
  get current(): StatsBlock | undefined {
    return this.now_page > 1 ? this.questions[this.now_page - 2] : undefined;
  }

  goPage(page: number) {
    this.now_page = Math.max(1, Math.min(this.page_count, page));
    this.hoverIndex = -1;
    this.refreshPie();
    this.afterContentChange(true);
  }

  // ===== 顯示方式 =====

  modesOf(b: StatsBlock): StatsMode[] {
    return MODES[b.type] ?? [];
  }

  modeOf(b: StatsBlock): StatsMode {
    return this.modeByType[b.type];
  }

  /** 按鈕中間段的寬度：(總寬 - 間距) ÷ 按鈕數 - 左右兩端 */
  modeWidth(b: StatsBlock): string {
    const n = this.modesOf(b).length;
    return ((TOOLBAR_WIDTH - (n - 1) * MODE_GAP) / n - BUTTON_CAPS).toFixed(3);
  }

  setMode(b: StatsBlock, mode: StatsMode) {
    this.modeByType[b.type] = mode;
    this.hoverIndex = -1;
    this.refreshPie();
    this.afterContentChange(true);
  }

  // ===== 選人 =====

  selectPerson(responseId: number | null) {
    this.selected = responseId;
    this.hoverIndex = -1;
    this.afterContentChange(true);
  }

  get selectedRespondent(): StatsRespondent | undefined {
    return this.selected === null ? undefined : this.respondentById.get(this.selected);
  }

  // ===== 統計 =====

  answerOf(b: StatsBlock, responseId: number): StatsAnswer | undefined {
    return this.answerMap.get(b.blockId)?.get(responseId);
  }

  /** 某個選項被選了幾次 */
  countOf(b: StatsBlock, optionId: number): number {
    return b.answers.filter(a => a.optionIds?.includes(optionId)).length;
  }

  /** 選這個選項的人數 ÷ 這題作答人數 */
  percentOf(b: StatsBlock, optionId: number): string {
    const n = b.answers.length;
    return n === 0 ? '0' : this.fmt(this.countOf(b, optionId) / n * 100);
  }

  /** 答對率 = 平均得分 ÷ 配分 */
  correctRate(b: StatsBlock): string {
    if (!b.point || b.answers.length === 0) return '0';
    const sum = b.answers.reduce((acc, a) => acc + (a.score ?? 0), 0);
    return this.fmt(sum / b.answers.length / b.point * 100);
  }

  /** 選擇題的回答：把選到的選項文字串起來 */
  choiceText(b: StatsBlock, a: StatsAnswer): string {
    return b.options
      .filter(o => a.optionIds?.includes(o.optionId))
      .map(o => o.text)
      .join('、');
  }

  isPicked(a: StatsAnswer | undefined, optionId: number): boolean {
    return !!a?.optionIds?.includes(optionId);
  }

  /** 得分的顏色：滿分綠、0 分紅、部分給分維持原色 */
  scoreClass(b: StatsBlock, a: StatsAnswer | undefined): string {
    const score = a?.score ?? 0;
    if (b.point && score >= b.point) return 'full';
    if (score <= 0) return 'zero';
    return '';
  }

  /** 分數分布的長條寬度（%），以最多人的區間為 100% */
  binWidth(count: number): number {
    const max = Math.max(...this.bins.map(b => b.count), 1);
    return count / max * 100;
  }

  // ===== 圓餅 =====

  isHidden(b: StatsBlock, optionId: number): boolean {
    return (this.hiddenOptions[b.blockId] ?? []).includes(optionId);
  }

  toggleOption(b: StatsBlock, optionId: number) {
    const hidden = this.hiddenOptions[b.blockId] ?? [];
    this.hiddenOptions[b.blockId] = hidden.includes(optionId)
      ? hidden.filter(id => id !== optionId)
      : [...hidden, optionId];
    this.refreshPie();
    this.afterContentChange(false);
  }

  private refreshPie() {
    const b = this.current;
    this.pieValues = b
      ? b.options.map(o => this.isHidden(b, o.optionId) ? 0 : this.countOf(b, o.optionId))
      : [];
  }

  get pieEmpty(): boolean {
    return this.pieValues.every(v => v === 0);
  }

  onPieHover(i: number) {
    this.hoverIndex = i;
  }

  onMouseMove(event: MouseEvent): void {
    this.tooltipX = ((event.clientX + 16) / window.innerWidth) * 100;
    this.tooltipY = ((event.clientY + 16) / window.innerHeight) * 100;
  }

  // ===== 捲動提示 =====

  @HostListener('window:resize')
  onWindowResize(): void {
    this.checkScrollable();
  }

  onContentScroll(): void {
    this.checkScrollable();
  }

  /** 內容換了之後（翻頁、換顯示方式、選人…）：等畫面更新完再量高度；toTop = 是否捲回最上面 */
  private afterContentChange(toTop: boolean): void {
    setTimeout(() => {
      if (toTop) {
        this.scrollContentRef?.nativeElement.scrollTo({ top: 0 });
      }
      this.checkScrollable();
    });
  }

  private checkScrollable(): void {
    const el = this.scrollContentRef?.nativeElement;
    if (!el) {
      return;
    }
    const hasOverflow = el.scrollHeight - el.clientHeight > 2;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 2;
    this.can_scroll_down = hasOverflow && !nearBottom;
  }

  // ===== 其他 =====

  /** "2026-10-21T16:45:00" → "10/21 16:45" */
  formatTime(t: string): string {
    const d = new Date(t);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  /** 最多一位小數，整數不顯示 .0 */
  fmt(v: number): string {
    return String(Math.round(v * 10) / 10);
  }

  /** 返回編輯頁：/all/stats/3 → /all/edit/3 */
  back() {
    this.router.navigate(['edit', this.surveyId], { relativeTo: this.route.parent });
  }
}
