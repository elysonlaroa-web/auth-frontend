import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

type UserGender = 'Male' | 'Female' | 'Prefer not to say' | '';

interface ManagedUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'user';
  age: number | null;
  gender: UserGender | null;
  isActive: boolean;
  isVerified?: boolean;
  createdAt: string;
  updatedAt?: string;
}

interface UserForm {
  name: string;
  email: string;
  password: string;
  age: number | null;
  gender: UserGender;
  role: 'admin' | 'user';
}

interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data?: T;
  meta?: PaginationMeta;
  error?: {
    code: string;
    message: string;
  };
}

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink, RouterLinkActive],
  templateUrl: './admin-users.component.html',
  styleUrl: './admin-users.component.css',
})
export class AdminUsersComponent implements OnInit {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private apiUrl = environment.apiUrl;

  users: ManagedUser[] = [];

  loading = false;
  saving = false;

  changingActiveId: number | null = null;
  changingRoleId: number | null = null;

  errorMessage = '';
  successMessage = '';

  search = '';
  selectedRole = '';
  selectedStatus = '';

  currentPage = 1;
  pageLimit = 10;
  totalUsers = 0;
  totalPages = 1;

  showForm = false;
  editingUserId: number | null = null;

  form: UserForm = this.emptyForm();

  currentUser = this.authService.currentUser;

  ngOnInit(): void {
    this.loadUsers();
  }

  private emptyForm(): UserForm {
    return {
      name: '',
      email: '',
      password: '',
      age: null,
      gender: '',
      role: 'user',
    };
  }

