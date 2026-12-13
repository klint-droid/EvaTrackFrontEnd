import API from "../../api";

export const getHouseholdSummary = async (eventId?: string) => {
  const params = new URLSearchParams();
  if (eventId && eventId !== "all") {
    params.set("event_id", eventId);
  }
  const query = params.toString();
  const res = await API.get(`/api/households/analytics-summary${query ? `?${query}` : ""}`);
  return res.data?.data ?? null;
};
