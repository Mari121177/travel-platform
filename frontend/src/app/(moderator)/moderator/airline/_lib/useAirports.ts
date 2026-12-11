"use client";

import { useEffect, useState } from "react";
import { loadAirports, type AirportOption } from "./api";

// Airport suggestions for the IATA inputs. Empty if the list cannot be loaded.
export function useAirports(): AirportOption[] {
  const [options, setOptions] = useState<AirportOption[]>([]);
  useEffect(() => {
    let alive = true;
    loadAirports()
      .then((list) => {
        if (alive) setOptions(list);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return options;
}
