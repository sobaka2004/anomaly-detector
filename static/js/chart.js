"use strict";

window.ChartModule = {
  destroyChart() {
    if (window.AppState.chartInstance) {
      window.AppState.chartInstance.destroy();
      window.AppState.chartInstance = null;
    }
  },

  initOnlineChart() {
    const canvas = window.DOMRefs.chartCanvas;
    if (!canvas) return;
    this.destroyChart();

    const ctx = canvas.getContext("2d");
    window.AppState.chartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            label: "Вибрация, мм/с",
            data: [],
            borderColor: "#5b6ef5",
            borderWidth: 1.5,
            pointBackgroundColor: [],
            pointBorderColor: [],
            pointRadius: [],
            pointHoverRadius: 7,
            tension: 0.3,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        animation: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label(ctx) {
                const point = window.AppState.onlineMeasurements[ctx.dataIndex];
                if (!point) return ` ${ctx.parsed.y} мм/с`;
                return Number(point.is_anomaly) === 1
                  ? ` ${ctx.parsed.y} мм/с ⚠️ аномалия`
                  : ` ${ctx.parsed.y} мм/с`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: "#7b80a0",
              maxTicksLimit: 12,
              maxRotation: 35,
              font: { size: 11 },
            },
            grid: { color: "#2e3148" },
          },
          y: {
            title: {
              display: true,
              text: "мм/с",
              color: "#7b80a0",
            },
            ticks: { color: "#7b80a0", font: { size: 11 } },
            grid: { color: "#2e3148" },
          },
        },
      },
    });
  },

  appendOnlinePoint(point) {
    const chart = window.AppState.chartInstance;
    if (!chart) return;

    const ds = chart.data.datasets[0];
    chart.data.labels.push(point.timestamp);
    ds.data.push(point.value);
    ds.pointBackgroundColor.push(point.is_anomaly ? "#f05050" : "#5b6ef5");
    ds.pointBorderColor.push(point.is_anomaly ? "#ff2020" : "#5b6ef5");
    ds.pointRadius.push(point.is_anomaly ? 6 : 3);
    chart.update();
  },

  renderHistoryChart(data) {
    const { chartMeta, anomalyList, chartCanvas } = window.DOMRefs;
    const { upload, measurements } = data;
    window.AppState.currentChartMeasurements = measurements;

    chartMeta.innerHTML = `
      <span class="meta-chip"><b>Файл:</b> ${window.esc(upload.filename)}</span>
      <span class="meta-chip"><b>Загружен:</b> ${window.fmtDate(upload.upload_time)}</span>
      <span class="meta-chip"><b>Строк:</b> ${upload.row_count}</span>
      <span class="meta-chip"><b>Метод:</b> ${window.esc(upload.method_name || "IQR")}</span>
      <span class="meta-chip"><b>Параметр:</b> вибрация шпиндельного узла, мм/с</span>
      <span class="meta-chip"><b>Аномалий:</b> <b style="color:var(--danger)">${upload.anomaly_count}</b></span>
    `;

    const labels = measurements.map(m => m.timestamp);
    const values = measurements.map(m => m.value);
    const isAnomaly = measurements.map(m => Number(m.is_anomaly) === 1);
    const pointColors = isAnomaly.map(a => (a ? "#f05050" : "#5b6ef5"));
    const pointRadii = isAnomaly.map(a => (a ? 6 : 3));
    const pointBorder = isAnomaly.map(a => (a ? "#ff2020" : "#5b6ef5"));

    this.destroyChart();
    const ctx = chartCanvas.getContext("2d");

    window.AppState.chartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Вибрация, мм/с",
            data: values,
            borderColor: "#5b6ef5",
            borderWidth: 1.5,
            pointBackgroundColor: pointColors,
            pointBorderColor: pointBorder,
            pointRadius: pointRadii,
            pointHoverRadius: 8,
            tension: 0.3,
            fill: false,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: true,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label(ctx) {
                const val = ctx.parsed.y;
                const anom = isAnomaly[ctx.dataIndex];
                return anom ? ` ${val} мм/с аномалия` : ` ${val} мм/с`;
              },
            },
          },
        },
        scales: {
          x: {
            ticks: {
              color: "#7b80a0",
              maxTicksLimit: 12,
              maxRotation: 35,
              font: { size: 11 },
            },
            grid: { color: "#2e3148" },
          },
          y: {
            title: {
              display: true,
              text: "мм/с",
              color: "#7b80a0",
            },
            ticks: { color: "#7b80a0", font: { size: 11 } },
            grid: { color: "#2e3148" },
          },
        },
      },
    });

    const anomalies = measurements.filter(m => Number(m.is_anomaly) === 1);
    window.StatsModule.updateMachineStats(measurements, false, false);

    if (!anomalies.length) {
      anomalyList.innerHTML = "";
      return;
    }

    let html = `<p class="anomaly-list__title">Аномальные значения вибрации (${anomalies.length})</p>
    <table class="anomaly-table">
      <thead><tr><th>#</th><th>Время</th><th>Вибрация, мм/с</th><th></th></tr></thead>
      <tbody>`;

    anomalies.forEach((m, i) => {
      html += `<tr>
        <td>${i + 1}</td>
        <td>${window.esc(m.timestamp)}</td>
        <td>${m.value}</td>
        <td><span class="anomaly-badge">аномалия</span></td>
      </tr>`;
    });

    html += `</tbody></table>`;
    anomalyList.innerHTML = html;
  },

  renderOnlineAnomalies() {
    const anomalies = window.AppState.onlineMeasurements.filter(m => Number(m.is_anomaly) === 1);
    const { anomalyList } = window.DOMRefs;

    if (!anomalies.length) {
      anomalyList.innerHTML = "";
      return;
    }

    let html = `<p class="anomaly-list__title">Аномальные значения вибрации (${anomalies.length})</p>
    <table class="anomaly-table">
      <thead><tr><th>#</th><th>Время</th><th>Вибрация, мм/с</th><th></th></tr></thead>
      <tbody>`;

    anomalies.forEach((m, i) => {
      html += `<tr>
        <td>${i + 1}</td>
        <td>${window.esc(m.timestamp)}</td>
        <td>${m.value}</td>
        <td><span class="anomaly-badge">аномалия</span></td>
      </tr>`;
    });

    html += `</tbody></table>`;
    anomalyList.innerHTML = html;
  },

  showError(msg) {
    window.DOMRefs.chartMeta.innerHTML = `<p style="color:var(--danger)">${window.esc(msg)}</p>`;
  },
};
