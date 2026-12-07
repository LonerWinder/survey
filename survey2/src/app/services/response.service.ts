import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

/** 一題的作答：選擇題用 optionIds，問答題用 text */
export interface AnswerItem {
  blockId: number;
  optionIds?: number[];
  text?: string;
}

/** 後端 ResponseService.Result */
export interface ResponseResult {
  /** 是否已經填寫過 */
  answered: boolean;
  /** 填寫時間，例如 "2026-10-21T16:45:00" */
  time: string | null;
  /** 得分；不計分的問卷是 null */
  score: number | null;
  /** 總分；不計分的問卷是 null */
  total: number | null;
}

// ===== 統計（後端 ResponseService.Stats，只有問卷建立者拿得到） =====

/** 填答者 */
export interface StatsRespondent {
  responseId: number;
  userName: string;
  /** 填寫時間，例如 "2026-10-21T16:45:00" */
  time: string;
  /** 得分；不計分的問卷是 null */
  score: number | null;
}

/** 選項；answer = 是否為正確答案 */
export interface StatsOption {
  optionId: number;
  text: string;
  answer: boolean;
}

/** 某個人在某一題的作答 */
export interface StatsAnswer {
  responseId: number;
  /** 選擇題勾選的選項 id；問答題是 null */
  optionIds: number[] | null;
  /** 問答題的回答；選擇題是 null */
  text: string | null;
  /** 這題的得分；只有會計分的題目才有值 */
  score: number | null;
}

/** 一題的統計資料（type 是後端題型：SINGLE | MULTIPLE | ESSAY | TEXT） */
export interface StatsBlock {
  blockId: number;
  type: string;
  title: string;
  subtitle: string | null;
  /** 配分 */
  point: number | null;
  /** 這題會不會計分（決定要不要顯示答對率） */
  scorable: boolean;
  options: StatsOption[];
  answers: StatsAnswer[];
}

export interface SurveyStats {
  surveyName: string;
  responseCount: number;
  /** 是否為計分問卷 */
  point: boolean;
  /** 總分；不計分的問卷是 null */
  total: number | null;
  respondents: StatsRespondent[];
  blocks: StatsBlock[];
}

/** 問答題最多幾個字（和後端 ResponseService.ESSAY_MAX_LENGTH 一致） */
export const ESSAY_MAX_LENGTH = 500;

@Injectable({ providedIn: 'root' })
export class ResponseService {
  private http = inject(HttpClient);
  private readonly apiUrl =
    `${window.location.protocol}//${window.location.hostname}:8080/survey`;

  private url(surveyId: number) {
    return `${this.apiUrl}/${surveyId}/response/me`;
  }

  /** GET /survey/{surveyId}/response/me：自己填過了沒，填過的話包含得分 */
  getMine(surveyId: number): Observable<ResponseResult> {
    return this.http.get<ResponseResult>(this.url(surveyId), { withCredentials: true });
  }

  /** POST /survey/{surveyId}/response/me：送出作答，每人只能一次（重複送出回 409） */
  submit(surveyId: number, answers: AnswerItem[]): Observable<ResponseResult> {
    return this.http.post<ResponseResult>(this.url(surveyId), { answers }, { withCredentials: true });
  }

  /** GET /survey/{surveyId}/response/stats：整份問卷的作答統計（只有問卷建立者能看，其他人回 403） */
  getStats(surveyId: number): Observable<SurveyStats> {
    return this.http.get<SurveyStats>(`${this.apiUrl}/${surveyId}/response/stats`, { withCredentials: true });
  }
}
