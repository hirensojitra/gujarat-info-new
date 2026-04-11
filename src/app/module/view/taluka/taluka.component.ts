import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  ElementRef,
  OnInit,
  OnDestroy,
} from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { GraphTalukaService } from 'src/app/common/services/graph-taluka.service';
import { District } from 'src/app/graphql/types/village.types';
declare const bootstrap: any;

interface Taluka {
  id: string;
  name: string;
  gu_name: string;
  district?: { id: string };
  selected?: boolean;
}
let seq = 1;
@Component({
  selector: 'app-taluka',
  templateUrl: './taluka.component.html',
  styleUrls: ['./taluka.component.scss'],
})
export class TalukaComponent implements OnInit, AfterViewInit, OnDestroy {
  selectedActiveTalukas: Taluka[] = [];
  selectedDeletedTalukas: Taluka[] = [];
  talukaData: any = {};
  talukas: Taluka[] = [];
  deletedTalukas: Taluka[] = [];
  districts: District[] = [];
  currentForm: FormGroup;
  needUpdate = false;
  talukaModal: any;
  talukaModalElement: any;
  talukaModalOptions = { backdrop: false, keyboard: false };
  talukaModalTitle = 'Add Taluka';
  activeTalukaPagination: any = { page: 1, limit: 10, sortBy: 'name', sortOrder: 'ASC' };
  deletedTalukaPagination: any = { page: 1, limit: 10, sortBy: 'name', sortOrder: 'ASC' };
  totalActiveTalukas = 0;
  totalDeletedTalukas = 0;
  selectedDistrictId: string = '';
  loading = true;
  activeTab: string = 'active';

