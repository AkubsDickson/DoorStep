import * as Sentry from '@sentry/node';
import { parseAppEnvironment } from '@doorstep/config';

let sentryInitialised = false;

/**
 * Initialises Sentry error tracking when SENTRY_DSN is provided.
 * Strips sensitive headers/tokens before sending events.
 */
export function initErrorTracking(): boolean {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn || dsn.trim() === '') {
    return false;
  }

  Sentry.init({
    dsn,
    environment: parseAppEnvironment(process.env.APP_ENV),
    tracesSampleRate: 0.1,
    beforeSend(event) {
      if (event.request?.headers) {
        delete event.request.headers.authorization;
        delete event.request.headers.cookie;
      }
      return event;
    },
  });

  sentryInitialised = true;
  return true;
}

export function isErrorTrackingActive(): boolean {
  return sentryInitialised;
}
