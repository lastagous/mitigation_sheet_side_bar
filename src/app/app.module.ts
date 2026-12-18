import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { FormsModule } from '@angular/forms';

import { BlockUIModule } from 'primeng/blockui';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ScrollPanelModule } from 'primeng/scrollpanel';
import { PanelModule } from 'primeng/panel';
import { DividerModule } from 'primeng/divider';
import { ButtonModule } from 'primeng/button';
import { RippleModule } from 'primeng/ripple';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

import { AppComponent } from './app.component';
import { JobStore } from './store/job.store';
import { SelectJobComponent } from './component/select-job/select-job.component';
import { GasStore } from './store/gas.store';
import { HideAaComponent } from './component/hide-aa/hide-aa.component';
import { GenerateSheetComponent } from './component/generate-sheet/generate-sheet.component';
import { OtherSheetsComponent } from './component/other-sheets/other-sheets.component';
import { ViewChecksComponent } from './component/view-checks/view-checks.component';
import { InfoTipComponent } from './component/info-tip/info-tip.component';
import { StreamOverlayComponent } from './component/stream-overlay/stream-overlay.component';

@NgModule({
  declarations: [
    AppComponent,
    HideAaComponent,
    SelectJobComponent,
    GenerateSheetComponent,
    OtherSheetsComponent,
    ViewChecksComponent,
    InfoTipComponent,
    StreamOverlayComponent,
  ],
  imports: [
    BlockUIModule,
    BrowserModule,
    BrowserAnimationsModule,
    ButtonModule,
    CheckboxModule,
    CommonModule,
    DividerModule,
    FormsModule,
    PanelModule,
    ProgressSpinnerModule,
    RippleModule,
    SelectButtonModule,
    ScrollPanelModule,
    ToastModule,
  ],
  providers: [GasStore, JobStore, MessageService],
  bootstrap: [AppComponent],
})
export class AppModule {}
