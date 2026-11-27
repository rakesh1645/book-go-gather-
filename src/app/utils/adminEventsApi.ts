import API from "../../api/api";

type HttpMethod = "get" | "post" | "put" | "patch" | "delete";

type CandidateRequest = {
  method: HttpMethod;
  path: string;
  payload?: Record<string, unknown>;
};

function isNotFoundLike(status?: number): boolean {
  return status === 404 || status === 405;
}

async function firstWorkingRequest(candidates: CandidateRequest[]) {
  let lastErr: unknown = null;
  for (const req of candidates) {
    try {
      if (req.method === "get") {
        return await API.get(req.path);
      }
      if (req.method === "delete") {
        return await API.delete(req.path);
      }
      if (req.method === "post") {
        return await API.post(req.path, req.payload ?? {});
      }
      if (req.method === "patch") {
        return await API.patch(req.path, req.payload ?? {});
      }
      return await API.put(req.path, req.payload ?? {});
    } catch (err: unknown) {
      lastErr = err;
      const ax = err as { response?: { status?: number } };
      if (isNotFoundLike(ax.response?.status)) {
        continue;
      }
      throw err;
    }
  }
  throw lastErr ?? new Error("No admin event endpoint matched");
}

function extractEventRows(data: unknown): Record<string, unknown>[] {
  if (!data || typeof data !== "object") return [];
  const root = data as Record<string, unknown>;
  const candidates = [root.events, root.data, root.rows, root.result];
  for (const value of candidates) {
    if (Array.isArray(value)) return value as Record<string, unknown>[];
  }
  return [];
}

export async function fetchAdminEvents(): Promise<Record<string, unknown>[]> {
  const res = await firstWorkingRequest([
    { method: "get", path: "/event-list" },
    { method: "get", path: "/events" },
    { method: "get", path: "/get-events" },
    { method: "get", path: "/get-all-events" },
  ]);
  return extractEventRows(res.data);
}

export async function updateAdminEvent(
  eventId: number,
  payload: Record<string, unknown>,
) {
  return API.put(`/events/${eventId}`, payload);
}

export async function updateAdminEventStatus(eventId: number, status: string) {
  const payload = { status };
  return firstWorkingRequest([
    { method: "put", path: `/events/${eventId}/status`, payload },
    { method: "patch", path: `/events/${eventId}/status`, payload },
    { method: "put", path: `/event/${eventId}/status`, payload },
    { method: "patch", path: `/event/${eventId}/status`, payload },
    { method: "put", path: `/event-status/${eventId}`, payload },
    { method: "patch", path: `/event-status/${eventId}`, payload },
  ]);
}

export async function updateAdminEventFlags(
  eventId: number,
  flags: { featured?: number; trending?: number; popular?: number },
) {
  return firstWorkingRequest([
    { method: "put", path: `/events/${eventId}/flags`, payload: flags },
    { method: "patch", path: `/events/${eventId}/flags`, payload: flags },
    { method: "put", path: `/event/${eventId}/flags`, payload: flags },
    { method: "patch", path: `/event/${eventId}/flags`, payload: flags },
    { method: "put", path: `/events/${eventId}`, payload: flags },
    { method: "patch", path: `/events/${eventId}`, payload: flags },
    { method: "put", path: `/event/${eventId}`, payload: flags },
    { method: "patch", path: `/event/${eventId}`, payload: flags },
  ]);
}

export async function deleteAdminEvent(eventId: number) {
  return firstWorkingRequest([
    { method: "delete", path: `/events/${eventId}` },
    { method: "delete", path: `/event/${eventId}` },
    { method: "delete", path: `/delete-event/${eventId}` },
  ]);
}