  constructor(
    private talukaService: GraphTalukaService,
    private fb: FormBuilder,
    private el: ElementRef,
    private cdr: ChangeDetectorRef,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngAfterViewInit(): void {
    this.talukaModalElement =
      this.el.nativeElement.querySelector('#talukaModal');
    this.talukaModal = new bootstrap.Modal(
      this.talukaModalElement,
      this.talukaModalOptions
    );
  }

  ngOnDestroy(): void {
    if (this.talukaModal) this.talukaModal.hide();
  }

  async ngOnInit(): Promise<void> {
    this.initForm();
    
    // Read from route
    const p = this.route.snapshot.queryParams;
    if (p['districtId']) this.selectedDistrictId = p['districtId'];
    if (p['activePage']) this.activeTalukaPagination.page = +p['activePage'];
    if (p['activeLimit']) this.activeTalukaPagination.limit = +p['activeLimit'];
    if (p['activeSortBy']) this.activeTalukaPagination.sortBy = p['activeSortBy'];
    if (p['activeSortOrder']) this.activeTalukaPagination.sortOrder = p['activeSortOrder'];

    if (p['deletedPage']) this.deletedTalukaPagination.page = +p['deletedPage'];
    if (p['deletedLimit']) this.deletedTalukaPagination.limit = +p['deletedLimit'];
    if (p['deletedSortBy']) this.deletedTalukaPagination.sortBy = p['deletedSortBy'];
    if (p['deletedSortOrder']) this.deletedTalukaPagination.sortOrder = p['deletedSortOrder'];
    
    if (p['tab']) this.activeTab = p['tab'];

    if (!this.selectedDistrictId) await this.loadSelectedId();
    await this.loadAllDistricts();
    await this.loadTalukaData();
    this.updateUrl();
    this.loading = false;
  }

  updateUrl(): void {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        districtId: this.selectedDistrictId || null,
        activePage: this.activeTalukaPagination.page,
        activeLimit: this.activeTalukaPagination.limit,
        activeSortBy: this.activeTalukaPagination.sortBy,
        activeSortOrder: this.activeTalukaPagination.sortOrder,
        deletedPage: this.deletedTalukaPagination.page,
        deletedLimit: this.deletedTalukaPagination.limit,
        deletedSortBy: this.deletedTalukaPagination.sortBy,
        deletedSortOrder: this.deletedTalukaPagination.sortOrder,
        tab: this.activeTab
      },
      queryParamsHandling: 'merge'
    });
  }

  setActiveTab(tab: string): void {
    this.activeTab = tab;
    this.updateUrl();
  }

  sortActive(column: string): void {
    if (this.activeTalukaPagination.sortBy === column) {
      this.activeTalukaPagination.sortOrder = this.activeTalukaPagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.activeTalukaPagination.sortBy = column;
      this.activeTalukaPagination.sortOrder = 'ASC';
    }
    this.updateUrl();
    this.loadTalukaData();
  }

  sortDeleted(column: string): void {
    if (this.deletedTalukaPagination.sortBy === column) {
      this.deletedTalukaPagination.sortOrder = this.deletedTalukaPagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.deletedTalukaPagination.sortBy = column;
      this.deletedTalukaPagination.sortOrder = 'ASC';
    }
    this.updateUrl();
    this.loadTalukaData();
  }

  initForm(): void {
    this.currentForm = this.fb.group({
      talukas: this.fb.array([this.createTalukaForm()]),
    });
  }

  createTalukaForm(): FormGroup {
    return this.fb.group({
      id: [''],
      name: ['', Validators.required],
      gu_name: ['', Validators.required],
      district_id: ['', Validators.required],
      is_deleted: [false],
    });
  }

  private buildTalukaForm(t: Taluka): FormGroup {
    return this.fb.group({
      id: [t.id],
      name: [t.name, Validators.required],
      gu_name: [t.gu_name, Validators.required],
      district_id: [
        t.district?.id || this.selectedDistrictId,
        Validators.required,
      ],
    });
  }

  updateSelectedActiveTalukas(): void {
    this.selectedActiveTalukas = this.talukas.filter((t) => t.selected);
  }

  updateSelectedDeletedTalukas(): void {
    this.selectedDeletedTalukas = this.deletedTalukas.filter((t) => t.selected);
  }

  onDistrictChange(): void {
    this.activeTalukaPagination.page = 1;
    this.deletedTalukaPagination.page = 1;
    this.updateUrl();
    this.loadTalukaData();
  }

  async loadSelectedId(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.talukaService.getSelectedDistrictId().subscribe(
        (res) => {
          this.selectedDistrictId = res?.data?.getSelectedDistrictId;
          resolve();
        },
        (err) => reject(err)
      );
    });
  }

  async loadAllDistricts(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.talukaService.getAllDistricts().subscribe(
        (res) => {
          this.districts = res?.data?.getDistricts || [];
          resolve();
        },
        (err) => reject(err)
      );
    });
  }

  loadTalukaData(): void {
    this.loading = true;
    this.talukaService
      .getTalukaStatsAndData(
        this.selectedDistrictId,
        this.activeTalukaPagination,
        this.deletedTalukaPagination
      )
      .subscribe({
        next: (res) => {
          const response = res?.data?.getTalukaStatsByDistrict;
          if (!response) return;

          this.talukaData = response;
          if (!this.selectedDistrictId) this.selectedDistrictId = response.selectedId;
          this.talukas = (response.activeTalukasByDistrictId || []).map(
            (t) => ({ ...t, selected: false })
          );
          this.deletedTalukas = (response.deletedTalukasByDistrictId || []).map(
            (t) => ({ ...t, selected: false })
          );
          this.selectedActiveTalukas = [];
          this.selectedDeletedTalukas = [];
          this.totalActiveTalukas = response.totalActiveTalukasByDistrictId;
          this.totalDeletedTalukas = response.totalDeletedTalukasByDistrictId;
          // Not reassigning this.districts to prevent ngModel select reset

          this.loading = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error(`${seq++} - loadTalukaData error`, err);
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }
  get talukasFormArray(): FormArray {
    return this.currentForm.get('talukas') as FormArray;
  }
  addTaluka(): void {
    this.talukasFormArray.push(this.createTalukaForm());
  }

  removeTaluka(index: number): void {
    if (this.talukasFormArray.length > 1) this.talukasFormArray.removeAt(index);
  }

  saveTaluka(): void {
    if (this.currentForm.invalid) return;
    const talukaData = this.currentForm.value.talukas;
    const request = this.needUpdate
      ? this.talukaService.updateTalukas(talukaData)
      : this.talukaService.createTalukas(talukaData);

    request.subscribe({
      next: () => {
        this.loadTalukaData();
        this.talukaModal.hide();
      },
      error: (err) =>
        console.error(
          this.needUpdate ? 'Update failed:' : 'Create failed:',
          err
        ),
    });
  }

  openTalukaModal(): void {
    this.talukaModalTitle = 'Add New Talukas';
    this.needUpdate = false;
    this.currentForm.setControl(
      'talukas',
      this.fb.array([this.createTalukaForm()])
    );
    this.talukaModal.show();
  }

  editTaluka(taluka: Taluka): void {
    this.needUpdate = true;
    this.talukaModalTitle = 'Edit Taluka';
    this.currentForm.setControl(
      'talukas',
      this.fb.array([this.buildTalukaForm(taluka)])
    );
    this.talukaModal.show();
  }

  editSelectedTalukas(): void {
    const selected = this.getSelectedTalukas(this.talukas);
    if (!selected.length) return;
    this.needUpdate = true;
    this.talukaModalTitle = 'Edit Selected Talukas';
    const formGroups = selected.map((t) => this.buildTalukaForm(t));
    this.currentForm.setControl('talukas', this.fb.array(formGroups));
    this.talukaModal.show();
  }

  deleteTaluka(id: string): void {
    this.talukaService
      .softDeleteTaluka(id)
      .subscribe({ next: () => this.loadTalukaData() });
  }

  restoreTaluka(id: string): void {
    this.talukaService
      .restoreTaluka(id)
      .subscribe({ next: () => this.loadTalukaData() });
  }

  deleteSelectedTalukas(): void {
    const ids = this.getSelectedTalukas(this.talukas).map((t) => t.id);
    if (ids.length) {
      this.talukaService
        .softDeleteTalukas(ids)
        .subscribe({ next: () => this.loadTalukaData() });
    }
  }

  restoreSelectedTalukas(): void {
    const ids = this.getSelectedTalukas(this.deletedTalukas).map((t) => t.id);
    if (ids.length) {
      this.talukaService
        .restoreTalukas(ids)
        .subscribe({ next: () => this.loadTalukaData() });
    }
  }

  getSelectedTalukas(list: Taluka[]): Taluka[] {
    return list.filter((t) => typeof t === 'object' && t.selected);
  }

  changeActivePage(page: number): void {
    if (this.activeTalukaPagination.page !== page) {
      this.activeTalukaPagination.page = page;
      this.updateUrl();
      this.loadTalukaData();
    }
  }

  changeActivePageSize(limit: number): void {
    if (this.activeTalukaPagination.limit !== limit) {
      this.activeTalukaPagination.limit = limit;
      this.activeTalukaPagination.page = 1;
      this.updateUrl();
      this.loadTalukaData();
    }
  }

  changeDeletedPage(page: number): void {
    if (this.deletedTalukaPagination.page !== page) {
      this.deletedTalukaPagination.page = page;
      this.updateUrl();
      this.loadTalukaData();
    }
  }

  changeDeletedPageSize(limit: number): void {
    if (this.deletedTalukaPagination.limit !== limit) {
      this.deletedTalukaPagination.limit = limit;
      this.deletedTalukaPagination.page = 1;
      this.updateUrl();
      this.loadTalukaData();
    }
  }
}
