'use client';

import { PharmacyName } from '@/lib/types';

interface PharmacySelectorProps {
  value: PharmacyName | 'all';
  onChange: (value: PharmacyName | 'all') => void;
}

const PHARMACY_OPTIONS: { value: PharmacyName | 'all'; label: string }[] = [
  { value: 'all', label: 'All Pharmacies' },
  { value: 'belmar', label: 'Belmar' },
  { value: 'curexa', label: 'Curexa' },
  { value: 'tph', label: 'TPH' },
];

export default function PharmacySelector({ value, onChange }: PharmacySelectorProps) {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="pharmacy-select" className="text-sm font-medium text-gray-700">
        Pharmacy:
      </label>
      <select
        id="pharmacy-select"
        value={value}
        onChange={(e) => onChange(e.target.value as PharmacyName | 'all')}
        className="block w-40 rounded-md border-gray-300 shadow-sm focus:border-blue-500 focus:ring-blue-500 sm:text-sm bg-white px-3 py-2 border"
      >
        {PHARMACY_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
