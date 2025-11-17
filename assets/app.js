/* Simplified radiative model with interactive controls and charts */
const SOLAR_CONSTANT = 1361; // W/m^2
const TOA_MEAN = SOLAR_CONSTANT / 4; // ~340 W/m^2

const TYPE_PARAMS = {
  low_thick: { label: "Low, thick", albedoIncrement: 0.30, lwFactor: 8 },
  mid: { label: "Mid-level", albedoIncrement: 0.18, lwFactor: 14 },
  high_thin: { label: "High, thin", albedoIncrement: 0.06, lwFactor: 28 },
};

const BASE_CLEAR_ALBEDO = 0.15; // clear-sky + surface

function clamp01(x) { return Math.max(0, Math.min(1, x)); }

function compute(creInput) {
  const { coverFrac, typeKey } = creInput;
  const params = TYPE_PARAMS[typeKey];

  // Simple albedo mixing: alpha = base + cloudContribution
  const alpha = clamp01(BASE_CLEAR_ALBEDO + coverFrac * params.albedoIncrement);

  // Shortwave absorbed at TOA (positive down)
  const swAbs = (1 - alpha) * TOA_MEAN;

  // Shortwave CRE is the change from clear-sky absorption to cloudy
  const swAbsClear = (1 - BASE_CLEAR_ALBEDO) * TOA_MEAN;
  const creSW = swAbs - swAbsClear; // typically negative

  // Longwave CRE: parameterized as positive forcing with cover and type
  const creLW = coverFrac * params.lwFactor; // W/m^2

  const netCRE = creSW + creLW;

  return { alpha, swAbs, creSW, creLW, netCRE };
}

function fmt(n) { return (Math.round(n * 10) / 10).toFixed(1); }

// DOM bindings
const cover = document.getElementById('cover');
const coverVal = document.getElementById('coverVal');
const ctype = document.getElementById('ctype');
const swCre = document.getElementById('swCre');
const lwCre = document.getElementById('lwCre');
const netCre = document.getElementById('netCre');
const swAbs = document.getElementById('swAbs');
const year = document.getElementById('year');
if (year) year.textContent = String(new Date().getFullYear());

// Charts
const creCtx = document.getElementById('creChart');
const barsCtx = document.getElementById('barsChart');

let lineChart, barChart;

function initCharts() {
  const labels = Array.from({ length: 101 }, (_, i) => i);
  const swSeries = labels.map(v => compute({ coverFrac: v/100, typeKey: ctype.value }).creSW);
  const lwSeries = labels.map(v => compute({ coverFrac: v/100, typeKey: ctype.value }).creLW);
  const netSeries = labels.map(v => compute({ coverFrac: v/100, typeKey: ctype.value }).netCRE);

  lineChart = new Chart(creCtx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'SW CRE (W/m?)', data: swSeries, borderColor: '#3a86ff', backgroundColor: 'rgba(58,134,255,0.2)', tension: 0.25 },
        { label: 'LW CRE (W/m?)', data: lwSeries, borderColor: '#2dd4bf', backgroundColor: 'rgba(45,212,191,0.2)', tension: 0.25 },
        { label: 'Net CRE (W/m?)', data: netSeries, borderColor: '#fbbf24', backgroundColor: 'rgba(251,191,36,0.2)', tension: 0.25 },
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        x: { title: { display: true, text: 'Cloud cover (%)', color: '#9fb3c8' }, ticks: { color: '#9fb3c8' } },
        y: { title: { display: true, text: 'W/m?', color: '#9fb3c8' }, ticks: { color: '#9fb3c8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
      },
      plugins: { legend: { labels: { color: '#e6edf3' } } }
    }
  });

  barChart = new Chart(barsCtx, {
    type: 'bar',
    data: {
      labels: ['SW CRE', 'LW CRE', 'Net CRE'],
      datasets: [{
        label: 'W/m?',
        data: [0,0,0],
        backgroundColor: ['#3a86ff', '#2dd4bf', '#fbbf24']
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: { title: { display: true, text: 'W/m?', color: '#9fb3c8' }, ticks: { color: '#9fb3c8' }, grid: { color: 'rgba(255,255,255,0.05)' } },
        x: { ticks: { color: '#9fb3c8' } }
      },
      plugins: { legend: { labels: { color: '#e6edf3' } } }
    }
  });
}

function updateUI() {
  const coverFrac = Number(cover.value) / 100;
  coverVal.textContent = String(Math.round(coverFrac * 100));
  const res = compute({ coverFrac, typeKey: ctype.value });

  swCre.textContent = fmt(res.creSW);
  lwCre.textContent = fmt(res.creLW);
  netCre.textContent = fmt(res.netCRE);
  swAbs.textContent = fmt(res.swAbs);

  // Update bar chart
  if (barChart) {
    barChart.data.datasets[0].data = [res.creSW, res.creLW, res.netCRE];
    barChart.update();
  }

  // Update lines for current type
  if (lineChart) {
    const labels = lineChart.data.labels;
    lineChart.data.datasets[0].data = labels.map(v => compute({ coverFrac: v/100, typeKey: ctype.value }).creSW);
    lineChart.data.datasets[1].data = labels.map(v => compute({ coverFrac: v/100, typeKey: ctype.value }).creLW);
    lineChart.data.datasets[2].data = labels.map(v => compute({ coverFrac: v/100, typeKey: ctype.value }).netCRE);
    lineChart.update();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  initCharts();
  cover.addEventListener('input', updateUI);
  ctype.addEventListener('change', updateUI);
  updateUI();
});
