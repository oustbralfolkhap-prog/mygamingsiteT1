// Generic multi-section CSV builder/downloader. Used by ReportsView.vue to
// turn an already-fetched report JSON into a spreadsheet-friendly file
// entirely client-side -- no backend export endpoint, no CSV library.

function escapeCsvCell(value) {
  const str = value === null || value === undefined ? '' : String(value)
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

// sections: [{ title: string, rows: (string|number)[][] }]
export function buildCsv(sections) {
  const lines = []
  for (const section of sections) {
    if (section.title) lines.push(escapeCsvCell(section.title))
    for (const row of section.rows) {
      lines.push(row.map(escapeCsvCell).join(','))
    }
    lines.push('')
  }
  return lines.join('\r\n')
}

export function downloadCsv(filename, sections) {
  const csv = buildCsv(sections)
  // BOM so Excel reliably detects UTF-8 instead of guessing a local codepage.
  const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
