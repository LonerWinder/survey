import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Survey } from '../structure/survey_structure';
import { Observable, map } from 'rxjs';

export interface SurveyResponse {
  id: number;
  name: string;
  builderId: number;
  builderName: string;
  start: string;
  end: string;
  point: boolean;
  archive: boolean;
  icon: number;
}

export interface CreateSurveyRequest {
  name: string;
  start: string;   // 格式 "2026-10-20T09:00"
  end: string;
  point: boolean;
  icon: number;
  archive: boolean;
}

function toSurvey(r: SurveyResponse): Survey {
  return {
    survey_id: r.id,
    survey_name: r.name,
    survey_builder: r.builderName,
    Survey_icon: r.icon,
    survey_time: {
      start_time: r.start,
      end_time: r.end
    },
    survey_point: r.point,
    survey_archive: r.archive,
    survey_blocks: []
  }
}

@Injectable({
  providedIn: 'root'
})
export class SurveyService {
  private http = inject(HttpClient);
  private readonly apiUrl =
    `${window.location.protocol}//${window.location.hostname}:8080/survey`;

  getArchive(): Observable<Survey[]> {
    return this.http
      .get<SurveyResponse[]>(`${this.apiUrl}/archive`, { withCredentials: true })
      .pipe(map(list => list.map(toSurvey)));
  }

  getMine(): Observable<Survey[]> {
    return this.http
      .get<SurveyResponse[]>(`${this.apiUrl}/mine`, { withCredentials: true })
      .pipe(map(list => list.map(toSurvey)));
  }
  getAll(): Observable<Survey[]> {
    return this.http
      .get<SurveyResponse[]>(`${this.apiUrl}/all`, { withCredentials: true })
      .pipe(map(list => list.map(toSurvey)));
  }

  create(req: CreateSurveyRequest): Observable<Survey> {
    return this.http
      .post<SurveyResponse>(this.apiUrl, req, { withCredentials: true })
      .pipe(map(toSurvey));   // 單筆就直接轉
  }

  getById(id: number): Observable<Survey> {
    return this.http
      .get<SurveyResponse>(`${this.apiUrl}/${id}`, { withCredentials: true })
      .pipe(map(toSurvey));
  }

  update(id: number, req: CreateSurveyRequest): Observable<Survey> {
    return this.http
      .put<SurveyResponse>(`${this.apiUrl}/${id}`, req, { withCredentials: true })
      .pipe(map(toSurvey));
  }

  /** DELETE /survey/{id}：刪除問卷，連同題目、選項、所有填答紀錄 */
  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`, { withCredentials: true });
  }

  readonly changed = signal(0);
  notifyChanged() { this.changed.update(n => n + 1); }
  constructor() { }
}
