"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessage } from "@/lib/api/errors";

export interface City {
  cityId: string;
  name: string;
  countryCode: string;
}

export function useCities() {
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .get<{ data: City[] } | City[]>("/reference/cities")
      .then((res) => {
        if (!alive) return;
        setCities(Array.isArray(res) ? res : (res.data ?? []));
      })
      .catch((err) => {
        if (alive) setError(getErrorMessage(err));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { cities, loading, error };
}