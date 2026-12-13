import API from "../../api";

export interface ExportFilters {
  event_id?: string;
  center_id?: string;
  range?: "24h" | "3d" | "7d" | "all";
  start_date?: string;
  end_date?: string;
  format?: "csv" | "pdf";
}

export const exportAnalyticsData = async (
  pathType: "dromic" | "demographics" | "utilization" | "vulnerable" | "resources" | "issues" | "daily-intake",
  filters: ExportFilters = {}
): Promise<void> => {
  const format = filters.format === "pdf" ? "pdf" : "csv";
  const mimeType = format === "pdf" ? "application/pdf" : "text/csv;charset=utf-8";

  const res = await API.get(`/api/analytics/export/${pathType}`, {
    params: { ...filters, format },
    responseType: "blob",
  });

  const disposition = res.headers["content-disposition"];
  let fileName = `${pathType}_export_${new Date().toISOString().slice(0, 10)}.${format}`;

  if (disposition) {
    const match = disposition.match(/filename="?([^";\n]+)"?/);
    if (match?.[1]) {
      fileName = match[1];
    }
  }

  const url = window.URL.createObjectURL(
    new Blob([res.data], { type: mimeType })
  );
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export interface SituationReportRequest {
  event_id: string;
  center_id?: string;
  sitio_id?: string;
  sections: string[];
  format: "pdf" | "csv";
  partner_reference?: string;
}

export const getReportOptions = async (): Promise<any> => {
  const res = await API.get("/api/analytics/export/options");
  return res.data?.data || res.data;
};

export const exportSituationReport = async (
  params: SituationReportRequest
): Promise<void> => {
  const format = params.format === "csv" ? "csv" : "pdf";
  const mimeType = format === "pdf" ? "application/pdf" : "text/csv;charset=utf-8";

  const res = await API.get("/api/analytics/export/situation-report", {
    params: {
      event_id: params.event_id,
      center_id: params.center_id || "all",
      sitio_id: params.sitio_id || "all",
      sections: params.sections.join(","),
      format,
      partner_reference: params.partner_reference?.trim() || undefined,
    },
    responseType: "blob",
  });

  const disposition = res.headers["content-disposition"];
  let fileName = `BDRRMC_Evacuation_Report_${new Date().toISOString().slice(0, 10)}.${format}`;

  if (disposition) {
    const match = disposition.match(/filename="?([^";\n]+)"?/);
    if (match?.[1]) {
      fileName = match[1];
    }
  }

  const url = window.URL.createObjectURL(
    new Blob([res.data], { type: mimeType })
  );
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", fileName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
