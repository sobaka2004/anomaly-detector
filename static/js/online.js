"use strict";

window.OnlineModule = {
  stopOnlineLoop() {
    if (window.AppState.onlineTimer) {
      clearInterval(window.AppState.onlineTimer);
      window.AppState.onlineTimer = null;
    }
  },

  async startOnlineMode() {
    this.stopOnlineLoop();
    window.App.showChartScreen();

    window.DOMRefs.chartMeta.innerHTML = `
      <span class="meta-chip"><b>Режим:</b> Онлайн</span>
      <span class="meta-chip"><b>Источник:</b> API-эмуляция</span>
      <span class="meta-chip"><b>Метод:</b> ${window.AppState.selectedMethod}</span>
      <span class="meta-chip"><b>Статус:</b> <span id="online-status">идёт поток</span></span>
      <span class="meta-chip"><b>Точек:</b> <span id="online-count">0</span></span>
    `;
    window.DOMRefs.anomalyList.innerHTML = "";

    window.DOMRefs.btnStopOnline.classList.remove("hidden");
    window.DOMRefs.btnSaveOnline.classList.remove("hidden");
    window.DOMRefs.btnExportCsv.classList.remove("hidden");

    window.AppState.onlineMeasurements = [];
    window.AppState.currentChartMeasurements = [];
    window.StatsModule.resetMachineStats();
    window.ChartModule.initOnlineChart();

    await this.fetchOnlinePoint();
    window.AppState.onlineTimer = setInterval(() => this.fetchOnlinePoint(), 1000);
  },

  async fetchOnlinePoint() {
    try {
      const { res, data } = await window.Api.fetchOnlinePoint(window.AppState.selectedMethod);
      if (!res.ok || !window.AppState.chartInstance) return;

      window.AppState.onlineMeasurements.push(data);
      window.ChartModule.appendOnlinePoint(data);
      window.ChartModule.renderOnlineAnomalies();
      window.StatsModule.updateMachineStats(window.AppState.onlineMeasurements, true, false);

      const countEl = document.getElementById("online-count");
      if (countEl) countEl.textContent = String(window.AppState.onlineMeasurements.length);
    } catch {
      const statusEl = document.getElementById("online-status");
      if (statusEl) statusEl.textContent = "ошибка соединения";
    }
  },

  async saveOnlineSession() {
    if (!window.AppState.onlineMeasurements.length) {
      alert("Нет данных для сохранения");
      return;
    }

    try {
      const { res, data } = await window.Api.saveOnline(window.AppState.onlineMeasurements, window.AppState.selectedMethod);
      if (!res.ok) {
        alert(data.error || "Ошибка сохранения");
        return;
      }
      alert("Сессия сохранена в историю");
      await window.HistoryModule.loadHistory();
    } catch {
      alert("Сервер недоступен");
    }
  },
};