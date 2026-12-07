import { DestroyRef, inject } from '@angular/core';

/** 目前有幾個覆蓋層開著（例如 write 上面又疊了 question），全部關掉才解除鎖定 */
let lockCount = 0;

/**
 * 鎖住背景捲動：元件出現時鎖住，元件被銷毀時自動解開。
 * 在覆蓋元件裡當成欄位呼叫即可：
 *   private scrollLock = lockScroll();
 */
export function lockScroll(): void {
  const destroyRef = inject(DestroyRef);
  lockCount++;
  document.body.style.overflow = 'hidden';
  destroyRef.onDestroy(() => {
    lockCount = Math.max(0, lockCount - 1);
    if (lockCount === 0) {
      document.body.style.overflow = '';
    }
  });
}
