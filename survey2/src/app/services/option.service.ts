import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { ChoiceOption } from '../structure/survey_structure';

/** 後端 OptionController.OptionResponse */
export interface OptionResponse {
  id: number;
  order: number;
  text: string;
  /** 是否為正確答案。只有問卷擁有者拿得到，其他人是 null */
  answer: boolean | null;
}

function toOption(r: OptionResponse): ChoiceOption {
  const o: ChoiceOption = { id: r.id, text: r.text };
  if (r.answer !== null && r.answer !== undefined) {
    o.answer = r.answer;
  }
  return o;
}

@Injectable({ providedIn: 'root' })
export class OptionService {
  private http = inject(HttpClient);
  private readonly apiUrl =
    `${window.location.protocol}//${window.location.hostname}:8080/survey`;

  private url(surveyId: number, blockId: number) {
    return `${this.apiUrl}/${surveyId}/block/${blockId}/option`;
  }

  getByBlock(surveyId: number, blockId: number): Observable<ChoiceOption[]> {
    return this.http
      .get<OptionResponse[]>(this.url(surveyId, blockId), { withCredentials: true })
      .pipe(map(list => list.map(toOption)));
  }

  /** answer：是否為正確答案。單選題設為 true 時，後端會把同一題其他選項改成 false */
  create(surveyId: number, blockId: number, text: string, answer = false): Observable<ChoiceOption> {
    return this.http
      .post<OptionResponse>(this.url(surveyId, blockId), { text, answer }, { withCredentials: true })
      .pipe(map(toOption));
  }

  update(surveyId: number, blockId: number, id: number, text: string, answer?: boolean): Observable<ChoiceOption> {
    return this.http
      .put<OptionResponse>(`${this.url(surveyId, blockId)}/${id}`, { text, answer }, { withCredentials: true })
      .pipe(map(toOption));
  }

  delete(surveyId: number, blockId: number, id: number): Observable<void> {
    return this.http
      .delete<void>(`${this.url(surveyId, blockId)}/${id}`, { withCredentials: true });
  }

  reorder(surveyId: number, blockId: number, ids: number[]): Observable<ChoiceOption[]> {
    return this.http
      .put<OptionResponse[]>(`${this.url(surveyId, blockId)}/order`, { ids }, { withCredentials: true })
      .pipe(map(list => list.map(toOption)));
  }
}
