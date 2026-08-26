/** Escapes a value for CSV: quotes wrap it, inner quotes double. */
function cell(value: string | number): string {
  const text = String(value ?? '')
  return /[";\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/**
 * Semicolon-separated with a UTF-8 BOM — that is what Excel in pt-BR expects,
 * and without the BOM accented names arrive mangled.
 */
export function downloadCsv(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const lines = [headers.map(cell).join(';'), ...rows.map((row) => row.map(cell).join(';'))]
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()

  URL.revokeObjectURL(url)
}
