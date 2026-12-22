const XLSX = require('xlsx');

function toCSV(rows, headers) {
  if (!headers || headers.length === 0) {
    headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  }
  const escape = (val) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [headers.map(escape).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => escape(row[h])).join(','));
  }
  return lines.join('\r\n');
}

function toXLSXBuffer(sheets) {
  const wb = XLSX.utils.book_new();
  for (const { name, rows } of sheets) {
    const ws = XLSX.utils.json_to_sheet(rows && rows.length > 0 ? rows : [{ Info: 'No records for selected period' }]);
    XLSX.utils.book_append_sheet(wb, ws, String(name).slice(0, 31));
  }
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = { toCSV, toXLSXBuffer };
