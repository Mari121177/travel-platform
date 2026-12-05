"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api/client";
import { getErrorMessage } from "@/lib/api/errors";

export interface Country {
  code: string;
  name: string;
  currency?: string;
}

export function useCountries() {
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    api
      .get<{ data: Country[] } | Country[]>("/reference/countries")
      .then((res) => {
        if (!alive) return;
        setCountries(Array.isArray(res) ? res : (res.data ?? []));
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

  return { countries, loading, error };
}