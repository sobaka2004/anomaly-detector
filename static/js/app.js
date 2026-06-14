"use strict";

window.App = {
  navigate(uploadId, mode = "chart") {
    if (mode === "online") {
      location.hash = "online";
      return;
    }
    location.hash = uploadId ? `chart/${uploadId}` : "";
  },

  setActiveTab(mode) {
    if (mode === "online") {
      window.DOMRefs.tabOnline?.classList.add("is-active");
      window.DOMRefs.tabUpload?.classList.remove("is-active");
    } else {
      window.DOMRefs.tabUpload?.classList.add("is-active");
      window.DOMRefs.tabOnline?.classList.remove("is-active");
    }
  },

  syncSelectedMethod() {
    window.AppState.selectedMethod = window.DOMRefs.methodSelect?.value || "iqr";
  },

  showUploadScreen() {
    window.OnlineModule.stopOnlineLoop();
    window.DOMRefs.btnStopOnline.classList.add("hidden");
    window.DOMRefs.btnSaveOnline.classList.add("hidden");
    window.DOMRefs.btnExportCsv.classList.add("hidden");
    window.StatsModule.resetMachineStats();

    window.DOMRefs.chartScreen.classList.add("hidden");
    window.DOMRefs.uploadScreen.classList.remove("hidden");
    window.DOMRefs.uploadError.textContent = "";
    if (window.DOMRefs.fileInput) window.DOMRefs.fileInput.value = "";
  },

  showChartScreen() {
    window.DOMRefs.uploadScreen.classList.add("hidden");
    window.DOMRefs.chartScreen.classList.remove("hidden");
  },

  handleRoute() {
    const hash = location.hash.slice(1);

    if (hash === "online") {
      this.setActiveTab("online");
      this.syncSelectedMethod();
      window.OnlineModule.startOnlineMode();
      return;
    }

    if (hash.startsWith("chart/")) {
      const uid = hash.slice(6);
      this.setActiveTab("upload");
      this.loadChart(uid);
    } else {
      this.setActiveTab("upload");
      this.showUploadScreen();
    }
  },

  async loadChart(uploadId) {
    window.OnlineModule.stopOnlineLoop();
    window.DOMRefs.btnStopOnline.classList.add("hidden");
    window.DOMRefs.btnSaveOnline.classList.add("hidden");
    window.DOMRefs.btnExportCsv.classList.remove("hidden");
    window.StatsModule.resetMachineStats();

    this.showChartScreen();
    window.DOMRefs.chartMeta.innerHTML = '<div class="spinner"></div>';
    window.DOMRefs.anomalyList.innerHTML = "";
    window.ChartModule.destroyChart();

    try {
      const { res, data } = await window.Api.fetchChart(uploadId);
      if (!res.ok) {
        window.ChartModule.showError("Данные не найдены.");
        return;
      }
      window.ChartModule.renderHistoryChart(data);
    } catch {
      window.ChartModule.showError("Не удалось загрузить данные.");
    }
  },

  showSpinnerInCard() {
    const el = document.createElement("div");
    el.className = "spinner";
    el.id = "upload-spinner";
    window.DOMRefs.dropZone.after(el);
    window.DOMRefs.dropZone.classList.add("hidden");
    return el;
  },

  removeSpinner(el) {
    if (el) el.remove();
    window.DOMRefs.dropZone.classList.remove("hidden");
  },

  async uploadFile(file) {
    window.DOMRefs.uploadError.textContent = "";

    if (!file.name.toLowerCase().endsWith(".csv")) {
      window.DOMRefs.uploadError.textContent = "Поддерживаются только CSV-файлы.";
      return;
    }

    this.syncSelectedMethod();
    const spinner = this.showSpinnerInCard();

    try {
      const { res, data } = await window.Api.uploadFile(file, window.AppState.selectedMethod);
      if (!res.ok) {
        window.DOMRefs.uploadError.textContent = data.error || "Ошибка загрузки.";
        this.removeSpinner(spinner);
        return;
      }

      this.removeSpinner(spinner);
      this.navigate(data.upload_id);
    } catch {
      window.DOMRefs.uploadError.textContent = "Сервер недоступен.";
      this.removeSpinner(spinner);
    }
  },

  getCurrentDatasetForExport() {
    if (location.hash.slice(1) === "online") {
      return {
        filename: `online_export_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`,
        measurements: window.AppState.onlineMeasurements,
      };
    }

    if (!window.AppState.currentChartMeasurements.length) {
      return null;
    }

    return {
      filename: `chart_export_${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.csv`,
      measurements: window.AppState.currentChartMeasurements,
    };
  },

  exportMeasurementsToCsv(filename, measurements) {
    if (!measurements || !measurements.length) {
      alert("Нет данных для экспорта");
      return;
    }

    const header = "timestamp,value,is_anomaly";
    const rows = measurements.map(m => {
      const ts = String(m.timestamp ?? "").replace(/\"/g, '""');
      const val = String(m.value ?? "");
      const anom = String(Number(m.is_anomaly) === 1 ? 1 : 0);
      return `"${ts}",${val},${anom}`;
    });

    const csv = [header, ...rows].join("\n");
    window.downloadTextFile(filename, csv, "text/csv;charset=utf-8;");
  },

  bindEvents() {
    const d = window.DOMRefs;

    window.addEventListener("hashchange", () => this.handleRoute());

    d.fileInput?.addEventListener("change", () => {
      if (d.fileInput.files.length) this.uploadFile(d.fileInput.files[0]);
    });

    d.dropZone?.addEventListener("dragover", e => {
      e.preventDefault();
      d.dropZone.classList.add("drag-over");
    });

    d.dropZone?.addEventListener("dragleave", () => {
      d.dropZone.classList.remove("drag-over");
    });

    d.dropZone?.addEventListener("drop", e => {
      e.preventDefault();
      d.dropZone.classList.remove("drag-over");
      const file = e.dataTransfer.files[0];
      if (file) this.uploadFile(file);
    });

    d.tabUpload?.addEventListener("click", () => this.navigate(null));
    d.tabOnline?.addEventListener("click", () => this.navigate(null, "online"));
    d.btnBack?.addEventListener("click", () => this.navigate(null));

    d.btnHistory?.addEventListener("click", () => window.HistoryModule.openHistory());
    d.btnCloseHist?.addEventListener("click", () => window.HistoryModule.closeHistory());
    d.overlay?.addEventListener("click", () => window.HistoryModule.closeHistory());
    d.btnSearch?.addEventListener("click", () => window.HistoryModule.loadHistory());

    d.btnReset?.addEventListener("click", () => {
      d.filterFrom.value = "";
      d.filterTo.value = "";
      window.HistoryModule.loadHistory();
    });

    d.btnClearHistory?.addEventListener("click", () => window.HistoryModule.clearHistory());

    d.btnStopOnline?.addEventListener("click", () => {
      window.OnlineModule.stopOnlineLoop();
      const statusEl = document.getElementById("online-status");
      if (statusEl) statusEl.textContent = "остановлено";
      window.StatsModule.updateMachineStats(window.AppState.onlineMeasurements, true, true);
    });

    d.btnSaveOnline?.addEventListener("click", () => window.OnlineModule.saveOnlineSession());

    d.btnExportCsv?.addEventListener("click", () => {
      const data = this.getCurrentDatasetForExport();
      if (!data) {
        alert("Нет данных для экспорта");
        return;
      }
      this.exportMeasurementsToCsv(data.filename, data.measurements);
    });

    d.methodSelect?.addEventListener("change", () => {
      this.syncSelectedMethod();
      if (location.hash.slice(1) === "online") {
        window.OnlineModule.startOnlineMode();
      }
    });

    d.btnMethodHelp?.addEventListener("click", () => {
      d.methodHelp?.classList.toggle("hidden");
    });
  },

  init() {
    this.bindEvents();
    this.syncSelectedMethod();
    this.handleRoute();
  },
};

window.App.init();