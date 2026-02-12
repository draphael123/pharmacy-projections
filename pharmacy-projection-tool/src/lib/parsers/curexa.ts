import * as XLSX from 'xlsx';
import * as path from 'path';
import { InvoiceRecord, ParsedFileResult } from '../types';

interface CurexaRow {
  // Common Belmar-style format (some Curexa files use this)
  'Invoice Number'?: string;
  'Invoice Date'?: string;
  'Medication Name'?: string;
  'Quantity'?: string | number;
  'Invoice Amount'?: string | number;
  'Patient Name'?: string;
  'Provider Name'?: string;

  // Curexa/Fountain specific format
  'Created'?: string;
  'Invoice #'?: string;
  'Description'?: string;
  'Total'?: string | number;
  'Unit Price'?: string | number;
  'Patient Last Name'?: string;
  'Patient First Name'?: string;
  'Prescribers'?: string;
  'Filled Date'?: string;
  'SKU'?: string;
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

function parseISODate(dateStr: string): Date | null {
  if (!dateStr) return null;

  // Handle ISO 8601 format: YYYY-MM-DDTHH:MM:SS EDT
  const cleaned = dateStr.replace(/\s*(EDT|EST|PDT|PST|UTC)$/i, '').trim();
  const date = new Date(cleaned);

  return isNaN(date.getTime()) ? null : date;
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

  // Exclude non-medication items
  const excludePatterns = [
    'shipping',
    'ship2day',
    'shipgnd',
    'dispense fee',
    'syringe',
    'needle',
    'alcohol prep',
    'alcohol pad',
    'sharps container',
    'biohazard',
  ];

  for (const pattern of excludePatterns) {
    if (lower.includes(pattern)) return false;
  }

  return true;
}

export function parseCurexaXLSX(filePath: string): InvoiceRecord[] {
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
        if (val.includes('invoice') || val.includes('created') || val.includes('location')) {
          headerRow = r;
          break;
        }
      }
    }
    if (headerRow > 0) break;
  }

  const rows = XLSX.utils.sheet_to_json<CurexaRow>(sheet, { range: headerRow });
  const records: InvoiceRecord[] = [];

  for (const row of rows) {
    // Determine format based on available columns
    let invoiceDate: Date | null = null;
    let medicationName: string = '';
    let amount: number = 0;
    let quantity: number = 0;
    let invoiceNumber: string = '';
    let patientName: string = '';
    let providerName: string = '';
    let unitPrice: number | undefined;

    // Check for Belmar-style format first
    if (row['Invoice Date'] && row['Medication Name']) {
      invoiceDate = parseUSDate(row['Invoice Date']);
      medicationName = row['Medication Name']?.trim() || '';
      amount = parseAmount(row['Invoice Amount']);
      quantity = parseQuantity(row['Quantity']);
      invoiceNumber = row['Invoice Number'] || '';
      patientName = row['Patient Name']?.trim() || '';
      providerName = row['Provider Name']?.trim() || '';
    }
    // Fountain/Curexa specific format
    else if (row['Created'] || row['Filled Date']) {
      invoiceDate = parseISODate(row['Created'] || '') || parseUSDate(row['Filled Date'] || '');
      medicationName = row['Description']?.trim() || '';
      amount = parseAmount(row['Total']);
      quantity = parseQuantity(row['Quantity']);
      invoiceNumber = row['Invoice #'] || '';
      unitPrice = parseAmount(row['Unit Price']);

      // Combine patient name fields
      const lastName = row['Patient Last Name']?.trim() || '';
      const firstName = row['Patient First Name']?.trim() || '';
      patientName = [firstName, lastName].filter(Boolean).join(' ');
      providerName = row['Prescribers']?.trim() || '';

      // Filter out non-medication items
      if (!isMedication(medicationName)) continue;
    }

    if (!invoiceDate) continue;
    if (!medicationName) continue;

    records.push({
      pharmacy: 'curexa',
      invoiceNumber,
      invoiceDate,
      medicationName,
      quantity,
      amount,
      patientName: patientName || undefined,
      providerName: providerName || undefined,
      unitPrice,
    });
  }

  return records;
}

export function parseCurexaFile(filePath: string): ParsedFileResult {
  const ext = path.extname(filePath).toLowerCase();

  if (ext !== '.xlsx' && ext !== '.xls') {
    throw new Error(`Unsupported file type: ${ext}. Curexa files should be Excel format.`);
  }

  const records = parseCurexaXLSX(filePath);
  const dates = records.map(r => r.invoiceDate.getTime()).filter(d => !isNaN(d));

  return {
    pharmacy: 'curexa',
    fileName: path.basename(filePath),
    records,
    recordCount: records.length,
    dateRange: {
      start: dates.length > 0 ? new Date(Math.min(...dates)) : new Date(),
      end: dates.length > 0 ? new Date(Math.max(...dates)) : new Date(),
    },
  };
}

export function isCurexaFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return (
    lower.includes('fountain') ||
    lower.includes('curexa') ||
    lower.includes('fountain_rx') ||
    lower.includes('fountain_itemized') ||
    lower.includes('fountain_fulfillment')
  );
}
