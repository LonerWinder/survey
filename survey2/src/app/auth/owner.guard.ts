import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, catchError, of } from 'rxjs';
import { AuthService } from './auth.service';
import { SurveyService } from '../services/survey.service';

/**
 * 只有問卷建立者才能進入 edit/:id（以及它底下的 write）、preview/:id、stats/:id。
 * 不是自己的問卷、問卷不存在、或讀取失敗 → 導到死亡畫面（/die/edit、/die/preview、/die/stats）。
 *
 * 注意：這只是「前端擋畫面」，使用者還是可以直接打 API。
 * 真正的權限檢查一定要在後端做（PUT / DELETE / 題目相關 API 都要檢查是不是建立者）。
 */
export const ownerGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const surveyService = inject(SurveyService);
  const router = inject(Router);

  // 被擋下時顯示死亡畫面，死因 = 被擋下的頁面：'preview/:id' → /die/preview
  const reason = route.routeConfig?.path?.split('/')[0] ?? 'edit';
  const diePage = router.createUrlTree(['/die', reason]);

  const me = auth.currentUser();
  const id = Number(route.paramMap.get('id'));
  if (!me || !Number.isInteger(id) || id <= 0) return diePage;

  return surveyService.getById(id).pipe(
    map(s => (s.survey_builder === me ? true : diePage)),
    catchError(() => of(diePage))
  );
};
