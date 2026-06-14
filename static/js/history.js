"use strict";

window.HistoryModule = {
  openHistory() {
    window.DOMRefs.historyPanel.classList.add("open");
    window.DOMRefs.overlay.classList.remove("hidden");
    this.loadHistory();
  },

  closeHistory() {
    window.DOMRefs.historyPanel.classList.remove("open");
    window.DOMRefs.overlay.classList.add("hidden");
  },

  async loadHistory() {
    const d = window.DOMRefs;
    d.historyList.innerHTML = '<li style="padding:20px;color:var(--text-muted);text-align:center">Загрузка...</li>';

    const params = new URLSearchParams();
    if (d.filterFrom.value) params.set("from", d.filterFrom.value);
    if (d.filterTo.value) params.set("to", d.filterTo.value);

    try {
      const { data } = await window.Api.fetchHistory(params);
      this.renderHistoryList(data);
    } catch {
      d.historyList.innerHTML = '<li style="padding:20px;color:var(--danger)">Ошибка загрузки</li>';
    }
  },

  renderHistoryList(items) {
    const list = window.DOMRefs.historyList;
    if (!items.length) {
      list.innerHTML = "";
      return;
    }

    list.innerHTML = items.map(item => `
      <li class="history-item" data-id="${window.esc(item.id)}">
        <span class="history-item__name">${window.esc(item.filename)}</span>
        <span class="history-item__meta">
          <span>${window.fmtDate(item.upload_time)}</span>
          <span>${item.row_count} строк</span>
          <span>${window.esc(item.method_name || "IQR")}</span>
          ${item.anomaly_count > 0 ? `<span class="history-item__anomaly">${item.anomaly_count} аномал.</span>` : ""}
        </span>
      </li>
    `).join("");

    list.querySelectorAll(".history-item").forEach(el => {
      el.addEventListener("click", () => {
        this.closeHistory();
        window.App.navigate(el.dataset.id);
      });
    });
  },

  async clearHistory() {
    if (!confirm("Удалить всю историю?")) return;
    try {
      const { res, data } = await window.Api.clearHistory();
      if (!res.ok || !data.ok) {
        alert("Не удалось очистить историю");
        return;
      }
      this.loadHistory();
    } catch {
      alert("Сервер недоступен");
    }
  },
};
