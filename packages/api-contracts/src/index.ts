export type ServiceDependencyStatus = 'configured' | 'unconfigured' | 'ok' | 'degraded';

export interface HealthResponseDto {
  status: 'ok' | 'degraded';
  service: 'doorstep-api';
  version: string;
  environment: 'local' | 'development' | 'staging' | 'production';
  timestampUtc: string;
  checks: {
    database: ServiceDependencyStatus;
    redis: ServiceDependencyStatus;
    objectStorage: ServiceDependencyStatus;
    errorTracking: ServiceDependencyStatus;
  };
  phase: 'phase-0-foundations';
}

export interface AdminLoginRequestDto {
  email: string;
  password: string;
}

export interface AdminLoginResponseDto {
  status: 'mfa_required' | 'phase0_shell';
  challengeId: string;
  mfaMethod: 'totp';
  message: string;
}

export interface AdminMfaVerifyRequestDto {
  challengeId: string;
  totpCode: string;
}

export interface AdminMfaVerifyResponseDto {
  authenticated: boolean;
  role: 'super_admin' | 'operations_manager' | 'verification_reviewer' | 'finance' | 'support';
  message: string;
}

export interface ApiErrorDto {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  requestId: string;
}
