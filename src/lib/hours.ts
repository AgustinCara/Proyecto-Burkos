import type { DayHours, Settings } from "./types";

const DAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const toMin = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

/** Horario por defecto: todos los días cerrado */
export function emptySchedule(): DayHours[] {
  return Array.from({ length: 7 }, () => ({ open: false, from: "19:00", to: "23:00" }));
}

/** Misma lógica que store_is_open() en la base de datos */
export function isOpenAt(s: Pick<Settings, "status_mode" | "schedule" | "timezone">, date = new Date()): boolean {
  if (s.status_mode === "open") return true;
  if (s.status_mode === "closed") return false;

  let day = date.getDay();
  let min = date.getHours() * 60 + date.getMinutes();
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: s.timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(date);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
    day = DAYS[get("weekday")] ?? day;
    min = (Number(get("hour")) % 24) * 60 + Number(get("minute"));
  } catch {
    /* zona horaria inválida: se usa la del dispositivo */
  }

  const today = s.schedule[day];
  const yesterday = s.schedule[(day + 6) % 7];
  if (today?.open) {
    const from = toMin(today.from), to = toMin(today.to);
    if (to > from ? min >= from && min < to : min >= from) return true;
  }
  // turno de ayer que cruzó la medianoche
  if (yesterday?.open && toMin(yesterday.to) <= toMin(yesterday.from) && min < toMin(yesterday.to)) return true;
  return false;
}
