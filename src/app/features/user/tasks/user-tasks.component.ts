import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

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
  selector: 'app-user-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink, RouterLinkActive],
  templateUrl: './user-tasks.component.html',
  styleUrl: './user-tasks.component.css',
})
export class UserTasksComponent implements OnInit {
  private readonly apiUrl = environment.apiUrl;

  tasks: Task[] = [];

  loading = false;
  saving = false;

  changingStatusId: number | null = null;

  errorMessage = '';
  successMessage = '';

  // FILTERS
  search = '';
  selectedStatus = '';
  selectedPriority = '';

  // PAGINATION
  currentPage = 1;
  pageLimit = 10;
  totalPages = 1;
  totalTasks = 0;

  // CREATE / EDIT FORM
  showModal = false;
  isEditing = false;
  editingTaskId: number | null = null;

  // TASK DETAILS
  showDetails = false;
  selectedTask: Task | null = null;

  taskForm = {
    title: '',
    description: '',
    status: 'pending' as TaskStatus,
    priority: 'medium' as TaskPriority,
    dueDate: '',
  };

  constructor(
    private http: HttpClient,
    private router: Router,
    public authService: AuthService,
  ) {}

  ngOnInit(): void {
    this.loadTasks();
  }

  // ==========================================
  // TASK STATISTICS
  // ==========================================

  get pendingTasks(): number {
    return this.tasks.filter((task) => task.status === 'pending').length;
  }

  get inProgressTasks(): number {
    return this.tasks.filter((task) => task.status === 'in_progress').length;
  }

  get completedTasks(): number {
    return this.tasks.filter((task) => task.status === 'completed').length;
  }

  get disabledTasks(): number {
    return this.tasks.filter((task) => task.isActive === false).length;
  }

  // ==========================================
  // LOAD USER TASKS
  // ==========================================

