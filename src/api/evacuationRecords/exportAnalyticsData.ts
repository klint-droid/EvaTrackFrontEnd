import API from "../../api";

export interface ExportFilters {
  event_id?: string;
  center_id?: string;
  range?: "24h" | "3d" | "7d" | "all";
  start_date?: string;
  end_date?: string;
  format?: "json" | "pdf";
}

export const exportAnalyticsData = async (
  pathType: "dromic" | "demographics" | "utilization" | "vulnerable" | "resources" | "issues" | "daily-intake",
  filters: ExportFilters = {}
): Promise<any> => {
  const format = filters.format || "json";

  if (format === "pdf") {
    const res = await API.get(`/api/analytics/export/${pathType}`, {
      params: { ...filters, format: "pdf" },
      responseType: "blob",
    });

    const disposition = res.headers["content-disposition"];
    let fileName = `${pathType}_export_${new Date().toISOString().slice(0, 10)}.pdf`;

    if (disposition) {
      const match = disposition.match(/filename="?([^";\n]+)"?/);
      if (match?.[1]) {
        fileName = match[1];
      }
    }

    const url = window.URL.createObjectURL(
      new Blob([res.data], { type: "application/pdf" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

    return;
  }

  const res = await API.get(`/api/analytics/export/${pathType}`, {
    params: { ...filters, format: "json" },
  });

  const payload = res.data;
  const fileName = `${pathType}_export_${new Date().toISOString().slice(0, 10)}.json`;
  const jsonString = JSON.stringify(payload, null, 2);

  // Trigger browser download of the raw JSON response body
  const url = window.URL.createObjectURL(
    new Blob([jsonString], { type: "application/json;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);

  return payload;
};
