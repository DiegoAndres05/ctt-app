import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { FeatureFlagsService } from './feature-flags.service';

export function featureGuard(key: string, fallback: string): CanActivateFn {
  return async () => {
    const router = inject(Router);
    return (await inject(FeatureFlagsService).enabled(key)) || router.parseUrl(fallback);
  };
}