  loadTasks(): void {
    this.loading = true;
    this.errorMessage = '';

    let params = new HttpParams()
      .set('page', this.currentPage.toString())
      .set('limit', this.pageLimit.toString())
      .set('sort', 'id')
      .set('order', 'ASC');

    if (this.search.trim()) {
      params = params.set('search', this.search.trim());
    }

    if (this.selectedStatus) {
      params = params.set('status', this.selectedStatus);
    }

    if (this.selectedPriority) {
      params = params.set('priority', this.selectedPriority);
    }

    this.http.get<ApiResponse<Task[]>>(`${this.apiUrl}/tasks`, { params }).subscribe({
      next: (response) => {
        this.tasks = [...(response.data ?? [])].sort((a, b) => a.id - b.id);

        this.totalTasks = response.meta?.total ?? this.tasks.length;
        this.totalPages = Math.max(response.meta?.totalPages ?? 1, 1);

        this.loading = false;

        // Keep selected task details synchronized after refresh.
        if (this.selectedTask) {
          const updatedTask = this.tasks.find((task) => task.id === this.selectedTask?.id);

          if (updatedTask) {
            this.selectedTask = updatedTask;
          } else {
            this.closeTaskDetails();
          }
        }
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error);
        this.loading = false;
      },
    });
  }

  // ==========================================
  // FILTERS
  // ==========================================

  onFilterChange(): void {
    this.currentPage = 1;
    this.loadTasks();
  }

  setStatusFilter(status: string): void {
    this.selectedStatus = status;
    this.onFilterChange();
  }

  // ==========================================
  // REFRESH
  // ==========================================

  refreshTasks(): void {
    this.currentPage = 1;
    this.successMessage = '';
    this.errorMessage = '';

    this.loadTasks();
  }

  // ==========================================
  // PAGINATION
  // ==========================================

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }

    this.currentPage = page;
    this.loadTasks();
  }

  // ==========================================
  // OPEN TASK DETAILS
  // ==========================================

  openTaskDetails(task: Task): void {
    this.selectedTask = task;
    this.showDetails = true;

    this.showModal = false;
    this.errorMessage = '';
    this.successMessage = '';
  }

  // ==========================================
  // CLOSE TASK DETAILS
  // ==========================================

  closeTaskDetails(): void {
    this.showDetails = false;
    this.selectedTask = null;
  }

  // ==========================================
  // EDIT FROM TASK DETAILS
  // ==========================================

  editSelectedTask(): void {
    if (!this.selectedTask) {
      return;
    }

    const task = this.selectedTask;

    if (!task.isActive) {
      this.errorMessage = 'Disabled tasks cannot be edited. Contact your administrator.';
      return;
    }

    this.closeTaskDetails();
    this.openEditModal(task);
  }

  // ==========================================
  // CREATE TASK
  // ==========================================

  openCreateModal(): void {
    this.closeTaskDetails();

    this.isEditing = false;
    this.editingTaskId = null;

    this.taskForm = {
      title: '',
      description: '',
      status: 'pending',
      priority: 'medium',
      dueDate: '',
    };

    this.errorMessage = '';
    this.successMessage = '';

    this.showModal = true;
  }

  // ==========================================
  // EDIT TASK
  // ==========================================

  openEditModal(task: Task): void {
    if (!task.isActive) {
      this.errorMessage = 'Disabled tasks cannot be edited. Contact your administrator.';
      return;
    }

    this.closeTaskDetails();

    this.isEditing = true;
    this.editingTaskId = task.id;

    this.taskForm = {
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ? task.dueDate.substring(0, 10) : '',
    };

    this.errorMessage = '';
    this.successMessage = '';

    this.showModal = true;
  }

  // ==========================================
  // CLOSE FORM
  // ==========================================

  closeModal(): void {
    if (this.saving) {
      return;
    }

    this.showModal = false;
    this.errorMessage = '';
  }

  // ==========================================
  // SAVE TASK
  // ==========================================

  saveTask(): void {
    if (this.saving) {
      return;
    }

    const currentUser = this.authService.currentUser();

    if (!currentUser?.id) {
      this.errorMessage = 'Unable to identify your account. Please log in again.';
      return;
    }

    const trimmedTitle = this.taskForm.title.trim();

    if (!trimmedTitle) {
      this.errorMessage = 'Please enter a task title.';
      return;
    }

    if (trimmedTitle.length < 2) {
      this.errorMessage = 'Task title must contain at least 2 characters.';
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';

    let formattedDueDate: string | null = null;

    if (this.taskForm.dueDate) {
      const [year, month, day] = this.taskForm.dueDate.split('-').map(Number);

      formattedDueDate =
        year && month && day ? new Date(Date.UTC(year, month - 1, day)).toISOString() : null;
    }

    const payload = {
      title: trimmedTitle,
      description: this.taskForm.description?.trim() ?? '',
      priority: this.taskForm.priority,
      dueDate: formattedDueDate,
    };

    // UPDATE TASK
    if (this.isEditing && this.editingTaskId !== null) {
      this.http
        .put<ApiResponse<Task>>(`${this.apiUrl}/tasks/${this.editingTaskId}`, payload)
        .subscribe({
          next: () => {
            this.saving = false;
            this.showModal = false;
            this.isEditing = false;
            this.editingTaskId = null;

            this.successMessage = 'Task updated successfully.';

            this.loadTasks();
          },

          error: (error: HttpErrorResponse) => {
            this.errorMessage = this.getErrorMessage(error);
            this.saving = false;
          },
        });

      return;
    }

    // CREATE TASK
    this.http.post<ApiResponse<Task>>(`${this.apiUrl}/tasks`, payload).subscribe({
      next: () => {
        this.saving = false;
        this.showModal = false;
        this.currentPage = 1;

        this.successMessage = 'Task created successfully.';

        this.loadTasks();
      },

      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error);
        this.saving = false;
      },
    });
  }

  // ==========================================
  // MARK TASK AS DONE
  // ==========================================

  markTaskDone(task: Task): void {
    if (!task.isActive || task.status === 'completed' || this.changingStatusId !== null) {
      return;
    }

    this.changingStatusId = task.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.http
      .put<ApiResponse<Task>>(`${this.apiUrl}/tasks/${task.id}`, { status: 'completed' })
      .subscribe({
        next: () => {
          this.changingStatusId = null;
          this.successMessage = 'Task marked as done successfully.';
          this.loadTasks();
        },

        error: (error: HttpErrorResponse) => {
          this.changingStatusId = null;
          this.errorMessage = this.getErrorMessage(error);
        },
      });
  }

  // ==========================================
  // REOPEN TASK
  // ==========================================

  reopenTask(task: Task): void {
    if (!task.isActive || task.status !== 'completed' || this.changingStatusId !== null) {
      return;
    }

    this.changingStatusId = task.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.http
      .put<ApiResponse<Task>>(`${this.apiUrl}/tasks/${task.id}`, { status: 'pending' })
      .subscribe({
        next: () => {
          this.changingStatusId = null;
          this.successMessage = 'Task reopened successfully.';
          this.loadTasks();
        },

        error: (error: HttpErrorResponse) => {
          this.changingStatusId = null;
          this.errorMessage = this.getErrorMessage(error);
        },
      });
  }

  // ==========================================
  // STATUS LABELS
  // ==========================================

  getStatusLabel(status: TaskStatus): string {
    const labels: Record<TaskStatus, string> = {
      pending: 'Pending',
      in_progress: 'In Progress',
      completed: 'Done',
    };

    return labels[status];
  }

  // ==========================================
  // PRIORITY LABELS
  // ==========================================

  getPriorityLabel(priority: TaskPriority): string {
    return priority.charAt(0).toUpperCase() + priority.slice(1);
  }

  // ==========================================
  // ERROR HANDLING
  // ==========================================

  getErrorMessage(error: HttpErrorResponse): string {
    return error.error?.message || 'Something went wrong. Please try again.';
  }

  // ==========================================
  // LOGOUT
  // ==========================================

  logout(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }
}