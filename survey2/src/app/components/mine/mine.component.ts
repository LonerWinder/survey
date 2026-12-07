import { Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { SurveyService } from '../../services/survey.service';
import { SelectorComponent } from '../selector/selector.component';
import { ListComponent } from '../list/list.component';
import { Survey } from '../../structure/survey_structure';

@Component({
  selector: 'app-mine',
  imports: [SelectorComponent, ListComponent, RouterOutlet],
  templateUrl: './mine.component.html',
  styleUrl: './mine.component.scss'
})
export class MineComponent {
  private surveyService = inject(SurveyService);
  surveys: Survey[] = [];
  filtered: Survey[] = [];   // selector 篩選後的結果，給 list 顯示
  constructor() {
    effect(() => {
      this.surveyService.changed();   // 讀這個 signal，它一變就重跑
      this.surveyService.getMine().subscribe({
        next: list => this.surveys = list,
        error: err => console.error('讀取失敗', err.status),
      });
    });
  }
}
