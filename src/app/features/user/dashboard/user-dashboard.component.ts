import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

type TaskStatus = 'pending' | 'in_progress' | 'completed';
type TaskPriority = 'low' | 'medium' | 'high';

interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  userId: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
  meta?: PaginationMeta;
}

@Component({
  selector: 'app-user-dashboard',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink, RouterLinkActive],
  templateUrl: './user-dashboard.component.html',
  styleUrl: './user-dashboard.component.css',
})
export class UserDashboardComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly http = inject(HttpClient);

  private readonly apiUrl = environment.apiUrl;

  currentUser = this.authService.currentUser;

  // TASK DATA
  tasks: Task[] = [];
  loadingTasks = false;
  taskErrorMessage = '';

  private loggedInUserId: number | null = null;

  ngOnInit(): void {
    this.authService.getCurrentUser().subscribe({
      next: (user) => {
        this.loggedInUserId = Number(user.id);

        console.log('Current user loaded:', user);
        console.log('Registered age:', user.age);
        console.log('Registered gender:', user.gender);

        this.loadDashboardTasks();
      },
      error: (error) => {
        console.error('Unable to load current user:', error);
        this.taskErrorMessage = 'Unable to load your account information.';
      },
    });
  }

  // ==========================================
  // TASK STATISTICS
  // ==========================================

  get totalTasks(): number {
    return this.tasks.length;
  }

  get pendingTasks(): number {
    return this.tasks.filter((task) => task.status === 'pending').length;
  }

  get inProgressTasks(): number {
    return this.tasks.filter((task) => task.status === 'in_progress').length;
  }

  get completedTasks(): number {
    return this.tasks.filter((task) => task.status === 'completed').length;
  }

  get recentTasks(): Task[] {
    return [...this.tasks]
      .sort((a, b) => {
        const dateA = new Date(a.updatedAt || a.createdAt).getTime();
        const dateB = new Date(b.updatedAt || b.createdAt).getTime();

        return dateB - dateA;
      })
      .slice(0, 5);
  }

  // ==========================================
  // LOAD ALL TASKS FOR LOGGED-IN USER
  // ==========================================

  loadDashboardTasks(): void {
    if (!this.loggedInUserId) {
      this.tasks = [];
      this.taskErrorMessage = 'Unable to identify your account. Please log in again.';
      return;
    }

    this.loadingTasks = true;
    this.taskErrorMessage = '';

    const pageLimit = 100;

    const firstPageParams = new HttpParams()
      .set('page', '1')
      .set('limit', pageLimit.toString())
      .set('sort', 'id')
      .set('order', 'ASC');

    this.http
      .get<ApiResponse<Task[]>>(`${this.apiUrl}/tasks`, {
        params: firstPageParams,
      })
      .subscribe({
        next: (firstResponse) => {
          const firstPageTasks = firstResponse.data ?? [];
          const totalPages = Math.max(firstResponse.meta?.totalPages ?? 1, 1);

          // No additional pages are needed.
          if (totalPages === 1) {
            this.setDashboardTasks(firstPageTasks);
            return;
          }

          // Fetch the remaining pages.
          const remainingRequests = [];

          for (let page = 2; page <= totalPages; page++) {
            const params = new HttpParams()
              .set('page', page.toString())
              .set('limit', pageLimit.toString())
              .set('sort', 'id')
              .set('order', 'ASC');

            remainingRequests.push(
              this.http.get<ApiResponse<Task[]>>(`${this.apiUrl}/tasks`, { params }),
            );
          }

          forkJoin(remainingRequests).subscribe({
            next: (responses) => {
              const remainingTasks = responses.flatMap((response) => response.data ?? []);

              this.setDashboardTasks([...firstPageTasks, ...remainingTasks]);
            },
            error: (error: HttpErrorResponse) => {
              console.error('Unable to load all task pages:', error);

              this.loadingTasks = false;
              this.taskErrorMessage =
                error.error?.message || 'Unable to load your task activities. Please try again.';
            },
          });
        },

        error: (error: HttpErrorResponse) => {
          console.error('Unable to load dashboard tasks:', error);

          this.loadingTasks = false;
          this.taskErrorMessage =
            error.error?.message || 'Unable to load your task activities. Please try again.';
        },
      });
  }

  // ==========================================
  // FILTER TASKS BY LOGGED-IN USER
  // ==========================================

  private setDashboardTasks(tasks: Task[]): void {
    this.tasks = tasks
      .filter((task) => Number(task.userId) === this.loggedInUserId)
      .sort((a, b) => {
        const dateA = new Date(a.updatedAt || a.createdAt).getTime();
        const dateB = new Date(b.updatedAt || b.createdAt).getTime();

        return dateB - dateA;
      });

    this.loadingTasks = false;
  }

  // ==========================================
  // REFRESH TASKS
  // ==========================================

  refreshTasks(): void {
    this.loadDashboardTasks();
  }

  // ==========================================
  // STATUS LABELS
  // ==========================================

  getStatusLabel(status: TaskStatus): string {
    const labels: Record<TaskStatus, string> = {
      pending: 'Pending',
      in_progress: 'In Progress',
      completed: 'Completed',
    };

    return labels[status] ?? status;
  }

  // ==========================================
  // PRIORITY LABELS
  // ==========================================

  getPriorityLabel(priority: TaskPriority): string {
    return priority.charAt(0).toUpperCase() + priority.slice(1);
  }

  // ==========================================
  // ACCOUNT AGE
  // ==========================================

  get accountAge(): string {
    const age = this.currentUser()?.age;

    if (age === null || age === undefined || age === 0) {
      return 'Not provided';
    }

    const numericAge = Number(age);

    if (!Number.isFinite(numericAge) || numericAge <= 0) {
      return 'Not provided';
    }

    return `${numericAge} years old`;
  }

  // ==========================================
  // ACCOUNT GENDER
  // ==========================================

  get accountGender(): string {
    const gender = this.currentUser()?.gender;

    if (!gender || !gender.trim()) {
      return 'Not provided';
    }

    return gender;
  }

  // ==========================================
  // MEMBER SINCE
  // ==========================================

  get memberSince(): string {
    const createdAt = this.currentUser()?.createdAt;

    if (!createdAt) {
      return 'Not available';
    }

    const date = new Date(createdAt);

    if (isNaN(date.getTime())) {
      return 'Not available';
    }

    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {
    this.authService.logout();
  }
}