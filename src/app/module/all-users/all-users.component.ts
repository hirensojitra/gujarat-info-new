import { Component, OnInit } from '@angular/core';
import { UserService } from 'src/app/common/services/user.service';
import { User } from 'src/app/common/interfaces/commonInterfaces';
import { ToastService } from 'src/app/common/services/toast.service';

@Component({
  selector: 'app-all-users',
  templateUrl: './all-users.component.html',
  styleUrls: ['./all-users.component.scss']
})
export class AllUsersComponent implements OnInit {
  users: User[] = [];
  loading = false;
  totalUsers = 0;
  
  pagination = {
    page: 1,
    limit: 10,
    search: '',
    sortBy: 'created_at',
    order: 'desc'
  };

  constructor(
    private userService: UserService,
    private toast: ToastService
  ) {}

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.userService.getAllUsers(this.pagination).subscribe({
      next: (res) => {
        this.users = res.users || [];
        this.totalUsers = res.pagination?.totalUsers || 0;
        this.loading = false;
      },
      error: (err) => {
        this.toast.show(err.message || 'Failed to load users', { class: 'bg-danger' });
        this.loading = false;
      }
    });
  }

  onSearch(): void {
    this.pagination.page = 1;
    this.loadUsers();
  }

  onPageChange(page: number): void {
    this.pagination.page = page;
    this.loadUsers();
  }

  onPageSizeChange(limit: number): void {
    this.pagination.limit = limit;
    this.pagination.page = 1;
    this.loadUsers();
  }

  onSort(column: string): void {
    if (this.pagination.sortBy === column) {
      this.pagination.order = this.pagination.order === 'asc' ? 'desc' : 'asc';
    } else {
      this.pagination.sortBy = column;
      this.pagination.order = 'asc';
    }
    this.loadUsers();
  }

  toggleUserStatus(user: User): void {
    const newStatus = !user['is_active'];
    this.userService.updateUser(user.id, { is_active: newStatus } as any).subscribe({
      next: () => {
        user['is_active'] = newStatus;
        this.toast.show(`User ${newStatus ? 'activated' : 'deactivated'} successfully`, { class: 'bg-success' });
      },
      error: (err) => {
        this.toast.show(err.message || 'Failed to update user status', { class: 'bg-danger' });
      }
    });
  }
}
