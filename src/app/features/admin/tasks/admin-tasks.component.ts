import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { environment } from '../../../../environments/environment';
import { AuthService } from '../../../core/services/auth.service';

type TaskStatus = 'pending' | 'in_progress' | 'completed';
type TaskPriority = 'low' | 'medium' | 'high';
type UserAccountState = '' | 'active' | 'disabled';

interface TaskUser {
  id: number;
  name: string;
  email: string;
  role: string;
  isActive?: boolean;
}

interface Task {
  id: number;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;
  userId: number;
  user?: TaskUser;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface ActiveUser {
  id: number;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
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
  selector: 'app-admin-tasks',
  standalone: true,
  imports: [CommonModule, FormsModule, DatePipe, RouterLink, RouterLinkActive],
  templateUrl: './admin-tasks.component.html',
  styleUrl: './admin-tasks.component.css',
})
export class AdminTasksComponent implements OnInit {
  private readonly apiUrl = environment.apiUrl;

  tasks: Task[] = [];
  users: ActiveUser[] = [];

  loading = false;
  saving = false;
  changingActiveId: number | null = null;

  errorMessage = '';
  successMessage = '';

  // FILTERS
  search = '';
  selectedStatus: '' | 'pending' | 'completed' = '';
  selectedPriority = '';
  selectedUserId = '';
  selectedUserState: UserAccountState = '';

  // PAGINATION
  currentPage = 1;
  pageLimit = 10;
  totalPages = 1;
  totalTasks = 0;

  // CREATE / EDIT FORM
  showModal = false;
  isEditing = false;
  editingTaskId: number | null = null;
  editingAssignedUserName = '';

  // TASK DETAILS
  showDetails = false;
  selectedTask: Task | null = null;

  // TASK FORM
  taskForm = {
    title: '',
    description: '',
    status: 'pending' as TaskStatus,
    priority: 'medium' as TaskPriority,
    dueDate: '',
    userId: '',
  };

  constructor(
    private http: HttpClient,
    private router: Router,
    public authService: AuthService,
  ) {}

  ngOnInit(): void {
    this.loadUsers();
    this.loadTasks();
  }

