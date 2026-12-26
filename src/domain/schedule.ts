export const DAYS = [
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
  "Minggu",
] as const;

export type TimeRange = {
  id: string;
  day: string;
  start: string; // format "HH:MM", misal "19:00"
  end: string;   // format "HH:MM", misal "21:00"
};