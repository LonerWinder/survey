import { Component } from '@angular/core';
import { Routes } from '@angular/router';
import { AllComponent } from './components/all/all.component';
import { MineComponent } from './components/mine/mine.component';
import { ArchiveComponent } from './components/archive/archive.component';
import { BuildComponent } from './components/build/build.component';
import { WriteComponent } from './components/write/write.component';
import { EditComponent } from './components/edit/edit.component';
import { StatsComponent } from './components/stats/stats.component';
import { PreviewComponent } from './preview/preview.component';
import { ownerGuard } from './auth/owner.guard';
import { DieComponent } from './components/die/die.component';

export const routes: Routes = [
  {
    path: '',
    redirectTo: 'all',
    pathMatch: 'full'
  },
  {
    path: 'all', component: AllComponent,
    children: [
      { path: 'build', component: BuildComponent },
      {
        path: 'edit/:id', component: EditComponent, canActivate: [ownerGuard],
        children: [{ path: 'write', component: WriteComponent }]
      },
      { path: 'stats/:id', component: StatsComponent, canActivate: [ownerGuard] },
      { path: 'preview/:id', component: PreviewComponent, canActivate: [ownerGuard] },
    ]
  },
  {
    path: 'mine', component: MineComponent,
    children: [
      { path: 'build', component: BuildComponent },
      {
        path: 'edit/:id', component: EditComponent, canActivate: [ownerGuard],
        children: [{ path: 'write', component: WriteComponent }]
      },
      { path: 'stats/:id', component: StatsComponent, canActivate: [ownerGuard] },
      { path: 'preview/:id', component: PreviewComponent, canActivate: [ownerGuard] },
    ]
  },
  {
    path: 'archive', component: ArchiveComponent,
    children: [
      { path: 'build', component: BuildComponent },
      {
        path: 'edit/:id', component: EditComponent, canActivate: [ownerGuard],
        children: [{ path: 'write', component: WriteComponent }]
      },
      { path: 'stats/:id', component: StatsComponent, canActivate: [ownerGuard] },
      { path: 'preview/:id', component: PreviewComponent, canActivate: [ownerGuard] },
    ]
  },
  // 被 ownerGuard 擋下時的死亡畫面；reason = edit / preview / stats，其他（或沒帶）= 掉到世界外
  { path: 'die', component: DieComponent },
  { path: 'die/:reason', component: DieComponent }
];
