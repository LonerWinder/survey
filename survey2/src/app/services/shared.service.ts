import { Injectable, signal } from '@angular/core';
import { Survey } from '../structure/survey_structure';

@Injectable({
  providedIn: 'root'
})
export class SharedService {
  visible = signal(false);
  /** 是否正在顯示「新增問卷」的表單（由畫面右下角的 + 按鈕觸發） */
  creating = signal(false);

  /** 目前正在填寫的問卷（點擊表單卡片開啟填寫視窗時帶進來） */
  activeSurvey = signal<Survey | null>(null);

  /** 開啟「填寫問卷」視窗，並把被點擊的那份問卷資料一起帶給 survey-fill */
  open(survey: Survey) {
    this.activeSurvey.set(survey);
    this.visible.set(true);
    // 背景鎖定改由 BookComponent 的 lockScroll() 處理
  }

  close() {
    this.visible.set(false);
    this.activeSurvey.set(null);
  }

  open_create() {
    this.creating.set(true);
  }

  close_create() {
    this.creating.set(false);
  }

  constructor() { }
}