  // LOAD USERS
  loadUsers(): void {
    this.loading = true;
    this.errorMessage = '';

    let params = new HttpParams()
      .set('page', this.currentPage)
      .set('limit', this.pageLimit)
      .set('sort', 'id')
      .set('order', 'ASC');

    if (this.search.trim()) {
      params = params.set('search', this.search.trim());
    }

    if (this.selectedRole) {
      params = params.set('role', this.selectedRole);
    }

    if (this.selectedStatus) {
      params = params.set('status', this.selectedStatus);
    }

    this.http.get<ApiResponse<ManagedUser[]>>(`${this.apiUrl}/users`, { params }).subscribe({
      next: (response) => {
        this.users = response.data || [];

        if (response.meta) {
          this.totalUsers = response.meta.total;
          this.totalPages = response.meta.totalPages;
        } else {
          this.totalUsers = this.users.length;
          this.totalPages = 1;
        }

        this.loading = false;
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error);
        this.loading = false;
      },
    });
  }

  // SEARCH
  onSearchChange(): void {
    this.currentPage = 1;
    this.loadUsers();
  }

  // FILTER
  onFilterChange(): void {
    this.currentPage = 1;
    this.loadUsers();
  }

  // CLEAR FILTERS
  clearFilters(): void {
    this.search = '';
    this.selectedRole = '';
    this.selectedStatus = '';
    this.currentPage = 1;
    this.loadUsers();
  }

  // PAGINATION
  changePage(page: number): void {
    if (page < 1 || page > this.totalPages || page === this.currentPage) {
      return;
    }

    this.currentPage = page;
    this.loadUsers();
  }

  // OPEN CREATE FORM
  openCreateForm(): void {
    this.editingUserId = null;
    this.form = this.emptyForm();

    this.errorMessage = '';
    this.successMessage = '';

    this.showForm = true;
  }

  // OPEN EDIT FORM
  openEditForm(user: ManagedUser): void {
    this.editingUserId = user.id;

    this.form = {
      name: user.name,
      email: user.email,
      password: '',
      age: user.age,
      gender: user.gender ?? '',
      role: user.role,
    };

    this.errorMessage = '';
    this.successMessage = '';

    this.showForm = true;
  }

  // CLOSE FORM
  closeForm(): void {
    if (this.saving) {
      return;
    }

    this.showForm = false;
    this.editingUserId = null;
    this.form = this.emptyForm();
  }

  // CREATE / UPDATE USER
  saveUser(): void {
    this.errorMessage = '';
    this.successMessage = '';

    const name = this.form.name.trim();
    const email = this.form.email.trim();

    if (!name || !email) {
      this.errorMessage = 'Name and email are required.';
      return;
    }

    if (name.length < 2 || name.length > 100) {
      this.errorMessage = 'Name must be between 2 and 100 characters.';
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      this.errorMessage = 'Please enter a valid email address.';
      return;
    }

    if (!this.form.gender) {
      this.errorMessage = 'Please select a gender.';
      return;
    }

    if (this.editingUserId === null) {
      if (!this.form.password) {
        this.errorMessage = 'Password is required when creating a user.';
        return;
      }

      if (this.form.password.length < 8 || this.form.password.length > 50) {
        this.errorMessage = 'Password must be between 8 and 50 characters.';
        return;
      }

      if (!/[A-Za-z]/.test(this.form.password) || !/[0-9]/.test(this.form.password)) {
        this.errorMessage = 'Password must contain at least one letter and one number.';
        return;
      }
    }

    const age =
      this.form.age === null || this.form.age === ('' as any) ? undefined : Number(this.form.age);

    if (age !== undefined && (!Number.isInteger(age) || age < 13 || age > 120)) {
      this.errorMessage = 'Age must be a whole number between 13 and 120.';
      return;
    }

    this.saving = true;

    if (this.editingUserId !== null) {
      const updateData = {
        name,
        email,
        age: age ?? null,
        gender: this.form.gender,
        role: this.form.role,
      };

      this.http
        .put<ApiResponse<ManagedUser>>(`${this.apiUrl}/users/${this.editingUserId}`, updateData)
        .subscribe({
          next: () => {
            this.saving = false;
            this.closeForm();

            this.successMessage = 'User updated successfully.';
            this.loadUsers();
          },
          error: (error: HttpErrorResponse) => {
            this.errorMessage = this.getErrorMessage(error);
            this.saving = false;
          },
        });
    } else {
      const createData = {
        name,
        email,
        password: this.form.password,
        age,
        gender: this.form.gender,
        role: this.form.role,
      };

      this.http.post<ApiResponse<ManagedUser>>(`${this.apiUrl}/users`, createData).subscribe({
        next: () => {
          this.saving = false;
          this.closeForm();

          this.successMessage = 'User created successfully.';

          this.currentPage = 1;
          this.loadUsers();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.saving = false;
        },
      });
    }
  }

  // ENABLE / DISABLE USER
  toggleUserActive(user: ManagedUser): void {
    if (this.changingActiveId !== null) {
      return;
    }

    // PREVENT DISABLING ADMIN ACCOUNTS
    if (user.role === 'admin' && user.isActive) {
      this.errorMessage = 'Administrator accounts cannot be disabled.';
      return;
    }

    // PREVENT DISABLING YOUR OWN ACCOUNT
    if (this.isCurrentUser(user) && user.isActive) {
      this.errorMessage = 'You cannot disable your own account.';
      return;
    }

    const newActiveState = !user.isActive;

    this.changingActiveId = user.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.http
      .put<ApiResponse<ManagedUser>>(`${this.apiUrl}/users/${user.id}`, {
        isActive: newActiveState,
      })
      .subscribe({
        next: () => {
          this.users = this.users.map((currentUser) =>
            currentUser.id === user.id ? { ...currentUser, isActive: newActiveState } : currentUser,
          );

          this.changingActiveId = null;

          this.successMessage = newActiveState
            ? 'User enabled successfully.'
            : 'User disabled successfully.';
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.changingActiveId = null;
        },
      });
  }

  // UPDATE USER ROLE
  updateUserRole(user: ManagedUser, newRole: 'admin' | 'user'): void {
    if (this.changingRoleId !== null || user.role === newRole) {
      return;
    }

    // PREVENT CHANGING YOUR OWN ROLE
    if (this.isCurrentUser(user)) {
      this.errorMessage = 'You cannot change your own administrator role.';
      return;
    }

    this.changingRoleId = user.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.http
      .put<ApiResponse<ManagedUser>>(`${this.apiUrl}/users/${user.id}`, {
        role: newRole,
      })
      .subscribe({
        next: () => {
          this.users = this.users.map((currentUser) =>
            currentUser.id === user.id ? { ...currentUser, role: newRole } : currentUser,
          );

          this.changingRoleId = null;

          this.successMessage = `User role changed to ${newRole} successfully.`;
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.changingRoleId = null;
        },
      });
  }

  // CHECK CURRENT USER
  isCurrentUser(user: ManagedUser): boolean {
    return user.id === this.currentUser()?.id;
  }

  // ERROR MESSAGE
  private getErrorMessage(error: HttpErrorResponse): string {
    return (
      error.error?.error?.message ||
      error.error?.message ||
      'Something went wrong. Please try again.'
    );
  }

  // LOGOUT
  logout(): void {
    this.authService.logout();
  }
}