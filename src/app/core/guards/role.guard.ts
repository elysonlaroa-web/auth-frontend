import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

export const roleGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const user = authService.currentUser();
  const requiredRole = route.data['role'];

  if (user?.role === requiredRole) {
    return true;
  }

  if (user?.role === 'admin') {
    router.navigate(['/admin/dashboard']);
  } else {
    router.navigate(['/user/dashboard']);
  }

  return false;
};