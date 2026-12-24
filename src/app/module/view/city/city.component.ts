import { AfterViewInit, Component, ElementRef, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, FormArray, Validators } from '@angular/forms';
import { City } from 'src/app/common/interfaces/commonInterfaces';
import { GraphCityService } from 'src/app/common/services/graph-city.service';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';

declare const bootstrap: any;

@Component({
  selector: 'app-city',
  templateUrl: './city.component.html',
  styleUrls: ['./city.component.scss'],
})
export class CityComponent implements OnInit, AfterViewInit, OnDestroy {
  /** True while the lists load; the page shows a loading layer instead of an empty table. */
  loading = true;
  cityData = {
    getCityStats: {
      activeCities: 0,
      deletedCities: 0,
      totalCities: 0,
    },
    getDeletedCities: [],
    getCities: [],
  };

  cities: City[] = [];
  deletedCities: City[] = [];
  currentForm: FormGroup;
  needUpdate = false;

  cityModal: any;
  cityModalElement: any;
  cityModalOptions: any;
  cityModalTitle = 'Add City';

  activeCityPagination = {
    page: 1,
    limit: 10,
    sortBy: 'name',
    sortOrder: 'ASC',
    search: '',
  };
  deletedCityPagination = {
    page: 1,
    limit: 10,
    sortBy: 'name',
    sortOrder: 'ASC',
    search: '',
  };
  totalActiveCities = 0;
  totalDeletedCities = 0;

  selectedActiveCities: string[] = [];
  selectedDeletedCities: string[] = [];

  activeSearchSubject = new Subject<string>();
  deletedSearchSubject = new Subject<string>();

  constructor(
    private cityService: GraphCityService,
    private fb: FormBuilder,
    private el: ElementRef
  ) {}

  ngAfterViewInit(): void {
    this.cityModalElement = this.el.nativeElement.querySelector('#cityModal');
    this.cityModalOptions = { backdrop: false, keyboard: false };
    this.cityModal = new bootstrap.Modal(this.cityModalElement, this.cityModalOptions);
  }

  ngOnInit(): void {
    this.activeSearchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(value => {
      this.activeCityPagination.search = value;
      this.activeCityPagination.page = 1;
      this.cityService.getCities(
        this.activeCityPagination.page, 
        this.activeCityPagination.limit, 
        this.activeCityPagination.sortBy, 
        this.activeCityPagination.sortOrder, 
        this.activeCityPagination.search
      ).subscribe((res: any) => {
        this.cities = res;
        this.loadCityStats();
      });
    });

    this.deletedSearchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(value => {
      this.deletedCityPagination.search = value;
      this.deletedCityPagination.page = 1;
      this.cityService.getDeletedCities(
        this.deletedCityPagination.page, 
        this.deletedCityPagination.limit, 
        this.deletedCityPagination.sortBy, 
        this.deletedCityPagination.sortOrder, 
        this.deletedCityPagination.search
      ).subscribe((res: any) => {
        this.deletedCities = res;
        this.loadCityStats();
      });
    });

    this.loadCityData();
    this.loadCityStats();
    this.initForm();
  }

  ngOnDestroy(): void {
    this.activeSearchSubject.complete();
    this.deletedSearchSubject.complete();
  }

  onActiveSearch(event: any) {
    this.activeSearchSubject.next(event.target.value);
  }

  onDeletedSearch(event: any) {
    this.deletedSearchSubject.next(event.target.value);
  }

  sortActive(column: string) {
    if (this.activeCityPagination.sortBy === column) {
      this.activeCityPagination.sortOrder = this.activeCityPagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.activeCityPagination.sortBy = column;
      this.activeCityPagination.sortOrder = 'ASC';
    }
    this.loadCityData();
  }

  sortDeleted(column: string) {
    if (this.deletedCityPagination.sortBy === column) {
      this.deletedCityPagination.sortOrder = this.deletedCityPagination.sortOrder === 'ASC' ? 'DESC' : 'ASC';
    } else {
      this.deletedCityPagination.sortBy = column;
      this.deletedCityPagination.sortOrder = 'ASC';
    }
    this.loadCityData();
  }

  updateSelectedActiveCities() {
    this.selectedActiveCities = this.cities.filter((c) => c.selected).map((c) => c.id);
  }

  updateSelectedDeletedCities() {
    this.selectedDeletedCities = this.deletedCities.filter((c) => c.selected).map((c) => c.id);
  }

