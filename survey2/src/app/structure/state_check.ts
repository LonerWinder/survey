import { duration } from "./survey_structure";
export function state_check(times: duration, archive: boolean): string {
  const date = new Date();
  const start = new Date(times.start_time);
  const end = new Date(times.end_time);
  if (archive) {
    return '已封存';
  }
  if (date < start) {
    return '未開始';
  }
  else if (date > end) {
    return '已結束';
  }
  return '進行中';
}
