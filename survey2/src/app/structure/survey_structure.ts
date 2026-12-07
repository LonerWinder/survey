export interface Survey {
  survey_name: string;
  survey_id: number;
  survey_builder: string;
  Survey_icon: number;
  survey_time: duration;
  survey_point: boolean;
  survey_blocks: block[];
  survey_archive: boolean;
}

export interface duration {
  start_time: string;
  end_time: string;
}

export interface block {
  /** 這一題的永久 id，新增題目時產生一次，之後不會再變。
   *  回覆（Response）用這個 id 對應題目，不再用它在 survey_blocks 陣列中的位置（index），
   *  這樣問卷擁有者事後調整題目順序、插入或刪除題目，都不會讓已經送出的舊回覆對錯題目。
   *  舊資料（在這個欄位存在之前建立的問卷）沒有這個值時，會由 ensureSurveyIds() 自動補上。 */
  block_id: number;
  block_type: string;
  block_title: string;
  block_subtitle?: string;
  /** 是否必填。非必填的題目不能計分；說明欄（text）一律 false */
  block_required?: boolean;
  block_questions?: question;
}

export interface question {
  question_choice?: choice;
  question_essay?: number;
}

export interface choice {
  choice_single: boolean;
  choice_choices: ChoiceOption[];
  /** 正確答案（計分問卷用），跟 choice_choices 目前的順序一一對應，由問卷擁有者編輯題目時即時維護 */
  choice_answer?: boolean[];
  choice_point?: number;
}

/** 一個選擇題選項：text 是顯示文字，id 是永久 id（新增選項時產生一次，之後不再變） */
export interface ChoiceOption {
  id: number;
  text: string;
  /** 是否為正確答案（計分用）。只有問卷擁有者拿得到，填答者拿到的是 undefined */
  answer?: boolean;
}
