"use strict";

window.Api = {
  async uploadFile(file, method) {
    const form = new FormData();
    form.append("file", file);
    form.append("method", method || "iqr");
    const res = await fetch("/upload", { method: "POST", body: form });
    const data = await res.json();
    return { res, data };
  },

  async fetchChart(uploadId) {
    const res = await fetch(`/data/${uploadId}`);
    const data = await res.json();
    return { res, data };
  },

  async fetchHistory(params) {
    const res = await fetch(`/history?${params.toString()}`);
    const data = await res.json();
    return { res, data };
  },

  async clearHistory() {
    const res = await fetch("/history/clear", { method: "POST" });
    const data = await res.json();
    return { res, data };
  },

  async fetchOnlinePoint(method) {
    const qs = new URLSearchParams();
    qs.set("method", method || "iqr");
    const res = await fetch(`/online/point?${qs.toString()}`);
    const data = await res.json();
    return { res, data };
  },

  async saveOnline(measurements, method) {
    const res = await fetch("/online/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ measurements, method }),
    });
    const data = await res.json();
    return { res, data };
  },
};
