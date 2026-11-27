import { useEffect, useState } from "react";
import API from "../../api/api";
import type { Event } from "../data";
import { CitySelectModal } from "./CitySelectModal";
import { fetchCitiesFromApi } from "../utils/citiesApi";
import { cityHasListingEvents } from "../utils/cityEventVisibility";
import { mapPoolEventToEvent } from "../utils/poolEvents";
import {
  clearStoredSelectedCity,
  getStoredSelectedCity,
  hasStoredSelectedCity,
  OPEN_CITY_SELECT_MODAL_EVENT,
} from "../utils/selectedCity";

export function CitySelectProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [required, setRequired] = useState(false);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      const stored = getStoredSelectedCity();
      const needsSelection = !hasStoredSelectedCity();

      if (!needsSelection && stored) {
        try {
          const [cityRows, categoriesRes, eventsRes] = await Promise.all([
            fetchCitiesFromApi({ cityName: stored }),
            API.get("/categories"),
            API.get("/get-all-events"),
          ]);

          const categoriesRaw = Array.isArray(categoriesRes.data?.categories)
            ? (categoriesRes.data.categories as Record<string, unknown>[])
            : [];
          const eventRows = Array.isArray(eventsRes.data?.events)
            ? eventsRes.data.events
            : [];
          const allEvents = eventRows.map((e: Record<string, unknown>) =>
            mapPoolEventToEvent(e),
          ) as Event[];

          if (
            !cityHasListingEvents(stored, cityRows, categoriesRaw, allEvents)
          ) {
            clearStoredSelectedCity();
            if (!cancelled) {
              setRequired(true);
              setOpen(true);
            }
            return;
          }
        } catch {
          /* keep stored city if validation request fails */
        }
      }

      if (!cancelled && needsSelection) {
        setRequired(true);
        setOpen(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onOpen = () => {
      setRequired(false);
      setOpen(true);
    };
    window.addEventListener(OPEN_CITY_SELECT_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_CITY_SELECT_MODAL_EVENT, onOpen);
  }, []);

  return (
    <>
      {children}
      <CitySelectModal
        open={open}
        required={required}
        onClose={() => {
          if (required) return;
          setOpen(false);
        }}
        onSelected={() => {
          setRequired(false);
          setOpen(false);
        }}
      />
    </>
  );
}
