import * as fs from 'fs';
import * as path from 'path';
import { InvoiceRecord, ParsedFileResult, PharmacyName } from '../types';
import { parseBelmarFile, isBelmarFile } from './belmar';
import { parseCurexaFile, isCurexaFile } from './curexa';
import { parseTPHFile, isTPHFile } from './tph';

export { parseBelmarFile, isBelmarFile } from './belmar';
export { parseCurexaFile, isCurexaFile } from './curexa';
export { parseTPHFile, isTPHFile } from './tph';

export function detectPharmacy(fileName: string, dirPath: string): PharmacyName | null {
  // First check parent directory name
  const parentDir = path.basename(path.dirname(dirPath)).toLowerCase();

  if (parentDir === 'belmar') return 'belmar';
  if (parentDir === 'curexa') return 'curexa';
  if (parentDir === 'tph') return 'tph';

  // Then check file name
  if (isBelmarFile(fileName)) return 'belmar';
  if (isCurexaFile(fileName)) return 'curexa';
  if (isTPHFile(fileName)) return 'tph';

  return null;
}

export function parseFile(filePath: string): ParsedFileResult | null {
  const fileName = path.basename(filePath);
  const dirPath = path.dirname(filePath);
  const pharmacy = detectPharmacy(fileName, dirPath);

  if (!pharmacy) {
    console.warn(`Could not detect pharmacy for file: ${fileName}`);
    return null;
  }

  try {
    switch (pharmacy) {
      case 'belmar':
        return parseBelmarFile(filePath);
      case 'curexa':
        return parseCurexaFile(filePath);
      case 'tph':
        return parseTPHFile(filePath);
      default:
        return null;
    }
  } catch (error) {
    console.error(`Error parsing file ${fileName}:`, error);
    return null;
  }
}

export function scanDataDirectory(dataDir: string): string[] {
  const files: string[] = [];

  function walk(dir: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);

      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (ext === '.csv' || ext === '.xlsx' || ext === '.xls') {
          // Skip duplicate/backup files (files with (1), (2) etc. in name)
          if (!/\(\d+\)\./.test(entry.name)) {
            files.push(fullPath);
          }
        }
      }
    }
  }

  walk(dataDir);
  return files;
}

export function loadAllInvoices(dataDir: string): InvoiceRecord[] {
  const files = scanDataDirectory(dataDir);
  const allRecords: InvoiceRecord[] = [];
  const seenInvoices = new Set<string>();

  for (const filePath of files) {
    const result = parseFile(filePath);
    if (!result) continue;

    // Deduplicate by invoice number + date + medication
    for (const record of result.records) {
      const key = `${record.pharmacy}-${record.invoiceNumber}-${record.invoiceDate.toISOString()}-${record.medicationName}`;

      if (!seenInvoices.has(key)) {
        seenInvoices.add(key);
        allRecords.push(record);
      }
    }
  }

  // Sort by date
  allRecords.sort((a, b) => a.invoiceDate.getTime() - b.invoiceDate.getTime());

  return allRecords;
}
