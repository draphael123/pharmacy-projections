import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import * as fs from 'fs';
import * as path from 'path';
import { InvoiceRecord, ParsedFileResult } from '../types';

interface BelmarRow {
  'Invoice Number': string;
  'Invoice Date': string;
  'Medication Name': string;
  'Quantity': string | number;
  'Invoice Amount': string | number;
  'Patient Name': string;
  'Provider Name': string;
  'Order Number': string;
  'Date Shipped': string;
}

function parseUSDate(dateStr: string): Date | null {
  if (!dateStr) return null;

  // Handle MM/DD/YYYY or MM/DD/YYYY HH:MM:SS format
  const cleaned = dateStr.split(' ')[0]; // Remove time portion
  const parts = cleaned.split('/');

  if (parts.length === 3) {
    const month = parseInt(parts[0], 10) - 1;
    const day = parseInt(parts[1], 10);
    const year = parseInt(parts[2], 10);

    if (!isNaN(month) && !isNaN(day) && !isNaN(year)) {
      return new Date(year, month, day);
    }
  }

  return null;
}

function parseAmount(value: string | number | undefined): number {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return value;
  if (!value) return 0;

  // Remove currency symbols and commas
  const cleaned = value.toString().replace(/[$,]/g, '').trim();
  const parsed = parseFloat(cleaned);
  return isNaN(parsed) ? 0 : parsed;
}

function parseQuantity(value: string | number | undefined): number {
  if (value === undefined || value === null) return 0;
  if (typeof value === 'number') return value;
  if (!value) return 0;

  const parsed = parseFloat(value.toString().trim());
  return isNaN(parsed) ? 0 : parsed;
}

export function parseBelmarCSV(filePath: string): InvoiceRecord[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const records: InvoiceRecord[] = [];

  const result = Papa.parse<BelmarRow>(content, {
    header: true,
    skipEmptyLines: true,
  });

  for (const row of result.data) {
    const invoiceDate = parseUSDate(row['Invoice Date']);
    if (!invoiceDate) continue;

    const medicationName = row['Medication Name']?.trim();
    if (!medicationName) continue;

    const amount = parseAmount(row['Invoice Amount']);
    const quantity = parseQuantity(row['Quantity']);

    records.push({
      pharmacy: 'belmar',
      invoiceNumber: row['Invoice Number'] || '',
      invoiceDate,
      medicationName,
      quantity,
      amount,
      patientName: row['Patient Name']?.trim(),
      providerName: row['Provider Name']?.trim(),
    });
  }

  return records;
}

export function parseBelmarXLSX(filePath: string): InvoiceRecord[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];

  // Find header row (may not be first row)
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
  let headerRow = 0;

  for (let r = range.s.r; r <= Math.min(range.s.r + 5, range.e.r); r++) {
    const cell = sheet[XLSX.utils.encode_cell({ r, c: 0 })];
    if (cell && cell.v && typeof cell.v === 'string') {
      const val = cell.v.toLowerCase();
      if (val.includes('location') || val.includes('invoice')) {
        headerRow = r;
        break;
      }
    }
  }

  const rows = XLSX.utils.sheet_to_json<BelmarRow>(sheet, { range: headerRow });
  const records: InvoiceRecord[] = [];

  for (const row of rows) {
    const invoiceDate = parseUSDate(row['Invoice Date']);
    if (!invoiceDate) continue;

    const medicationName = row['Medication Name']?.trim();
    if (!medicationName) continue;

    const amount = parseAmount(row['Invoice Amount']);
    const quantity = parseQuantity(row['Quantity']);

    records.push({
      pharmacy: 'belmar',
      invoiceNumber: row['Invoice Number'] || '',
      invoiceDate,
      medicationName,
      quantity,
      amount,
      patientName: row['Patient Name']?.trim(),
      providerName: row['Provider Name']?.trim(),
    });
  }

  return records;
}

export function parseBelmarFile(filePath: string): ParsedFileResult {
  const ext = path.extname(filePath).toLowerCase();
  let records: InvoiceRecord[];

  if (ext === '.csv') {
    records = parseBelmarCSV(filePath);
  } else if (ext === '.xlsx' || ext === '.xls') {
    records = parseBelmarXLSX(filePath);
  } else {
    throw new Error(`Unsupported file type: ${ext}`);
  }

  const dates = records.map(r => r.invoiceDate.getTime()).filter(d => !isNaN(d));

  return {
    pharmacy: 'belmar',
    fileName: path.basename(filePath),
    records,
    recordCount: records.length,
    dateRange: {
      start: new Date(Math.min(...dates)),
      end: new Date(Math.max(...dates)),
    },
  };
}

export function isBelmarFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.includes('detailed_invoice_transactions') ||
    lower.includes('belmar') ||
    (lower.includes('invoice') && lower.includes('report'))
  );
}
