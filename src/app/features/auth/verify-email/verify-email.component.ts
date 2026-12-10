import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

@Component({
  selector: 'app-verify-email',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './verify-email.component.html',
  styleUrl: './verify-email.component.css',
})
export class VerifyEmailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private authService = inject(AuthService);

  status = signal<'loading' | 'success' | 'error'>('loading');
  message = signal('');

  ngOnInit(): void {
    const token = this.route.snapshot.queryParamMap.get('token');

    console.log('Verification token received:', !!token);

    if (!token) {
      this.status.set('error');
      this.message.set('Invalid verification link. No token found.');
      return;
    }

    this.authService.verifyEmail(token).subscribe({
      next: (response) => {
        console.log('Verification response:', response);

        this.status.set('success');
        this.message.set(response.message || 'Your email has been successfully verified!');
      },
      error: (error) => {
        console.error('Verification error:', error);

        this.status.set('error');
        this.message.set(
          error.error?.error?.message ||
            error.error?.message ||
            'Email verification failed. Please try again.',
        );
      },
    });
  }
}