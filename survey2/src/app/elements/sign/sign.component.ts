import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-sign',
  imports: [],
  templateUrl: './sign.component.html',
  styleUrl: './sign.component.scss'
})
export class SignComponent {
  @Input() now: number = 0;
  @Output() nowChange = new EventEmitter<number>();
  @Input() page: number = 0;
  @Input() text: string = '';

  page_routers: string[] = ['all', 'mine', 'archive']

  constructor(private router: Router) { }                   //注入 router

  change_page() {
    this.nowChange.emit(this.page);
    this.router.navigate(['/' + this.page_routers[this.page]]);
  }
}
