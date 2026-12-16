const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface CalendarDateParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  dateStr: string; // YYYY-MM-DD
  utcDate: Date; // Date.UTC(year, month - 1, day, 0, 0, 0, 0)
}

/**
 * Trả về các thành phần ngày/tháng/năm hiện tại theo múi giờ Việt Nam (UTC+7).
 */
export function getVnNowParts(baseDate: Date = new Date()) {
  const vnTime = new Date(baseDate.getTime() + VN_OFFSET_MS);
  const year = vnTime.getUTCFullYear();
  const month = vnTime.getUTCMonth() + 1;
  const day = vnTime.getUTCDate();
  const hour = vnTime.getUTCHours();
  const minute = vnTime.getUTCMinutes();
  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  return { year, month, day, hour, minute, dateStr, utcDate };
}

/**
 * Parse chuỗi ngày (YYYY-MM-DD hoặc ISO Date) thành UTC midnight chuẩn cho @db.Date
 * kèm kiểm tra tính hợp lệ lịch (ví dụ chặn 2026-02-31).
 */
export function parseCalendarDateToUtc(rawDate: any): CalendarDateParts | null {
  if (!rawDate) return null;
  if (rawDate instanceof Date) {
    if (isNaN(rawDate.getTime())) return null;
    const year = rawDate.getUTCFullYear();
    const month = rawDate.getUTCMonth() + 1;
    const day = rawDate.getUTCDate();
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      year,
      month,
      day,
      dateStr,
      utcDate: new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0))
    };
  }

  const s = String(rawDate).trim().split('T')[0].split(' ')[0];
  let year = 0;
  let month = 0;
  let day = 0;

  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(s)) {
    [year, month, day] = s.split(/[-/]/).map(Number);
  } else if (/^\d{1,2}[-/]\d{1,2}[-/]\d{4}$/.test(s)) {
    [day, month, year] = s.split(/[-/]/).map(Number);
  } else {
    const dt = new Date(rawDate);
    if (isNaN(dt.getTime())) return null;
    year = dt.getUTCFullYear();
    month = dt.getUTCMonth() + 1;
    day = dt.getUTCDate();
  }

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return null;

  const utcDate = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return null;
  }

  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { year, month, day, dateStr, utcDate };
}

/**
 * Tạo Date tương ứng 12:00 trưa VN (05:00Z) để truyền vào các hàm dùng local/UTC date an toàn.
 */
export function toVnMiddayDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day, 5, 0, 0, 0));
}

/**
 * Định dạng giờ:phút (HH:mm) theo múi giờ Việt Nam (UTC+7).
 */
export function formatVnTime(d: Date): string {
  const vn = new Date(d.getTime() + VN_OFFSET_MS);
  return `${String(vn.getUTCHours()).padStart(2, '0')}:${String(vn.getUTCMinutes()).padStart(2, '0')}`;
}

/**
 * Parse chuỗi datetime (từ input datetime-local không kèm timezone hoặc ISO string).
 * Nếu chuỗi không có offset (vd "2026-12-18T10:30"), mặc định hiểu là giờ Việt Nam (UTC+7)
 * để tránh bị server cloud (UTC+0) cộng thêm 7 tiếng.
 */
export function parseVnDateTime(raw: any): Date {
  if (raw instanceof Date) return raw;
  const s = String(raw || '').trim();
  if (!s) return new Date(NaN);

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) {
    const withSeconds = s.length === 16 ? `${s}:00` : s;
    return new Date(`${withSeconds}+07:00`);
  }
  return new Date(s);
}