  loadCityStats() {
    this.cityService.getCityStats().subscribe({
      next: (data) => {
        this.totalActiveCities = data.activeCities;
        this.totalDeletedCities = data.deletedCities;
      },
      error: (error) => console.error('Error fetching city stats:', error),
    });
  }

  loadCityData() {
    this.loading = true;
    let pending = 2;
    const done = () => {
      if (--pending === 0) this.loading = false;
    };
    this.cityService.getCities(
      this.activeCityPagination.page,
      this.activeCityPagination.limit,
      this.activeCityPagination.sortBy,
      this.activeCityPagination.sortOrder,
      this.activeCityPagination.search
    ).subscribe({ next: (res) => { this.cities = res; done(); }, error: done });

    this.cityService.getDeletedCities(
      this.deletedCityPagination.page,
      this.deletedCityPagination.limit,
      this.deletedCityPagination.sortBy,
      this.deletedCityPagination.sortOrder,
      this.deletedCityPagination.search
    ).subscribe({ next: (res) => { this.deletedCities = res; done(); }, error: done });
  }

  initForm() {
    this.currentForm = this.fb.group({
      cities: this.fb.array([this.createCityForm()]),
    });
  }

  createCityForm(): FormGroup {
    return this.fb.group({
      id: [''],
      name: ['', Validators.required],
      gu_name: ['', Validators.required],
      is_metro: [false, Validators.required]
    });
  }

  get citiesFormArray(): FormArray {
    return this.currentForm.get('cities') as FormArray;
  }

  addCity() {
    this.citiesFormArray.push(this.createCityForm());
  }

  removeCity(index: number) {
    if (this.citiesFormArray.length > 1) {
      this.citiesFormArray.removeAt(index);
    }
  }

  saveCity() {
    if (this.currentForm.invalid) return;
    const cityData = this.currentForm.value.cities[0]; // Currently save one at a time

    if (this.needUpdate) {
      this.cityService.updateCity(cityData.id, cityData.name, cityData.gu_name, cityData.is_metro).subscribe({
        next: () => {
          this.loadCityData();
          this.cityModal.hide();
        },
        error: (err) => console.error('Update error:', err),
      });
    } else {
      this.cityService.createCity(cityData.name, cityData.gu_name, cityData.is_metro).subscribe({
        next: () => {
          this.loadCityData();
          this.loadCityStats();
          this.cityModal.hide();
        },
        error: (err) => console.error('Create error:', err),
      });
    }
  }

  openCityModal() {
    this.cityModalTitle = 'Add New City';
    this.needUpdate = false;
    const formArray = this.citiesFormArray;
    formArray.clear();
    this.addCity();
    this.cityModal.show();
  }

  toggleCitySelection(c: City) {
    c.selected = !c.selected;
  }

  editCity(c: City) {
    this.cityModalTitle = 'Update City';
    this.needUpdate = true;
    const formArray = this.citiesFormArray;
    formArray.clear();
    formArray.push(
      this.fb.group({
        id: [c.id],
        name: [c.name, Validators.required],
        gu_name: [c.gu_name, Validators.required],
        is_metro: [c.is_metro, Validators.required]
      })
    );
    this.cityModal.show();
  }

  deleteCity(id: string) {
    if(confirm('Are you sure you want to delete this city?')) {
      this.cityService.softDeleteCity(id).subscribe(() => {
        this.loadCityData();
        this.loadCityStats();
      });
    }
  }

  restoreCity(id: string) {
    this.cityService.restoreCity(id).subscribe(() => {
      this.loadCityData();
      this.loadCityStats();
    });
  }

  changeActivePage(page: number) {
    if (this.activeCityPagination.page === page) return;
    this.activeCityPagination.page = page;
    this.loadCityData();
  }

  changeActivePageSize(limit: number) {
    if (this.activeCityPagination.limit === limit) return;
    this.activeCityPagination.limit = limit;
    this.activeCityPagination.page = 1;
    this.loadCityData();
  }

  changeDeletedPage(page: number) {
    if (this.deletedCityPagination.page === page) return;
    this.deletedCityPagination.page = page;
    this.loadCityData();
  }

  changeDeletedPageSize(limit: number) {
    if (this.deletedCityPagination.limit === limit) return;
    this.deletedCityPagination.limit = limit;
    this.deletedCityPagination.page = 1;
    this.loadCityData();
  }
}
