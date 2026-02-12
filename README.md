# Pharmacy Projections

A Next.js application for managing and projecting pharmacy data from multiple sources including Belmar, Curexa, and TPH.

## Features

- Interactive data visualization
- Weekly and monthly reporting
- Multi-source pharmacy data integration
- Modern React-based UI with TypeScript

## Project Structure

```
pharmacy-projection-tool/
├── src/
│   ├── app/          # Next.js app directory
│   ├── components/   # React components
│   └── lib/          # Utility functions and helpers
├── public/           # Static assets
└── package.json      # Dependencies
```

## Getting Started

### Prerequisites

- Node.js 18+ 
- npm or yarn

### Installation

```bash
cd pharmacy-projection-tool
npm install
```

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the application.

### Build

```bash
npm run build
```

### Production

```bash
npm start
```

## Technology Stack

- **Framework:** Next.js 14+
- **Language:** TypeScript
- **Styling:** CSS Modules / Tailwind CSS
- **Package Manager:** npm

## Data Structure

The project organizes pharmacy data by:
- Month (September - February)
- Week (e.g., Week of 12-1)
- Source (Belmar, Curexa, TPH)

*Note: Raw data files (.xlsx, .csv) are excluded from version control for security purposes.*

## License

Private - All Rights Reserved

