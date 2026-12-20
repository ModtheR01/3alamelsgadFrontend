/**
 * Reusable Error Normalization Mechanism
 *
 * Normalizes Django REST Framework errors into a consistent, user-friendly format:
 * - Field-level validation errors: { field: ["error message"] }
 * - Non-field errors: { non_field_errors: ["error message"] }
 * - Detail errors: { detail: "message" }
 * - Message errors: { message: "message" }
 * - Plain string errors: "error message"
 * - Network failures, timeouts, and HTTP status codes
 */

export interface NormalizedError {
  message: string;
  fieldErrors: Record<string, string[]>;
  status?: number;
  raw?: unknown;
}

export class ApiError extends Error {
  public status?: number;
  public fieldErrors: Record<string, string[]>;
  public raw?: unknown;

  constructor(normalized: NormalizedError) {
    super(normalized.message);
    this.name = 'ApiError';
    this.status = normalized.status;
    this.fieldErrors = normalized.fieldErrors;
    this.raw = normalized.raw;
  }
}

/**
 * Detects whether a response string looks like an HTML document/fragment
 * (for example, Django or reverse-proxy default 404/502 error pages).
 */
export function isHtmlErrorString(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    /^\s*(?:<!doctype\s+html|<html[\s>]|<head[\s>]|<body[\s>]|<h1[\s>]|<div[\s>])/i.test(trimmed) ||
    /<\/(?:html|body|h1|p|div|title)>/i.test(trimmed)
  );
}

/**
 * Extracts a concise single-line text summary from an HTML error body for console logging.
 */
