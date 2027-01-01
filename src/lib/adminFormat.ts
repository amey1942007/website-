/** Only plain web links are rendered as anchors: never javascript:, data: or other schemes. */
export function safeHref(link: string): string | null {
  const text = String(link ?? "").trim();
  return /^https?:\/\/[^\s]+$/i.test(text) ? text : null;
}

export function csvEscape(value: unknown) {
  let text = value == null ? "" : String(value);
  // Spreadsheet formula injection: a cell that starts with = + - @ (or a tab / CR) is read as text.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}
