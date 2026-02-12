import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import * as fs from 'fs';
import * as path from 'path';
import { InvoiceRecord, ParsedFileResult } from '../types';

interface TPHRow {
  'Created': string;
  'Invoice #': string;
  'Description': string;
  'Quantity': string | number;
  'Total': string | number;
  'Unit Price': string | number;
  'Patient Last Name': string;
  'Patient First Name': string;
  'Prescribers': string;
  'Filled Date': string;
  'Shipped Date': string;
  'SKU': string;
  'Line Item': string | number;
}

function parseISODate(dateStr: string): Date | null {
  if (!dateStr) return null;

  // Handle ISO 8601 format: YYYY-MM-DDTHH:MM:SS EDT
  const cleaned = dateStr.replace(/\s*(EDT|EST|PDT|PST|UTC)$/i, '').trim();
  const date = new Date(cleaned);

  return isNaN(date.getTime()) ? null : date;
}

function parseUSDate(dateStr: string): Date | null {
  if (!dateStr) return null;

  const cleaned = dateStr.split(' ')[0];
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

function isMedication(description: string): boolean {
  if (!description) return false;

  const lower = description.toLowerCase();

  // Exclude non-medication items (shipping, fees, supplies)
  const excludePatterns = [
    'shipping',
    'ship2day',
    'shipgnd',
    'ship gnd',
    '2nd day',
    'ground',
    'dispense fee',
    'syringe',
    'needle',
    'alcohol prep',
    'alcohol pad',
    'sharps container',
    'biohazard',
    'bacteriostatic water',
    'diluent',
  ];

  for (const pattern of excludePatterns) {
    if (lower.includes(pattern)) return false;
  }

  // Include if it looks like a medication
  const medicationPatterns = [
    'testosterone',
    'estradiol',
    'progesterone',
    'chorionic',
    'gonadotropin',
    'hcg',
    'clomiphene',
    'anastrozole',
    'sermorelin',
    'ipamorelin',
    'bpc-157',
    'pt-141',
    'melanotan',
    'semaglutide',
    'tirzepatide',
    'b12',
    'vitamin',
    'mg',
    'ml',
    'mcg',
  ];

  for (const pattern of medicationPatterns) {
    if (lower.includes(pattern)) return true;
  }

  // Default: include if not explicitly excluded
  return true;
}

export function parseTPHCSV(filePath: string): InvoiceRecord[] {
  const content = fs.readFileSync(filePath, 'utf-8');
  const records: InvoiceRecord[] = [];

  const result = Papa.parse<TPHRow>(content, {
    header: true,
    skipEmptyLines: true,
  });

  for (const row of result.data) {
    const description = row['Description']?.trim();
    if (!description) continue;
    if (!isMedication(description)) continue;

    // Try ISO date first, then US date
    let invoiceDate = parseISODate(row['Created']) || parseUSDate(row['Filled Date']);
    if (!invoiceDate) continue;

    const amount = parseAmount(row['Total']);
    const quantity = parseQuantity(row['Quantity']);
    const unitPrice = parseAmount(row['Unit Price']);

    const lastName = row['Patient Last Name']?.trim() || '';
    const firstName = row['Patient First Name']?.trim() || '';
    const patientName = [firstName, lastName].filter(Boolean).join(' ');

    records.push({
      pharmacy: 'tph',
      invoiceNumber: row['Invoice #'] || '',
      invoiceDate,
      medicationName: description,
      quantity,
      amount,
      patientName: patientName || undefined,
      providerName: row['Prescribers']?.trim() || undefined,
      unitPrice,
    });
  }

  return records;
}

export function parseTPHXLSX(filePath: string): InvoiceRecord[] {
  const workbook = XLSX.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];

  // Find header row
  const range = XLSX.utils.decode_range(sheet['!ref'] || 'A1');
  let headerRow = 0;

  for (let r = range.s.r; r <= Math.min(range.s.r + 10, range.e.r); r++) {
    for (let c = range.s.c; c <= Math.min(range.s.c + 5, range.e.c); c++) {
      const cell = sheet[XLSX.utils.encode_cell({ r, c })];
      if (cell && cell.v && typeof cell.v === 'string') {
        const val = cell.v.toLowerCase();
        if (val.includes('created') || val.includes('invoice')) {
          headerRow = r;
          break;
        }
      }
    }
    if (headerRow > 0) break;
  }

  const rows = XLSX.utils.sheet_to_json<TPHRow>(sheet, { range: headerRow });
  const records: InvoiceRecord[] = [];

  for (const row of rows) {
    const description = row['Description']?.trim();
    if (!description) continue;
    if (!isMedication(description)) continue;

    let invoiceDate = parseISODate(row['Created']) || parseUSDate(row['Filled Date']);
    if (!invoiceDate) continue;

    const amount = parseAmount(row['Total']);
    const quantity = parseQuantity(row['Quantity']);
    const unitPrice = parseAmount(row['Unit Price']);

    const lastName = row['Patient Last Name']?.trim() || '';
    const firstName = row['Patient First Name']?.trim() || '';
    const patientName = [firstName, lastName].filter(Boolean).join(' ');

    records.push({
      pharmacy: 'tph',
      invoiceNumber: row['Invoice #'] || '',
      invoiceDate,
      medicationName: description,
      quantity,
      amount,
      patientName: patientName || undefined,
      providerName: row['Prescribers']?.trim() || undefined,
      unitPrice,
    });
  }

  return records;
}

export function parseTPHFile(filePath: string): ParsedFileResult {
  const ext = path.extname(filePath).toLowerCase();
  let records: InvoiceRecord[];

  if (ext === '.csv') {
    records = parseTPHCSV(filePath);
  } else if (ext === '.xlsx' || ext === '.xls') {
    records = parseTPHXLSX(filePath);
  } else {
    throw new Error(`Unsupported file type: ${ext}`);
  }

  const dates = records.map(r => r.invoiceDate.getTime()).filter(d => !isNaN(d));

  return {
    pharmacy: 'tph',
    fileName: path.basename(filePath),
    records,
    recordCount: records.length,
    dateRange: {
      start: dates.length > 0 ? new Date(Math.min(...dates)) : new Date(),
      end: dates.length > 0 ? new Date(Math.max(...dates)) : new Date(),
    },
  };
}

export function isTPHFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();

  // TPH files often have random alphanumeric names
  // Check if it's not Belmar or Curexa
  const isBelmar = lower.includes('detailed_invoice') || lower.includes('belmar');
  const isCurexa = lower.includes('fountain') || lower.includes('curexa');

  if (isBelmar || isCurexa) return false;

  // Check for explicit TPH markers
  if (lower.includes('tph')) return true;

  // Random alphanumeric filename pattern (like JCZY331IZ3.csv)
  const baseName = path.basename(fileName, path.extname(fileName));
  const isAlphanumeric = /^[A-Z0-9]{8,12}$/i.test(baseName);

  return isAlphanumeric;
}
