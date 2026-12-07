import { Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SurveyService } from '../../services/survey.service';
import { SelectorComponent } from '../selector/selector.component';
import { ListComponent } from '../list/list.component';
import { Survey } from '../../structure/survey_structure';

@Component({
  selector: 'app-all',
  imports: [SelectorComponent, ListComponent, RouterOutlet],
  templateUrl: './all.component.html',
  styleUrl: './all.component.scss'
})
export class AllComponent {
  private surveyService = inject(SurveyService);
  surveys: Survey[] = [];
  filtered: Survey[] = [];
  constructor() {
    effect(() => {
      this.surveyService.changed();   // 讀這個 signal，它一變就重跑
      this.surveyService.getAll().subscribe({
        next: list => this.surveys = list,
        error: err => console.error('讀取失敗', err.status),
      });
    });
  }
}
