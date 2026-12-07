import { ServerComponent } from "../../elements/server/server.component";
import { Component, input } from '@angular/core';
import { Input } from "@angular/core";
import { Survey } from "../../structure/survey_structure";

@Component({
  selector: 'app-list',
  imports: [ServerComponent],
  templateUrl: './list.component.html',
  styleUrl: './list.component.scss'
})
export class ListComponent {
  @Input() surveys_data: Survey[] = [];
}
