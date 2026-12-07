import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, throwError } from 'rxjs';
import { block } from '../structure/survey_structure';

/** 後端 BlockController.BlockResponse */
export interface BlockResponse {
  id: number;
  order: number;
  type: string;      // SINGLE | MULTIPLE | ESSAY
  title: string;
  subtitle: string | null;
  point: number | null;
  required: boolean | null;
}

/** 後端 BlockController.CreateBlockRequest（新增、修改共用） */
export interface CreateBlockRequest {
  type: string;
  title: string;
  subtitle: string;
  point: number;     // 後端規定一定要傳，且不能小於 0
  required: boolean; // 是否必填；非必填的題目後端會把分數存成 0
}

/** 還沒有 id 的題目草稿（新增時用）。已存在的 block 也可以直接傳進來 */
export type BlockDraft = Omit<block, 'block_id'>;

// 前端題型 → 後端題型（後端目前只接受這四種）
const TO_BACKEND: Record<string, string> = {
  single_choice: 'SINGLE',
  multiple_choice: 'MULTIPLE',
  essay: 'ESSAY',
  text: 'TEXT',        // 說明欄：只有標題、副標題，不需要作答
};

// 後端題型 → 前端題型
const TO_FRONTEND: Record<string, string> = {
  SINGLE: 'single_choice',
  MULTIPLE: 'multiple_choice',
  ESSAY: 'essay',
  TEXT: 'text',
};

/** 後端格式 → 前端 block。選項要另外用 OptionService.getByBlock() 讀取，這裡先給空陣列 */
function toBlock(r: BlockResponse): block {
  const type = TO_FRONTEND[r.type] ?? r.type;
  const b: block = {
    block_id: r.id,
    block_type: type,
    block_title: r.title,
    block_subtitle: r.subtitle ?? '',
    block_required: r.required ?? true,
  };
  if (type === 'single_choice' || type === 'multiple_choice') {
    b.block_questions = {
      question_choice: {
        choice_single: type === 'single_choice',
        choice_choices: [],
        choice_answer: [],
        choice_point: r.point ?? 0,
      },
    };
  } else if (type === 'essay') {
    b.block_questions = { question_essay: 0 };
  }
  return b;
}

/** 前端 block → 後端 request。不合法時回傳錯誤訊息字串，不用等後端回 400 */
function toRequest(b: BlockDraft): CreateBlockRequest | string {
  const type = TO_BACKEND[b.block_type];
  if (!type) {
    return `後端尚未支援題型：${b.block_type}`;
  }
  const title = (b.block_title ?? '').trim();
  if (!title || title.length > 50) {
    return '題目標題需為 1~50 字';
  }
  const required = b.block_type === 'text' ? false : (b.block_required ?? true);
  const point = b.block_questions?.question_choice?.choice_point ?? 0;
  if (!Number.isInteger(point) || point < 0) {
    return '分數需為 0 以上的整數';
  }
  // 只有必填的選擇題可以計分
  const scorable = required && (type === 'SINGLE' || type === 'MULTIPLE');
  return { type, title, subtitle: b.block_subtitle ?? '', point: scorable ? point : 0, required };
}

/** 和 HttpErrorResponse 同樣的形狀，元件裡可以統一用 err.status / err.error?.message 處理 */
function badRequest(message: string) {
  return throwError(() => ({ status: 400, error: { message } }));
}

@Injectable({ providedIn: 'root' })
export class BlockService {
  private http = inject(HttpClient);
  private readonly apiUrl =
    `${window.location.protocol}//${window.location.hostname}:8080/survey`;

  private url(surveyId: number) {
    return `${this.apiUrl}/${surveyId}/block`;
  }

  /** GET /survey/{surveyId}/block：後端已經依 order 排好 */
  getBySurvey(surveyId: number): Observable<block[]> {
    return this.http
      .get<BlockResponse[]>(this.url(surveyId), { withCredentials: true })
      .pipe(map(list => list.map(toBlock)));
  }

  /** POST /survey/{surveyId}/block：新增一題，後端會把它排在最後，回傳含 block_id 的題目 */
  create(surveyId: number, b: BlockDraft): Observable<block> {
    const req = toRequest(b);
    if (typeof req === 'string') {
      return badRequest(req);
    }
    return this.http
      .post<BlockResponse>(this.url(surveyId), req, { withCredentials: true })
      .pipe(map(toBlock));
  }

  /** PUT /survey/{surveyId}/block/{blockId}：修改題目（題型、標題、副標題、分數） */
  update(surveyId: number, blockId: number, b: BlockDraft): Observable<block> {
    const req = toRequest(b);
    if (typeof req === 'string') {
      return badRequest(req);
    }
    return this.http
      .put<BlockResponse>(`${this.url(surveyId)}/${blockId}`, req, { withCredentials: true })
      .pipe(map(toBlock));
  }

  /** DELETE /survey/{surveyId}/block/{blockId}：後端會一併刪除選項，並把剩下的題目重新編號 */
  delete(surveyId: number, blockId: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url(surveyId)}/${blockId}`, { withCredentials: true });
  }

  /** PUT /survey/{surveyId}/block/order：送出排好的 id 順序，必須剛好是這份問卷的全部題目 */
  reorder(surveyId: number, ids: number[]): Observable<block[]> {
    return this.http
      .put<BlockResponse[]>(`${this.url(surveyId)}/order`, { ids }, { withCredentials: true })
      .pipe(map(list => list.map(toBlock)));
  }

  /** 前端題型後端是否支援，可以用來隱藏「新增說明頁」之類的按鈕 */
  isSupported(blockType: string): boolean {
    return blockType in TO_BACKEND;
  }
}
