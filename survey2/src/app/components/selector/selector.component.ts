import { Component, Input, Output, EventEmitter, OnChanges, OnInit, SimpleChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonComponent } from '../../elements/button/button.component';
import { Survey } from '../../structure/survey_structure';
import { state_check } from '../../structure/state_check';

@Component({
  selector: 'app-selector',
  imports: [FormsModule, ButtonComponent],
  templateUrl: './selector.component.html',
  styleUrl: './selector.component.scss'
})
export class SelectorComponent {
  @Input() survey_data: Survey[] = []; // 接收問卷陣列
  @Output() dataEvent = new EventEmitter<Survey[]>();


  search_bys: string[] = ['標題', '編號'];
  sort_bys: string[] = ['表單名稱', '表單編號', '開始時間', '結束時間'];
  directions: string[] = ['正序', '反序'];
  states: string[] = ['不篩選', '未開始', '進行中', '已結束'];
  points: string[] = ['全部', '問卷', '計分'];
  search_by: number = 0;
  sort_by: number = 0;
  direction: number = 0;
  state: number = 0;
  point: number = 0;

  direction_url: string = 'direction_up'

  input: string = '';

  //origin挑出要被篩選的到waits
  //waits再用搜尋及排列進admitted

  origin: Survey[] = this.survey_data;
  waits: Survey[] = [];
  admitted: Survey[] = [];

  ngOnInit(): void {
    this.Trinity();
    this.origin = this.survey_data;
  }

  // survey_data 是非同步（打 API）拿到的，第一次 ngOnInit 執行時資料通常還沒回來，
  // 所以要在資料真正變動時（HTTP 回應回來、reference 換新陣列）重新跑一次篩選/排序邏輯，
  // 不然畫面會一直卡在剛建立元件當下那個空陣列的結果。
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['survey_data']) {
      this.origin = this.survey_data;
      this.Trinity();
    }
  }

  change_search_by() {
    this.search_by = (this.search_by + 1) % 2;
    this.Trinity();
  }
  change_sort() {
    this.sort_by = (this.sort_by + 1) % 4;
    this.Trinity();
  }
  change_direction() {
    this.direction = (this.direction + 1) % 2;
    this.Trinity();
  }
  change_state() {
    this.state = (this.state + 1) % 4;
    this.Trinity();
  }
  change_point() {
    this.point = (this.point + 1) % 3;
    this.Trinity();
  }

  select() {//負責建構 waits
    this.waits = [];
    if (this.state == 0 && this.point == 0) { //沒有任何篩選
      this.waits = this.survey_data;
    }
    else { //有篩選的話
      for (let i = 0; i < this.survey_data.length; i++) {
        //只有篩選狀態
        if (this.point == 0 && state_check(this.survey_data[i].survey_time, this.survey_data[i].survey_archive) == this.states[this.state]) {
          this.waits.push(this.survey_data[i]);
        }//只有篩選計分
        else if (this.state == 0 && !this.survey_data[i].survey_point == Boolean(this.point % 2)) {
          this.waits.push(this.survey_data[i]);
        }//兩者都有篩選
        else if ((!this.survey_data[i].survey_point == Boolean(this.point % 2)) && (state_check(this.survey_data[i].survey_time, this.survey_data[i].survey_archive) == this.states[this.state])) {
          this.waits.push(this.survey_data[i]);
        }
      }
    }
    //到這裡waits 建構完成
  }

  search() {
    this.admitted = [];
    for (const survey of this.waits) {
      const target = this.search_by === 0
        ? survey.survey_name
        : String(survey.survey_id);
      if (target.indexOf(this.input) !== -1) {
        this.admitted.push(survey);
      }
    }
  }
  Sort() {
    switch (this.sort_by) {
      case 0: {
        this.admitted.sort((a, b) => a.survey_name.localeCompare(b.survey_name));
        break;
      }
      case 1: {
        this.admitted.sort((a, b) => a.survey_id - b.survey_id);
        break;
      }
      case 2: {
        this.admitted.sort((a, b) => a.survey_time.start_time.localeCompare(b.survey_time.start_time));
        break;
      }
      case 3: {
        this.admitted.sort((a, b) => a.survey_time.end_time.localeCompare(b.survey_time.end_time));
        break;
      }
      default: {
        ;
      }
    }
    if (this.direction == 1) {
      this.admitted.reverse();
    }
  }
  Trinity() {
    this.select();
    this.search();
    this.Sort();
    this.dataEvent.emit(this.admitted);
  }
  Twin_tower(event: Event) {
    let keyword = (event.target as HTMLInputElement).value;
    this.search();
    this.Sort();
    this.dataEvent.emit(this.admitted);
  }
}