  // LOAD TASKS
  loadTasks(): void {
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

    if (this.selectedStatus !== '') {
      params = params.set('status', this.selectedStatus);
    }

    if (this.selectedPriority !== '') {
      params = params.set('priority', this.selectedPriority);
    }

    if (this.selectedUserId !== '') {
      params = params.set('userId', this.selectedUserId);
    }

    if (this.selectedUserState !== '') {
      params = params.set('userStatus', this.selectedUserState);
    }

    this.http.get<ApiResponse<Task[]>>(`${this.apiUrl}/tasks`, { params }).subscribe({
      next: (response) => {
        this.tasks = response.data ?? [];
        this.totalTasks = response.meta?.total ?? this.tasks.length;
        this.totalPages = Math.max(response.meta?.totalPages ?? 1, 1);
        this.loading = false;

        // Keep selected task details updated after refreshing.
        if (this.selectedTask) {
          const updatedTask = this.tasks.find((task) => task.id === this.selectedTask?.id);

          if (updatedTask) {
            this.selectedTask = updatedTask;
          }
        }
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error);
        this.loading = false;
      },
    });
  }

  // LOAD ALL USERS FOR FILTERING
  loadUsers(): void {
    const params = new HttpParams()
      .set('page', 1)
      .set('limit', 100)
      .set('sort', 'name')
      .set('order', 'ASC');

    this.http.get<ApiResponse<ActiveUser[]>>(`${this.apiUrl}/users`, { params }).subscribe({
      next: (response) => {
        this.users = response.data ?? [];
      },
      error: (error: HttpErrorResponse) => {
        this.errorMessage = this.getErrorMessage(error);
      },
    });
  }

  // GET ACTIVE USERS FOR ASSIGNMENT
  get activeUsers(): ActiveUser[] {
    return this.users.filter((user) => user.isActive);
  }

  // OPEN TASK DETAILS
  openTaskDetails(task: Task): void {
    this.selectedTask = task;
    this.showDetails = true;
    this.errorMessage = '';
  }

  // CLOSE TASK DETAILS
  closeTaskDetails(): void {
    this.showDetails = false;
    this.selectedTask = null;
  }

  // EDIT TASK FROM DETAILS
  editSelectedTask(): void {
    if (!this.selectedTask) {
      return;
    }

    if (!this.selectedTask.isActive) {
      this.errorMessage = 'Disabled tasks cannot be edited. Enable the task first.';
      return;
    }

    const task = this.selectedTask;

    this.closeTaskDetails();
    this.openEditModal(task);
  }

  // APPLY FILTERS
  applyFilters(): void {
    this.currentPage = 1;
    this.loadTasks();
  }

  // CHANGE TASK STATUS FILTER
  changeStatus(value: '' | 'pending' | 'completed'): void {
    this.selectedStatus = value;
    this.currentPage = 1;
    this.loadTasks();
  }

  // CLEAR FILTERS
  clearFilters(): void {
    this.search = '';
    this.selectedStatus = '';
    this.selectedPriority = '';
    this.selectedUserId = '';
    this.selectedUserState = '';

    this.currentPage = 1;
    this.loadTasks();
  }

  // PAGINATION
  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) {
      return;
    }

    this.currentPage = page;
    this.loadTasks();
  }

  // CREATE TASK
  openCreateModal(): void {
    this.closeTaskDetails();

    this.isEditing = false;
    this.editingTaskId = null;
    this.editingAssignedUserName = '';

    this.taskForm = {
      title: '',
      description: '',
      status: 'pending',
      priority: 'medium',
      dueDate: '',
      userId: '',
    };

    this.errorMessage = '';
    this.showModal = true;
  }

  // ENSURE CURRENT ASSIGNED USER IS AVAILABLE
  private ensureCurrentUserIsAvailable(task: Task): void {
    if (!this.users.some((user) => user.id === task.userId) && task.user) {
      this.users = [
        ...this.users,
        {
          id: task.user.id,
          name: task.user.name,
          email: task.user.email,
          role: task.user.role,
          isActive: task.user.isActive ?? false,
        },
      ];
    }
  }

  // EDIT TASK
  openEditModal(task: Task): void {
    if (!task.isActive) {
      this.errorMessage = 'Disabled tasks cannot be edited. Enable the task first.';
      return;
    }

    this.isEditing = true;
    this.editingTaskId = task.id;
    this.editingAssignedUserName = task.user?.name ?? 'Unknown User';

    this.ensureCurrentUserIsAvailable(task);

    this.taskForm = {
      title: task.title,
      description: task.description ?? '',
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate ?? '',
      userId: String(task.userId),
    };

    this.errorMessage = '';
    this.showModal = true;
  }

  // CLOSE FORM
  closeModal(): void {
    if (this.saving) {
      return;
    }

    this.showModal = false;
  }

  // SAVE TASK
  saveTask(): void {
    if (!this.taskForm.title.trim()) {
      this.errorMessage = 'Please enter a task title.';
      return;
    }

    if (this.taskForm.title.trim().length < 2) {
      this.errorMessage = 'Task title must contain at least 2 characters.';
      return;
    }

    if (!this.taskForm.userId) {
      this.errorMessage = 'Please select a user for this task.';
      return;
    }

    this.saving = true;
    this.errorMessage = '';
    this.successMessage = '';

    const payload = {
      title: this.taskForm.title.trim(),
      description: this.taskForm.description.trim() || null,
      status: this.isEditing ? this.taskForm.status : ('pending' as TaskStatus),
      priority: this.taskForm.priority,
      dueDate: this.taskForm.dueDate || null,
      userId: Number(this.taskForm.userId),
    };

    // UPDATE EXISTING TASK
    if (this.isEditing && this.editingTaskId !== null) {
      this.http
        .put<ApiResponse<Task>>(`${this.apiUrl}/tasks/${this.editingTaskId}`, payload)
        .subscribe({
          next: () => {
            this.saving = false;
            this.showModal = false;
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

    // CREATE NEW TASK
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

  // ENABLE OR DISABLE TASK
  toggleTaskActive(task: Task): void {
    if (this.changingActiveId !== null) {
      return;
    }

    const newActiveState = !task.isActive;

    this.changingActiveId = task.id;
    this.errorMessage = '';
    this.successMessage = '';

    this.http
      .patch<ApiResponse<Task>>(`${this.apiUrl}/tasks/${task.id}/active`, {
        isActive: newActiveState,
      })
      .subscribe({
        next: () => {
          this.tasks = this.tasks.map((currentTask) =>
            currentTask.id === task.id ? { ...currentTask, isActive: newActiveState } : currentTask,
          );

          if (this.selectedTask?.id === task.id) {
            this.selectedTask = {
              ...this.selectedTask,
              isActive: newActiveState,
            };
          }

          this.changingActiveId = null;

          this.successMessage = newActiveState
            ? 'Task enabled successfully.'
            : 'Task disabled successfully.';
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.changingActiveId = null;
        },
      });
  }

  // MARK TASK AS DONE
  markTaskDone(task: Task): void {
    if (!task.isActive || task.status === 'completed') {
      return;
    }

    this.http
      .put<ApiResponse<Task>>(`${this.apiUrl}/tasks/${task.id}`, {
        status: 'completed',
      })
      .subscribe({
        next: () => {
          this.successMessage = 'Task marked as done successfully.';
          this.errorMessage = '';
          this.loadTasks();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.successMessage = '';
        },
      });
  }

  // REOPEN TASK
  reopenTask(task: Task): void {
    if (!task.isActive || task.status !== 'completed') {
      return;
    }

    this.http
      .put<ApiResponse<Task>>(`${this.apiUrl}/tasks/${task.id}`, {
        status: 'pending',
      })
      .subscribe({
        next: () => {
          this.successMessage = 'Task reopened successfully.';
          this.errorMessage = '';
          this.loadTasks();
        },
        error: (error: HttpErrorResponse) => {
          this.errorMessage = this.getErrorMessage(error);
          this.successMessage = '';
        },
      });
  }

  // STATUS LABEL
  getStatusLabel(status: TaskStatus): string {
    const labels: Record<TaskStatus, string> = {
      pending: 'Pending',
      in_progress: 'In Progress',
      completed: 'Completed',
    };

    return labels[status];
  }

  // PRIORITY LABEL
  getPriorityLabel(priority: TaskPriority): string {
    return priority.charAt(0).toUpperCase() + priority.slice(1);
  }

  // ERROR MESSAGE
  getErrorMessage(error: HttpErrorResponse): string {
    return (
      error.error?.error?.message ||
      error.error?.message ||
      'Something went wrong. Please try again.'
    );
  }

  // LOGOUT
  logout(): void {
    this.authService.logout();
    this.router.navigate(['/auth/login']);
  }
}