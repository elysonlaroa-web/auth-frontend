import { CommonModule, DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { environment } from '../../../../environments/environment';

interface AdminStats {
  users: {
    total: number;
    active: number;
    inactive: number;
    admins: number;
    regularUsers: number;
  };
  tasks: {
    total: number;
    pending: number;
    inProgress: number;
    completed: number;
    overdue: number;
  };
  priorities: {
    low: number;
    medium: number;
    high: number;
  };
}

interface RecentTask {
  id: number;
  title: string;
  status: string;
  priority: string;
  dueDate: string | null;
  createdAt: string;
  user: {
    id: number;
    name: string;
    email: string;
  } | null;
}

interface ApiResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, DatePipe, RouterLink, RouterLinkActive],
  templateUrl: './admin-dashboard.component.html',
  styleUrl: './admin-dashboard.component.css',
})
export class AdminDashboardComponent implements OnInit {
  private http = inject(HttpClient);
  private authService = inject(AuthService);

  private apiUrl = environment.apiUrl;

  currentUser = this.authService.currentUser;

  stats = signal<AdminStats | null>(null);
  recentTasks = signal<RecentTask[]>([]);

  loadingStats = signal(true);
  loadingTasks = signal(true);

  statsError = signal('');
  tasksError = signal('');

  ngOnInit(): void {
    this.loadStats();
    this.loadRecentTasks();
  }

  loadStats(): void {
    this.loadingStats.set(true);
    this.statsError.set('');

    this.http.get<ApiResponse<AdminStats>>(`${this.apiUrl}/dashboard/admin/stats`).subscribe({
      next: (response) => {
        this.stats.set(response.data);
        this.loadingStats.set(false);
      },
      error: (error) => {
        console.error('Failed to load admin statistics:', error);
        this.statsError.set(error.error?.error?.message || 'Unable to load dashboard statistics.');
        this.loadingStats.set(false);
      },
    });
  }

  loadRecentTasks(): void {
    this.loadingTasks.set(true);
    this.tasksError.set('');

    this.http
      .get<ApiResponse<RecentTask[]>>(`${this.apiUrl}/dashboard/admin/recent-tasks`)
      .subscribe({
        next: (response) => {
          this.recentTasks.set(response.data || []);
          this.loadingTasks.set(false);
        },
        error: (error) => {
          console.error('Failed to load admin recent tasks:', error);
          this.tasksError.set(error.error?.error?.message || 'Unable to load recent tasks.');
          this.loadingTasks.set(false);
        },
      });
  }

  refreshDashboard(): void {
    this.loadStats();
    this.loadRecentTasks();
  }

  logout(): void {
    this.authService.logout();
  }
}