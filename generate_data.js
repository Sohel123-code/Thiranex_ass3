const fs = require('fs');
const path = require('path');

const datasetsDir = path.join(__dirname, 'datasets');
if (!fs.existsSync(datasetsDir)) {
  fs.mkdirSync(datasetsDir);
}

// 1. Generate Weather Data (Daily Temperature for 365 Days)
// Cycle: Sine wave over 365 days, mean=18C, amp=12C, random variation.
const weatherRows = ['Date,Temperature'];
const startWeatherDate = new Date('2025-01-01');
for (let i = 0; i < 365; i++) {
  const currentDate = new Date(startWeatherDate);
  currentDate.setDate(startWeatherDate.getDate() + i);
  const dateStr = currentDate.toISOString().split('T')[0];

  // Sine wave representing seasonal variations (cold in Jan, warm in Jul, cold in Dec)
  // Shift wave so minimum is around Jan (day 15-20) and max is around July (day 190-200)
  const angle = (2 * Math.PI * (i - 110)) / 365;
  let temp = 18 + 12 * Math.sin(angle) + (Math.random() * 4 - 2);
  temp = Math.round(temp * 10) / 10;

  // Insert a few missing values (empty strings) to show cleaning features (approx 3% rate)
  if (i > 0 && i < 364 && Math.random() < 0.03) {
    weatherRows.push(`${dateStr},`);
  } else {
    weatherRows.push(`${dateStr},${temp}`);
  }
}
fs.writeFileSync(path.join(datasetsDir, 'weather_data.csv'), weatherRows.join('\n'));
console.log('Created weather_data.csv');

// 2. Generate Stock Prices (Daily for 180 Days)
// Random walk with positive drift: price_t = price_{t-1} + drift + noise
const stockRows = ['Date,Close'];
const startStockDate = new Date('2025-01-01');
let currentPrice = 120.0;
const drift = 0.15; // upward drift
for (let i = 0; i < 180; i++) {
  // Stock market is open Monday-Friday only
  const currentDate = new Date(startStockDate);
  currentDate.setDate(startStockDate.getDate() + i);
  const dayOfWeek = currentDate.getDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    continue; // skip weekends
  }
  const dateStr = currentDate.toISOString().split('T')[0];

  // Price calculation
  const noise = (Math.random() - 0.48) * 3; // slightly biased random noise
  currentPrice = currentPrice + drift + noise;
  if (currentPrice < 10) currentPrice = 10; // floor
  let priceVal = Math.round(currentPrice * 100) / 100;

  // Occasional outlier or missing value (approx 2% missing rate)
  if (Math.random() < 0.02) {
    stockRows.push(`${dateStr},`);
  } else {
    stockRows.push(`${dateStr},${priceVal}`);
  }
}
fs.writeFileSync(path.join(datasetsDir, 'stock_data.csv'), stockRows.join('\n'));
console.log('Created stock_data.csv');
