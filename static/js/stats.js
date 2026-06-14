"use strict";

window.StatsModule = {
  resetMachineStats() {
    const d = window.DOMRefs;
    d.machineStatusCard?.classList.remove("is-live", "is-warning", "is-stopped", "is-danger");
    if (d.machineStatusText) d.machineStatusText.textContent = "—";
    if (d.machineStatusDesc) d.machineStatusDesc.textContent = "Нет данных";
    if (d.metricCurrent) d.metricCurrent.textContent = "—";
    if (d.metricAverage) d.metricAverage.textContent = "—";
    if (d.metricMin) d.metricMin.textContent = "—";
    if (d.metricMax) d.metricMax.textContent = "—";
    if (d.metricAnomalies) d.metricAnomalies.textContent = "0";
  },

  updateMachineStats(measurements, isOnline = false, stopped = false) {
    const d = window.DOMRefs;
    if (!measurements.length) {
      this.resetMachineStats();
      return;
    }

    const values = measurements.map(m => Number(m.value));
    const current = values[values.length - 1];
    const min = Math.min(...values);
    const max = Math.max(...values);
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    const anomalies = measurements.filter(m => Number(m.is_anomaly) === 1).length;
    const anomalyRate = anomalies / measurements.length;

    d.metricCurrent.textContent = `${window.formatMetric(current)} мм/с`;
    d.metricAverage.textContent = `${window.formatMetric(avg)} мм/с`;
    d.metricMin.textContent = `${window.formatMetric(min)} мм/с`;
    d.metricMax.textContent = `${window.formatMetric(max)} мм/с`;
    d.metricAnomalies.textContent = String(anomalies);

    d.machineStatusCard.classList.remove("is-live", "is-warning", "is-stopped", "is-danger");

    if (stopped) {
      d.machineStatusCard.classList.add("is-stopped");
      d.machineStatusText.textContent = "Остановлено";
      d.machineStatusDesc.textContent = "Онлайн-поток данных остановлен оператором";
      return;
    }

    if (anomalies >= 3 || anomalyRate >= 0.2 || current >= 6.5) {
      d.machineStatusCard.classList.add("is-danger");
      d.machineStatusText.textContent = "Авария";
      d.machineStatusDesc.textContent = "Зафиксировано критическое превышение вибрации или большое число аномалий";
      return;
    }

    if (anomalies > 0 || current >= 4.5) {
      d.machineStatusCard.classList.add("is-warning");
      d.machineStatusText.textContent = "Предупреждение";
      d.machineStatusDesc.textContent = "Наблюдаются отклонения вибрации от нормального режима";
      return;
    }

    d.machineStatusCard.classList.add("is-live");
    d.machineStatusText.textContent = isOnline ? "Норма" : "Нормальный режим";
    d.machineStatusDesc.textContent = "Уровень вибрации находится в допустимом диапазоне";
  },
};