export function extractHtmlErrorSummary(html: string): string {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const pMatch = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
  const parts = [titleMatch?.[1], h1Match?.[1], pMatch?.[1]]
    .filter((part): part is string => Boolean(part && part.trim()))
    .map((part) => part.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  if (parts.length > 0) {
    return Array.from(new Set(parts)).join(' — ').slice(0, 240);
  }
  return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
}

/**
 * Normalizes any error response or exception into a user-friendly NormalizedError
 */
export function normalizeApiError(error: unknown, fallbackStatus?: number): NormalizedError {
  const fieldErrors: Record<string, string[]> = {};
  let message = 'An unexpected error occurred. Please try again.';
  let status = fallbackStatus;

  if (!error) {
    return { message, fieldErrors, status };
  }

  // If already an ApiError instance
  if (error instanceof ApiError) {
    const safeMsg = isHtmlErrorString(error.message)
      ? status && status === 404
        ? 'الخدمة المطلوبة غير متوفرة حالياً على الخادم. يرجى المحاولة مرة أخرى.'
        : 'حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.'
      : error.message;
    return {
      message: safeMsg,
      fieldErrors: error.fieldErrors,
      status: error.status,
      raw: error.raw,
    };
  }

  // If it's a standard JS Error
  if (error instanceof Error) {
    message = isHtmlErrorString(error.message)
      ? 'حدث خطأ أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.'
      : error.message;
    if (error.name === 'AbortError' || error.message.includes('timeout')) {
      message = 'انتهت مهلة الاتصال بالخادم. يرجى التحقق من الشبكة والمحاولة مرة أخرى.';
      status = 408;
    } else if (error.message.includes('Failed to fetch') || error.message.includes('NetworkError')) {
      message = 'تعذر الاتصال بالخادم. يرجى التأكد من تشغيل الخادم والمحاولة مرة أخرى.';
      status = 0;
    }
  }

  // If error is a plain string (handle HTML error pages safely — never expose raw HTML to UI)
  if (typeof error === 'string') {
    const trimmed = error.trim();
    if (isHtmlErrorString(trimmed)) {
      const summary = extractHtmlErrorSummary(trimmed);
      console.error('[API HTML Error Response]', { status, summary });
      const htmlFriendlyMessage =
        status === 404
          ? 'الخدمة المطلوبة غير متوفرة حالياً على الخادم (404). يرجى التحقق من الخادم والمحاولة مرة أخرى.'
          : status && status >= 500
          ? 'حدث خطأ داخلي في الخادم. يرجى المحاولة مرة أخرى بعد قليل.'
          : 'حدث خطأ غير متوقع أثناء الاتصال بالخادم. يرجى المحاولة مرة أخرى.';
      return {
        message: htmlFriendlyMessage,
        fieldErrors,
        status,
        raw: trimmed,
      };
    }
    return {
      message: trimmed,
      fieldErrors,
      status,
      raw: error,
    };
  }

  // If error is an object (e.g. parsed JSON response from DRF)
  if (typeof error === 'object' && error !== null) {
    const errObj = error as Record<string, any>;

    if (errObj.status && typeof errObj.status === 'number') {
      status = errObj.status;
    }

    // 1. DRF { "detail": "..." } or { "detail": ["..."] }
    if (typeof errObj.detail === 'string') {
      message = errObj.detail;
      fieldErrors['detail'] = [errObj.detail];
    } else if (Array.isArray(errObj.detail) && errObj.detail.length > 0) {
      message = String(errObj.detail[0]);
      fieldErrors['detail'] = errObj.detail.map(String);
    }

    // 2. { "message": "..." } or { "message": ["..."] }
    if (typeof errObj.message === 'string') {
      message = errObj.message;
      fieldErrors['message'] = [errObj.message];
    } else if (Array.isArray(errObj.message) && errObj.message.length > 0) {
      message = String(errObj.message[0]);
      fieldErrors['message'] = errObj.message.map(String);
    }

    // 2b. { "error": "..." } or { "error": ["..."] }
    if (typeof errObj.error === 'string') {
      message = errObj.error;
      fieldErrors['error'] = [errObj.error];
    } else if (Array.isArray(errObj.error) && errObj.error.length > 0) {
      message = String(errObj.error[0]);
      fieldErrors['error'] = errObj.error.map(String);
    }

    // 3. DRF { "non_field_errors": ["..."] }
    if (Array.isArray(errObj.non_field_errors) && errObj.non_field_errors.length > 0) {
      message = String(errObj.non_field_errors[0]);
      fieldErrors['non_field_errors'] = errObj.non_field_errors.map(String);
    } else if (typeof errObj.non_field_errors === 'string') {
      message = errObj.non_field_errors;
      fieldErrors['non_field_errors'] = [errObj.non_field_errors];
    }

    // 4. Field-level validation errors { "email": ["..."], "password": ["..."] }
    let hasFieldErrors = false;
    for (const [key, value] of Object.entries(errObj)) {
      if (['detail', 'message', 'error', 'status', 'statusCode', 'non_field_errors'].includes(key)) {
        continue;
      }

      if (Array.isArray(value)) {
        const errorStrings = value.map((v) => (typeof v === 'string' ? v : JSON.stringify(v)));
        fieldErrors[key] = errorStrings;
        hasFieldErrors = true;
        // If message is still default, pick first field error for context
        if (message === 'An unexpected error occurred. Please try again.' && errorStrings.length > 0) {
          message = `${formatFieldName(key)}: ${errorStrings[0]}`;
        }
      } else if (typeof value === 'string') {
        fieldErrors[key] = [value];
        hasFieldErrors = true;
        if (message === 'An unexpected error occurred. Please try again.') {
          message = `${formatFieldName(key)}: ${value}`;
        }
      } else if (typeof value === 'object' && value !== null) {
        for (const [subKey, subVal] of Object.entries(value)) {
          const combinedKey = `${key}_${subKey}`;
          if (Array.isArray(subVal)) {
            const subErrors = subVal.map(String);
            fieldErrors[combinedKey] = subErrors;
            hasFieldErrors = true;
            if (message === 'An unexpected error occurred. Please try again.' && subErrors.length > 0) {
              message = `${formatFieldName(combinedKey)}: ${subErrors[0]}`;
            }
          } else if (typeof subVal === 'string') {
            fieldErrors[combinedKey] = [subVal];
            hasFieldErrors = true;
            if (message === 'An unexpected error occurred. Please try again.') {
              message = `${formatFieldName(combinedKey)}: ${subVal}`;
            }
          }
        }
      }
    }
  }

  // HTTP Status-specific overrides if message is still too generic
  if (status) {
    if (status === 400 && message === 'An unexpected error occurred. Please try again.') {
      message = 'بيانات الطلب غير صالحة. يرجى مراجعة البيانات المدخلة وإعادة المحاولة.';
    } else if (status === 401 && message === 'An unexpected error occurred. Please try again.') {
      message = 'انتهت صلاحية الجلسة أو ليست لديك صلاحية. يرجى تسجيل الدخول.';
    } else if (status === 403 && message === 'An unexpected error occurred. Please try again.') {
      message = 'ليست لديك صلاحية لتنفيذ هذا الإجراء.';
    } else if (status === 404 && message === 'An unexpected error occurred. Please try again.') {
      message = 'الخدمة المطلوبة غير متوفرة حالياً على الخادم (404). يرجى المحاولة مرة أخرى.';
    } else if (status === 409 && message === 'An unexpected error occurred. Please try again.') {
      message = 'يوجد تعارض مع الحالة الحالية للعنصر.';
    } else if (status === 429) {
      message = 'تم إرسال طلبات كثيرة. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
    } else if (status >= 500) {
      message = 'حدث خطأ داخلي في الخادم. يرجى المحاولة مرة أخرى بعد قليل.';
    }
  }

  return {
    message,
    fieldErrors,
    status,
    raw: error,
  };
}

function formatFieldName(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
