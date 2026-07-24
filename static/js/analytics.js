/*
 * ForestShield AI - Chart.js Conflict Analytics Engine
 */

class AnalyticsDashboard {
  constructor() {
    this.hourlyChart = null;
    this.speciesChart = null;
  }

  initCharts(statsData) {
    const hourlyCtx = document.getElementById('hourlyChart');
    const speciesCtx = document.getElementById('speciesChart');

    if (hourlyCtx && !this.hourlyChart) {
      this.hourlyChart = new Chart(hourlyCtx, {
        type: 'bar',
        data: {
          labels: ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00'],
          datasets: [{
            label: 'Boundary Intrusion Attempts',
            data: [12, 18, 14, 4, 1, 0, 1, 2, 3, 7, 15, 21],
            backgroundColor: 'rgba(16, 185, 129, 0.7)',
            borderColor: '#10b981',
            borderWidth: 1,
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          plugins: { legend: { display: false } },
          scales: {
            y: { grid: { color: 'rgba(255,255,255,0.06)' }, ticks: { color: '#94a3b8' } },
            x: { grid: { display: false }, ticks: { color: '#94a3b8' } }
          }
        }
      });
    }

    if (speciesCtx && !this.speciesChart) {
      const breakdown = statsData.species_breakdown || { "Elephant": 42, "Leopard": 28, "Wild Boar": 18, "Tiger": 12 };
      this.speciesChart = new Chart(speciesCtx, {
        type: 'doughnut',
        data: {
          labels: Object.keys(breakdown),
          datasets: [{
            data: Object.values(breakdown),
            backgroundColor: ['#ef4444', '#f59e0b', '#e67e22', '#ff0055', '#2ecc71'],
            borderColor: '#0f172a',
            borderWidth: 3
          }]
        },
        options: {
          responsive: true,
          plugins: {
            legend: { position: 'bottom', labels: { color: '#f1f5f9', font: { family: 'Outfit' } } }
          }
        }
      });
    }
  }
}
