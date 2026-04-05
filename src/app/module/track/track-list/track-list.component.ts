import { Component, OnInit } from '@angular/core';
import { TrackService } from 'src/app/common/services/track.service';
import { AuthenticationService } from 'src/app/common/services/authentication.service';
import { RoleService } from 'src/app/common/services/role.service';
import { UserPublicInfo } from 'src/app/graphql/types/login.types';
import { Role } from 'src/app/graphql/types/role.types';
import { ToastService } from 'src/app/common/services/toast.service';

@Component({
  selector: 'app-track-list',
  templateUrl: './track-list.component.html',
  styleUrl: './track-list.component.scss' // Keeping angular v17 styleUrl
})
export class TrackListComponent implements OnInit {
  trackedPosters: { img_id: string, total_downloads: number, latest_download: string }[] = [];
  loading: boolean = true;
  user: UserPublicInfo | null = null;
  roles: Role[] = [];
  userRole: string | null = null;

  constructor(
    private trackService: TrackService,
    private authService: AuthenticationService,
    private roleService: RoleService,
    private toastService: ToastService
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

    this.loadPosters();
  }

  loadPosters(): void {
    this.loading = true;
    this.trackService.getAllTrackedPosters().subscribe(
      data => {
        this.trackedPosters = data;
        this.loading = false;
      },
      error => {
        console.error('Error loading posters', error);
        this.loading = false;
      }
    );
  }

  canManage(): boolean {
    return this.userRole === 'OWNER' || this.userRole === 'ADMINISTRATOR';
  }

  confirmDelete(imgParam: string): void {
    if (confirm(`Are you sure you want to permanently delete tracking data for poster ID: ${imgParam}?`)) {
      this.trackService.deleteTrackData(imgParam).subscribe(
        message => {
          this.toastService.show(message, {
            class: 'bg-success',
            title: 'Success'
          });
          this.loadPosters();
        },
        error => {
          this.toastService.show('Failed to delete tracking data', {
            class: 'bg-danger',
            title: 'Error'
          });
        }
      );
    }
  }
}
