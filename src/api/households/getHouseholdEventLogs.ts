import API from "../../api";

export const getHouseholdEventLogs = async () => {
  const res = await API.get("/api/households/event-logs");
  return res.data?.data ?? [];
};
