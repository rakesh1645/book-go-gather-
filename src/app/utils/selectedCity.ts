/** Sync selected city between Navbar, Home, and other pages. */
export const SELECTED_CITY_STORAGE_KEY = "gogatherhub_selected_city";

export const SELECTED_CITY_CHANGE_EVENT = "gogatherhub:selected-city-change";

export const OPEN_CITY_SELECT_MODAL_EVENT = "gogatherhub:open-city-select-modal";

export function getStoredSelectedCity(): string | null {
  try {
    const v = localStorage.getItem(SELECTED_CITY_STORAGE_KEY);
    const t = v?.trim();
    return t || null;
  } catch {
    return null;
  }
}

export function setStoredSelectedCity(city: string) {
  const t = city.trim();
  if (!t) return;
  try {
    localStorage.setItem(SELECTED_CITY_STORAGE_KEY, t);
    window.dispatchEvent(
      new CustomEvent(SELECTED_CITY_CHANGE_EVENT, { detail: { city: t } }),
    );
  } catch {
    /* ignore */
  }
}

export function clearStoredSelectedCity() {
  try {
    localStorage.removeItem(SELECTED_CITY_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent(SELECTED_CITY_CHANGE_EVENT));
  } catch {
    /* ignore */
  }
}

export function hasStoredSelectedCity(): boolean {
  return Boolean(getStoredSelectedCity());
}

export function requestCitySelectModal() {
  window.dispatchEvent(new CustomEvent(OPEN_CITY_SELECT_MODAL_EVENT));
}
