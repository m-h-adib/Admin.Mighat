export const invalidInput = "اطلاعات واردشده معتبر نیست. موارد مشخص‌شده را بررسی کنید.";
export const invalidResponse = "ساختار پاسخ سرویس با اطلاعات مورد انتظار مطابقت ندارد.";
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly fields: Record<string, string> = {},
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const messages: Record<number, string> = {
  400: "درخواست معتبر نیست. اطلاعات را بررسی کنید.",
  401: "نشست شما پایان یافته است. دوباره وارد شوید.",
  403: "به این بخش دسترسی ندارید.",
  404: "موردی با این مشخصات پیدا نشد.",
  405: "روش ارسال درخواست پشتیبانی نمی‌شود.",
  408: "زمان پاسخ‌گویی سرویس به پایان رسید. دوباره تلاش کنید.",
  409: "اطلاعات تغییر کرده یا قبلاً ثبت شده است. فهرست را به‌روز کنید.",
  413: "حجم فایل بیشتر از حد مجاز است.",
  415: "قالب فایل یا داده پشتیبانی نمی‌شود.",
  422: invalidInput,
  429: "درخواست‌های زیادی ارسال شده است. کمی بعد دوباره تلاش کنید.",
  500: "در پردازش درخواست خطایی رخ داد. کمی بعد دوباره تلاش کنید.",
  502: "پاسخ معتبری از سرویس دریافت نشد.",
  503: "ارتباط با سرویس برقرار نشد. کمی بعد دوباره تلاش کنید.",
  504: "سرویس در زمان مقرر پاسخ نداد. دوباره تلاش کنید.",
};

export function messageFor(status: number, raw?: unknown) {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (
    status < 500 &&
    status !== 401 &&
    status !== 403 &&
    text.length <= 400 &&
    /[\u0621-\u06cc]/.test(text) &&
    !/<[^>]*>|Bearer |Exception|stack trace/i.test(text)
  )
    return text;
  if (status < 500 && text) {
    if (/required|must not be empty/i.test(text)) return "تکمیل این مقدار الزامی است.";
    if (/already exists|duplicate/i.test(text)) return messages[409];
    if (/not found/i.test(text)) return messages[404];
    if (/invalid (file|extension)/i.test(text)) return messages[415];
  }
  return messages[status] ?? "انجام درخواست ممکن نشد. دوباره تلاش کنید.";
}

export function asApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError"))
    return new ApiError(504, messageFor(504));
  return new ApiError(503, messageFor(503));
}
