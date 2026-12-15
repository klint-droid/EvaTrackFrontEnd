import { keepPreviousData, useQuery } from "@tanstack/react-query";
import API from "../api";

export const PUBLIC_POLL_INTERVAL_MS = 5000;

export interface PublicCenterStats {
  total_centers: number;
  total_evacuees: number;
  avg_capacity: number;
  full_centers: number;
}

export interface PublicCentersResponse {
  centers: Array<Record<string, any>>;
  stats: PublicCenterStats;
}

const DEFAULT_STATS: PublicCenterStats = {
  total_centers: 0,
  total_evacuees: 0,
  avg_capacity: 0,
  full_centers: 0,
};

/**
 * Silent 5-second React Query polling for public evacuation centers and occupancy stats.
 * Pauses automatically while the browser tab is hidden and refreshes immediately on focus.
 */
export function usePublicCentersQuery() {
  return useQuery<PublicCentersResponse>({
    queryKey: ["public", "evacuation-centers"],
    queryFn: async () => {
      const res = await API.get("/api/public/evacuation-centers");
      return {
        centers: res.data?.centers || [],
        stats: res.data?.stats || DEFAULT_STATS,
      };
    },
    staleTime: 4000,
    refetchInterval: PUBLIC_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}

/**
 * Silent 5-second React Query polling for active disaster events (including ResQperation updates).
 */
export function usePublicActiveEventsQuery() {
  return useQuery<Array<Record<string, any>>>({
    queryKey: ["public", "active-events"],
    queryFn: async () => {
      const res = await API.get("/api/public/events/active");
      return res.data?.data || [];
    },
    staleTime: 4000,
    refetchInterval: PUBLIC_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    placeholderData: keepPreviousData,
  });
}
