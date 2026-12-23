"use client";

import { useSyncExternalStore } from "react";
import { getPicks, getServerPicks, subscribePicks, type LocalPicks } from "./picks";

export function usePicks(): LocalPicks {
  return useSyncExternalStore(subscribePicks, getPicks, getServerPicks);
}
