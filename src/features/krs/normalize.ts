export function normalizeCourseName(name: string) {
  return name
    .trim()
    .toLocaleLowerCase("id-ID")
    .replace(/[.\-,/()]+/g, " ")
    .replace(/\s+/g, " ");
}