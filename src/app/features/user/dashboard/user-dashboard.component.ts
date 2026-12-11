import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-user-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './user-dashboard.component.html',
  styleUrl: './user-dashboard.component.css',
})
export class UserDashboardComponent implements OnInit {
  private authService = inject(AuthService);

  currentUser = this.authService.currentUser;

  ngOnInit(): void {
    this.authService.getCurrentUser().subscribe({
      next: (user) => {
        console.log('Current user loaded:', user);
        console.log('Registered age:', user.age);
      },
      error: (error) => {
        console.error('Unable to load current user:', error);
      },
    });
  }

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

  logout(): void {
    this.authService.logout();
  }
}