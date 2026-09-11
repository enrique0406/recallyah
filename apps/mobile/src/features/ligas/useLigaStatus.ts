import { useEffect } from "react";
import { AppState } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../auth/AuthContext";
import { fetchLigaStatus, LIGA_STATUS_KEY } from "./api";

const POLL_MS = 180000; // 3 min, mismo ritmo que useGeckoFeed

export function useLigaStatus() {
  const { status } = useAuth();
  const query = useQuery({
    queryKey: LIGA_STATUS_KEY,
    queryFn: fetchLigaStatus,
    enabled: status === "authed",
  });

  const refetch = query.refetch;

  useEffect(() => {
    if (status !== "authed") return;

    const pull = () => {
      void refetch();
    };
    const interval = setInterval(pull, POLL_MS);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") pull();
    });
    return () => {
      clearInterval(interval);
      sub.remove();
    };
  }, [status, refetch]);

  return {
    status: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}
