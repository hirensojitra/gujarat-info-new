import { Component, OnInit, ViewChild, AfterViewInit, OnDestroy } from '@angular/core';
import { TrackService } from 'src/app/common/services/track.service';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { RoleService } from 'src/app/common/services/role.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { Role } from 'src/app/graphql/types/role.types';
import { ToastService } from 'src/app/common/services/toast.service';
import { environment } from 'src/environments/environment';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { ActivatedRoute, Router } from '@angular/router';

export interface TrackedPoster {
  img_id: string;
  total_downloads: number;
  latest_download: string | null;
}

@Component({
  selector: 'app-track-list',
  templateUrl: './track-list.component.html',
  styleUrl: './track-list.component.scss'
})
export class TrackListComponent implements OnInit, AfterViewInit, OnDestroy {
  displayedColumns: string[] = ['img_id', 'total_downloads', 'latest_download', 'actions'];
  dataSource = new MatTableDataSource<TrackedPoster>([]);
  loading: boolean = true;
  user: UserPublicInfo | null = null;
  roles: Role[] = [];
  userRole: string | null = null;
  thumbUrl = environment.MasterApi + '/thumb-images/';
  searchTerm: string = '';

  private searchSubject = new Subject<string>();
  private searchSubscription!: Subscription;

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private trackService: TrackService,
    private authService: AuthenticationService,
    private roleService: RoleService,
    private toastService: ToastService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.user = this.authService.getUser();
    this.roleService.getRoles().subscribe(roles => {
      this.roles = roles;
      if (this.user) {
        const role = this.roles.find(r => r.id === this.user?.role_id);
        this.userRole = role ? role.code : null;
      }
    });

    this.searchSubscription = this.searchSubject.pipe(
      debounceTime(300),
      distinctUntilChanged()
    ).subscribe(term => {
      this.applyFilter(term);
    });

    this.loadPosters();
  }

  ngAfterViewInit(): void {
    this.dataSource.paginator = this.paginator;
    this.dataSource.sort = this.sort;

    this.restoreStateFromQueryParams();

    // Save paging and sort changes to Query Params safely
    this.sort.sortChange.subscribe(() => {
        // Reset to first page on sort
        if (this.paginator) this.paginator.pageIndex = 0;
        this.updateQueryParams();
    });
    this.paginator.page.subscribe(() => this.updateQueryParams());
  }

  ngOnDestroy(): void {
    if (this.searchSubscription) {
      this.searchSubscription.unsubscribe();
    }
  }

  loadPosters(): void {
    this.loading = true;
    this.trackService.getAllTrackedPosters().subscribe(
      data => {
        const mappedList = data.map(p => ({
          ...p,
          latest_download: p.latest_download
            ? new Date(
                Number.isFinite(+p.latest_download) && `${+p.latest_download}` === `${p.latest_download}`
                  ? +p.latest_download
                  : p.latest_download
              ).toISOString()
            : null
        }));

        this.dataSource.data = mappedList;
        this.loading = false;
      },
      error => {
        console.error('Error loading posters', error);
        this.loading = false;
      }
    );
  }

  onSearchChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.searchSubject.next(target.value);
  }

  applyFilter(filterValue: string): void {
    this.searchTerm = filterValue;
    this.dataSource.filter = filterValue.trim().toLowerCase();
    
    if (this.dataSource.paginator) {
      this.dataSource.paginator.firstPage();
    }
    this.updateQueryParams();
  }

  private updateQueryParams(): void {
    const queryParams: any = {};
    if (this.searchTerm) queryParams.search = this.searchTerm;
    if (this.paginator) {
      queryParams.page = this.paginator.pageIndex;
      queryParams.size = this.paginator.pageSize;
    }
    if (this.sort && this.sort.active && this.sort.direction) {
      queryParams.sort = this.sort.active;
      queryParams.dir = this.sort.direction;
    }

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

  private restoreStateFromQueryParams(): void {
    if (!this.sort || !this.paginator) return;

    const params = this.route.snapshot.queryParams;
    if (params['search']) {
      this.searchTerm = params['search'];
      this.dataSource.filter = this.searchTerm.trim().toLowerCase();
    }
    if (params['sort'] && params['dir']) {
      this.sort.active = params['sort'];
      this.sort.direction = params['dir'] as any;
      this.sort.sortChange.emit({ active: this.sort.active, direction: this.sort.direction });
    } else {
        // Default sort
        this.sort.active = 'latest_download';
        this.sort.direction = 'desc';
    }
    if (params['page']) {
      this.paginator.pageIndex = Number(params['page']);
    }
    if (params['size']) {
      this.paginator.pageSize = Number(params['size']);
    }
  }

  canManage(): boolean {
    return this.userRole === 'OWNER' || this.userRole === 'ADMINISTRATOR';
  }

  onThumbError(event: Event, id: string): void {
    const img = event.target as HTMLImageElement;
    img.style.display = 'none';
    const fallback = img.nextElementSibling as HTMLElement;
    if (fallback) fallback.style.display = 'flex';
  }

  confirmDelete(imgParam: string): void {
    if (confirm(`Permanently delete tracking data for poster: ${imgParam}?`)) {
      this.trackService.deleteTrackData(imgParam).subscribe(
        message => {
          this.toastService.show(message, { class: 'bg-success', title: 'Success' });
          this.loadPosters();
        },
        error => this.toastService.show('Failed to delete tracking data', { class: 'bg-danger', title: 'Error' })
      );
    }
  }
}

