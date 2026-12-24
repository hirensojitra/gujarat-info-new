import { AfterViewInit, Component, ElementRef, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { District } from 'src/app/common/interfaces/commonInterfaces';
import { GraphDistrictService } from 'src/app/common/services/graph-district.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { ActivatedRoute, Router } from '@angular/router';

declare const bootstrap: any;
let seq = 1;

@Component({
  selector: 'app-district',
  templateUrl: './district.component.html',
  styleUrls: ['./district.component.scss'],
})
export class DistrictComponent implements OnInit, AfterViewInit, OnDestroy {
  /** True while the lists load; the page shows a loading layer instead of an empty table. */
  loading = true;
  // state properties
  districtData = {
    getDistrictStats: {
      activeDistrictLength: 0,
      deletedDistrictLength: 0,
      districtLength: 0,
    },
    getDeletedDistricts: [],
    getDistricts: [],
  };

  districts: District[] = [];
  deletedDistricts: District[] = [];
  currentForm: FormGroup;
  needUpdate = false;
  deletedDistrictCount = 0;

  districtModal: any;
  districtModalElement: any;
  districtModalOptions: any;
  districtModalTitle = 'Add District';

  activeDistrictPagination = {
    page: 1,
    limit: 10,
    sortBy: 'name',
    sortOrder: 'ASC',
    search: '',
  };
  deletedDistrictPagination = {
    page: 1,
    limit: 10,
    sortBy: 'name',
    sortOrder: 'ASC',
    search: '',
  };
  totalActiveDistricts = 0;
  totalDeletedDistricts = 0;

  selectedActiveDistricts: string[] = [];
  selectedDeletedDistricts: string[] = [];

  activeSearchSubject = new Subject<string>();
  deletedSearchSubject = new Subject<string>();

  activeTab: string = 'active';

  constructor(
    private districtService: GraphDistrictService,
    private fb: FormBuilder,
    private el: ElementRef,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngAfterViewInit(): void {
    console.log('ngAfterViewInit', seq++);
    this.districtModalElement =
      this.el.nativeElement.querySelector('#districtModal');
    this.districtModalOptions = { backdrop: false, keyboard: false };
    this.districtModal = new bootstrap.Modal(
      this.districtModalElement,
      this.districtModalOptions
    );
  }

  ngOnInit(): void {
    console.log('ngOnInit', seq++);
    
    // Read query params for initial state
    const p = this.route.snapshot.queryParams;
    if (p['activePage']) this.activeDistrictPagination.page = +p['activePage'];
    if (p['activeLimit']) this.activeDistrictPagination.limit = +p['activeLimit'];
    if (p['activeSortBy']) this.activeDistrictPagination.sortBy = p['activeSortBy'];
    if (p['activeSortOrder']) this.activeDistrictPagination.sortOrder = p['activeSortOrder'];
    if (p['activeSearch']) this.activeDistrictPagination.search = p['activeSearch'];

    if (p['deletedPage']) this.deletedDistrictPagination.page = +p['deletedPage'];
    if (p['deletedLimit']) this.deletedDistrictPagination.limit = +p['deletedLimit'];
    if (p['deletedSortBy']) this.deletedDistrictPagination.sortBy = p['deletedSortBy'];
    if (p['deletedSortOrder']) this.deletedDistrictPagination.sortOrder = p['deletedSortOrder'];
    if (p['deletedSearch']) this.deletedDistrictPagination.search = p['deletedSearch'];

    if (p['tab']) this.activeTab = p['tab'];

    this.activeSearchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(value => {
      this.activeDistrictPagination.search = value;
      this.activeDistrictPagination.page = 1;
      this.updateUrl();
      this.districtService.getDistricts(this.activeDistrictPagination).subscribe(res => {
        this.districts = res.data.getDistricts;
        // Optionally fetch stats again if filtering affects total count,
        // but currently getDistricts doesn't return count.
        // We will call loadDistrictData to properly update the counts on search.
        this.loadDistrictData();
      });
    });

    this.deletedSearchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(value => {
      this.deletedDistrictPagination.search = value;
      this.deletedDistrictPagination.page = 1;
      this.updateUrl();
      this.districtService.getDeletedDistricts(this.deletedDistrictPagination).subscribe(res => {
        this.deletedDistricts = res.data.getDeletedDistricts;
        this.loadDistrictData();
      });
    });

    this.loadDistrictData();
    this.initForm();
  }

  ngOnDestroy(): void {
    this.activeSearchSubject.complete();
    this.deletedSearchSubject.complete();
  }

  updateUrl() {
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        activePage: this.activeDistrictPagination.page,
        activeLimit: this.activeDistrictPagination.limit,
        activeSortBy: this.activeDistrictPagination.sortBy,
        activeSortOrder: this.activeDistrictPagination.sortOrder,
        activeSearch: this.activeDistrictPagination.search || null,
        deletedPage: this.deletedDistrictPagination.page,
        deletedLimit: this.deletedDistrictPagination.limit,
        deletedSortBy: this.deletedDistrictPagination.sortBy,
        deletedSortOrder: this.deletedDistrictPagination.sortOrder,
        deletedSearch: this.deletedDistrictPagination.search || null,
        tab: this.activeTab
      },
      queryParamsHandling: 'merge'
    });
  }

  setActiveTab(tab: string) {
    this.activeTab = tab;
    this.updateUrl();
  }

  onActiveSearch(event: any) {
    this.activeSearchSubject.next(event.target.value);
  }

  onDeletedSearch(event: any) {
    this.deletedSearchSubject.next(event.target.value);
  }

  sortActive(column: string) {
    if (this.activeDistrictPagination.sortBy === column) {
      this.activeDistrictPagination.sortOrder = this.activeDistrictPagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.activeDistrictPagination.sortBy = column;
      this.activeDistrictPagination.sortOrder = 'ASC';
    }
    this.updateUrl();
    this.loadDistrictData();
  }

  sortDeleted(column: string) {
    if (this.deletedDistrictPagination.sortBy === column) {
      this.deletedDistrictPagination.sortOrder = this.deletedDistrictPagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.deletedDistrictPagination.sortBy = column;
      this.deletedDistrictPagination.sortOrder = 'ASC';
    }
    this.updateUrl();
    this.loadDistrictData();
  }

  updateSelectedActiveDistricts() {
    console.log('updateSelectedActiveDistricts', seq++);
    this.selectedActiveDistricts = this.districts
      .filter((d) => d.selected)
      .map((d) => d.id);
  }

  updateSelectedDeletedDistricts() {
    console.log('updateSelectedDeletedDistricts', seq++);
    this.selectedDeletedDistricts = this.deletedDistricts
      .filter((d) => d.selected)
      .map((d) => d.id);
  }

  loadDistrictData() {
    console.log('loadDistrictData', seq++);
    this.loading = true;
    this.districtService
      .getDistrictStatsAndData(
        this.activeDistrictPagination,
        this.deletedDistrictPagination
      )
      .subscribe({
        next: (data) => {
          this.loading = false;
          this.districtData = data.data;
          this.districts = this.districtData.getDistricts;
          this.deletedDistricts = this.districtData.getDeletedDistricts;
          this.totalActiveDistricts =
            this.districtData.getDistrictStats.activeDistrictLength;
          this.totalDeletedDistricts =
            this.districtData.getDistrictStats.deletedDistrictLength;
        },
        error: (error) => {
          this.loading = false;
          console.error('Error fetching district data:', error);
        },
      });
  }

  initForm() {
    console.log('initForm', seq++);
    this.currentForm = this.fb.group({
      districts: this.fb.array([this.createDistrictForm()]),
    });
  }

  createDistrictForm(): FormGroup {
    console.log('createDistrictForm', seq++);
    return this.fb.group({
      name: ['', Validators.required],
      gu_name: ['', Validators.required]
    });
  }

  get districtsFormArray(): FormArray {
    return this.currentForm.get('districts') as FormArray;
  }

  addDistrict() {
    console.log('addDistrict', seq++);
    this.districtsFormArray.push(this.createDistrictForm());
  }

  removeDistrict(index: number) {
    console.log('removeDistrict', seq++);
    const districtToRemove = this.districtsFormArray.at(index).value;
    const districtId = districtToRemove.id;
    const district = this.districts.find((d) => d.id === districtId);
    if (district) district.selected = false;
    if (this.districtsFormArray.length > 1)
      this.districtsFormArray.removeAt(index);
  }

  saveDistrict() {
    console.log('saveDistrict', seq++);
    if (this.currentForm.invalid) return;
    const districtData = this.currentForm.value.districts;

    if (this.needUpdate) {
      this.districtService.updateDistricts(districtData).subscribe({
        next: (data) => {
          const updatedDistricts = data.data.updateDistricts;
          updatedDistricts.forEach((updatedDistrict) => {
            const index = this.districts.findIndex(
              (d) => d.id === updatedDistrict.id
            );
            if (index !== -1) {
              const updated = { ...this.districts[index], ...updatedDistrict };
              this.districts[index] = updated;
            }
          });
          this.districtModal.hide();
        },
        error: (err) => console.error('Update error:', err),
      });
    } else {
      this.districtService.createDistricts(districtData).subscribe({
        next: () => {
          this.loadDistrictData();
          this.districtModal.hide();
        },
        error: (err) => console.error('Create error:', err),
      });
    }
  }

  openDistrictModal() {
    console.log('openDistrictModal', seq++);
    this.districtModalTitle = 'Add New Districts';
    this.needUpdate = false;
    const formArray = this.districtsFormArray;
    formArray.clear();
    this.addDistrict();
    this.districtModal.show();
  }

  openMultipleEditModal(districts: District[]) {
    console.log('openMultipleEditModal', seq++);
    this.districtModalTitle = 'Edit Multiple Districts';
    this.needUpdate = true;
    const formArray = this.districtsFormArray;
    formArray.clear();
    districts.forEach((district) => {
      formArray.push(
        this.fb.group({
          id: [district.id],
          name: [district.name, Validators.required],
          gu_name: [district.gu_name, Validators.required],
          is_deleted: [district.is_deleted],
        })
      );
    });
    this.districtModal.show();
  }

  deleteSelectedDistricts() {
    console.log('deleteSelectedDistricts', seq++);
    const selectedIds = this.getSelectedDistricts(this.districts);
    if (selectedIds.length) {
      this.districtService
        .softDeleteDistricts(selectedIds)
        .subscribe(() => this.loadDistrictData());
    }
  }

  restoreSelectedDistricts() {
    console.log('restoreSelectedDistricts', seq++);
    const selectedIds = this.getSelectedDistricts(this.deletedDistricts);
    if (selectedIds.length) {
      this.districtService
        .restoreDistricts(selectedIds)
        .subscribe(() => this.loadDistrictData());
    }
  }

  editSelectedDistricts() {
    console.log('editSelectedDistricts', seq++);
    const selectedIds = this.getSelectedDistricts(this.districts);
    if (!selectedIds.length) return;
    const selected = this.districts.filter((d) => selectedIds.includes(d.id));
    this.openMultipleEditModal(selected);
  }

  getSelectedDistricts(districts: District[]): string[] {
    console.log('getSelectedDistricts', seq++);
    return districts.filter((d) => d.selected).map((d) => d.id);
  }

  toggleDistrictSelection(d: District) {
    console.log('toggleDistrictSelection', seq++);
    d.selected = !d.selected;
  }

  editDistrict(d: District) {
    console.log('editDistrict', seq++);
    this.districtModalTitle = 'Update District';
    this.needUpdate = true;
    const formArray = this.districtsFormArray;
    formArray.clear();
    formArray.push(
      this.fb.group({
        id: [d.id],
        name: [d.name, Validators.required],
        gu_name: [d.gu_name, Validators.required],
        is_deleted: [d.is_deleted],
      })
    );
    this.districtModal.show();
  }

  deleteDistrict(id: string) {
    console.log('deleteDistrict', seq++);
    this.districtService
      .softDeleteDistrict(id)
      .subscribe(() => this.loadDistrictData());
  }

  restoreDistrict(id: string) {
    console.log('restoreDistrict', seq++);
    this.districtService
      .restoreDistrict(id)
      .subscribe(() => this.loadDistrictData());
  }

  changeActivePage(page: number) {
    console.log('changeActivePage', seq++);
    if (this.activeDistrictPagination.page === page) return;
    this.activeDistrictPagination.page = page;
    this.updateUrl();
    this.districtService
      .getDistricts(this.activeDistrictPagination)
      .subscribe((res) => {
        this.districts = res.data.getDistricts;
      });
  }

  changeActivePageSize(limit: number) {
    console.log('changeActivePageSize', seq++);
    if (this.activeDistrictPagination.limit === limit) return;
    this.activeDistrictPagination.limit = limit;
    this.activeDistrictPagination.page = 1;
    this.updateUrl();
    this.districtService.getDistricts(this.activeDistrictPagination).subscribe((res) => {
      this.districts = res.data.getDistricts;
    });
  }

  changeDeletedPage(page: number) {
    console.log('changeDeletedPage', seq++);
    if (this.deletedDistrictPagination.page === page) return;
    this.deletedDistrictPagination.page = page;
    this.updateUrl();
    this.districtService
      .getDeletedDistricts(this.deletedDistrictPagination)
      .subscribe((res) => {
        this.deletedDistricts = res.data.getDeletedDistricts;
      });
  }

  changeDeletedPageSize(limit: number) {
    console.log('changeDeletedPageSize', seq++);
    if (this.deletedDistrictPagination.limit === limit) return;
    this.deletedDistrictPagination.limit = limit;
    this.deletedDistrictPagination.page = 1;
    this.updateUrl();
    this.districtService.getDeletedDistricts(this.deletedDistrictPagination).subscribe((res) => {
      this.deletedDistricts = res.data.getDeletedDistricts;
    });
  }
}
