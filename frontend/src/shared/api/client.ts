export interface LoginResponse {
  access_token: string;
  refresh_token: string;
  token_type?: string;
}

export interface CurrentUser {
  id: number;
  username: string;
  role: "admin" | "seller" | "viewer" | string;
  company_id: number;
  permissions: string[];
}

export interface CatalogItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  unit_price: number;
  stock_qty: number;
  is_active: boolean;
}

export interface DealItem {
  id: number;
  title: string;
  client_name: string;
  stage: "lead" | "proposal" | "negotiation" | "won" | "lost";
  amount: number;
  note?: string;
  closed_at?: string | null;
  phone?: string;
  unit_code?: string;
  created_at?: string;
}

export interface AuditLogItem {
  id: number;
  actor_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  summary: string;
  created_at: string;
}

export type UnitStatus = "available" | "reserved" | "sold";

export interface ApartmentUnit {
  id: string;
  buildingId: string;
  buildingName: string;
  floor: number;
  number: string;
  rooms: number;
  areaSqm: number;
  priceUzs: number;
  status: UnitStatus;
  orientation: string;
  ceilingHeight: string;
  planHighlights: string[];
}

export interface PublicLeadPayload {
  full_name: string;
  phone: string;
  unit_id: string;
  unit_label: string;
  comment?: string;
  company_slug: string;
  idempotency_key: string;
}

export interface PublicLeadResult {
  id: string;
  mode: "api" | "demo-local";
  message: string;
  created_at: string;
}

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8001";

const ACCESS_KEY = "crm_access_token";
const REFRESH_KEY = "crm_refresh_token";
const COMPANY_SLUG_KEY = "crm_company_slug";
const DEMO_LEADS_KEY = "crm_demo_public_leads_v1";

export const DEFAULT_COMPANY_SLUG = "ozod-demo";

export const tokenStorage = {
  getAccess: () =>
    typeof window !== "undefined" ? localStorage.getItem(ACCESS_KEY) : null,
  getRefresh: () =>
    typeof window !== "undefined" ? localStorage.getItem(REFRESH_KEY) : null,
  getCompanySlug: () =>
    typeof window !== "undefined"
      ? localStorage.getItem(COMPANY_SLUG_KEY) || DEFAULT_COMPANY_SLUG
      : DEFAULT_COMPANY_SLUG,
  setCompanySlug: (slug: string) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(COMPANY_SLUG_KEY, slug.trim() || DEFAULT_COMPANY_SLUG);
  },
  setTokens: (access: string, refresh?: string) => {
    if (typeof window === "undefined") return;
    localStorage.setItem(ACCESS_KEY, access);
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear: () => {
    if (typeof window === "undefined") return;
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  },
};

async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = tokenStorage.getRefresh();
  if (!refreshToken) return null;

  const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });

  if (!res.ok) {
    tokenStorage.clear();
    return null;
  }

  const data: LoginResponse = await res.json();
  tokenStorage.setTokens(data.access_token, data.refresh_token);
  return data.access_token;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  retryOnAuth = true
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body && !(init.body instanceof URLSearchParams)) {
    headers.set("Content-Type", "application/json");
  }

  const companySlug = tokenStorage.getCompanySlug();
  if (companySlug && !headers.has("X-Company-Id")) {
    headers.set("X-Company-Id", companySlug);
  }

  const accessToken = tokenStorage.getAccess();
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }

  const response = await fetch(`${API_BASE}${path}`, { ...init, headers });

  if (response.status === 401 && retryOnAuth) {
    const nextToken = await refreshAccessToken();
    if (nextToken) {
      return apiRequest<T>(path, init, false);
    }
  }

  if (!response.ok) {
    let detail = "";
    try {
      const parsed = await response.json();
      detail = parsed?.detail ? String(parsed.detail) : JSON.stringify(parsed);
    } catch {
      detail = await response.text();
    }
    throw new Error(detail || `API xatosi: ${response.status}`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

// 4 bino, 7 qavatli sintetik demo ssenariy generatori
export function generateDemoComplexUnits(): ApartmentUnit[] {
  const buildings = [
    { id: "B1", name: "A-Blok (Sharqiy)", basePrice: 11200000, orientation: "Janubi-Sharq" },
    { id: "B2", name: "B-Blok (Markaziy)", basePrice: 11800000, orientation: "Janub" },
    { id: "B3", name: "C-Blok (Bog‘ tomon)", basePrice: 12100000, orientation: "Janubi-G‘arb" },
    { id: "B4", name: "D-Blok (Pano)", basePrice: 12500000, orientation: "G‘arb" },
  ];

  const floorTemplates = [
    { rooms: 1, area: 44.5, highlights: ["Oshxona-studiya 18.2 m²", "Panoramali lodjiya", "Kirish garderopli"] },
    { rooms: 2, area: 68.0, highlights: ["2 ta alohida yotoqxona", "Keng mehmonxona 22 m²", "2 ta sanuzel"] },
    { rooms: 3, area: 94.5, highlights: ["Master-yotoqxona", "Yorug‘ burchak derazalar", "Alohida kir yuvish xonasi"] },
    { rooms: 2, area: 72.4, highlights: ["Hovli manzarasi", "Keng oshxona 15.5 m²", "Shovqin izolyatsiyasi"] },
  ];

  const units: ApartmentUnit[] = [];

  buildings.forEach((b, bIdx) => {
    for (let floor = 1; floor <= 7; floor++) {
      floorTemplates.forEach((tpl, uIdx) => {
        const unitIndexOnFloor = uIdx + 1;
        const unitNumber = `${bIdx + 1}-${floor}0${unitIndexOnFloor}`;
        const seedHash = (bIdx * 31 + floor * 17 + unitIndexOnFloor * 13) % 10;
        let status: UnitStatus = "available";
        if (seedHash === 1 || seedHash === 6) status = "sold";
        else if (seedHash === 3 || seedHash === 8) status = "reserved";

        const floorPremium = 1 + (floor - 1) * 0.015;
        const priceUzs = Math.round((tpl.area * b.basePrice * floorPremium) / 100000) * 100000;

        units.push({
          id: `${b.id}-F${floor}-U${unitIndexOnFloor}`,
          buildingId: b.id,
          buildingName: b.name,
          floor,
          number: unitNumber,
          rooms: tpl.rooms,
          areaSqm: tpl.area,
          priceUzs,
          status,
          orientation: b.orientation,
          ceilingHeight: "3.10 m",
          planHighlights: tpl.highlights,
        });
      });
    }
  });

  return units;
}

export function getDemoStoredLeads(companySlug: string): DealItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(DEMO_LEADS_KEY);
    if (!raw) return [];
    const all: Array<DealItem & { company_slug: string }> = JSON.parse(raw);
    return all.filter((item) => item.company_slug === companySlug);
  } catch {
    return [];
  }
}

export const crmApi = {
  login: async (username: string, password: string) => {
    const body = new URLSearchParams();
    body.set("username", username.trim().toLowerCase());
    body.set("password", password);

    const data = await apiRequest<LoginResponse>(
      "/api/v1/auth/login",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      },
      false
    );
    tokenStorage.setTokens(data.access_token, data.refresh_token);
    return data;
  },

  me: () => apiRequest<CurrentUser>("/api/v1/auth/me"),
  refresh: refreshAccessToken,

  // Ommaviy murojaat yuborish: dublikatdan himoyalangan (idempotency_key)
  submitPublicLead: async (payload: PublicLeadPayload): Promise<PublicLeadResult> => {
    const submittedKey = `submitted_lead_${payload.idempotency_key}`;
    if (typeof window !== "undefined" && sessionStorage.getItem(submittedKey)) {
      return {
        id: payload.idempotency_key,
        mode: "demo-local",
        message: "Bu murojaat allaqachon qabul qilingan (dublikat oldi olindi).",
        created_at: new Date().toISOString(),
      };
    }

    try {
      const res = await fetch(`${API_BASE}/api/v1/public/leads`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Company-Id": payload.company_slug,
          "Idempotency-Key": payload.idempotency_key,
        },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const data = await res.json();
        if (typeof window !== "undefined") {
          sessionStorage.setItem(submittedKey, "1");
        }
        return {
          id: String(data?.id ?? payload.idempotency_key),
          mode: "api",
          message: "Murojaatingiz muvaffaqiyatli yuborildi. Menejer tez orada bog‘lanadi.",
          created_at: new Date().toISOString(),
        };
      }
      if (res.status !== 404 && res.status !== 405) {
        const text = await res.text();
        throw new Error(text || `Server xatosi: ${res.status}`);
      }
    } catch (err) {
      // Agar tarmoq xatosi bo'lmasa va server aniq validatsiya xatosi qaytarsa, xatoni ko'rsatamiz
      if (err instanceof Error && !err.message.includes("Failed to fetch")) {
        throw err;
      }
    }

    // Backendda /api/v1/public/leads endpointi hali ulanmagan bo'lsa — Demo rejimda kompaniya chegarasi bilan saqlanadi
    const createdAt = new Date().toISOString();
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(DEMO_LEADS_KEY);
      const list: Array<DealItem & { company_slug: string; idempotency_key: string }> = raw
        ? JSON.parse(raw)
        : [];
      const existing = list.find((x) => x.idempotency_key === payload.idempotency_key);
      if (!existing) {
        list.unshift({
          id: Date.now(),
          company_slug: payload.company_slug,
          idempotency_key: payload.idempotency_key,
          title: `Xonadon ${payload.unit_label} bo‘yicha murojaat`,
          client_name: payload.full_name.trim(),
          phone: payload.phone.trim(),
          unit_code: payload.unit_label,
          stage: "lead",
          amount: 0,
          note: payload.comment?.trim() || "Ommaviy landing orqali kelgan murojaat (Demo)",
          created_at: createdAt,
        });
        localStorage.setItem(DEMO_LEADS_KEY, JSON.stringify(list));
      }
      sessionStorage.setItem(submittedKey, "1");
    }

    return {
      id: payload.idempotency_key,
      mode: "demo-local",
      message:
        "Murojaat Demo rejimda qabul qilindi va mos kompaniya CRM’iga yo‘naltirildi (backend /api/v1/public/leads endpointi ulanganda to‘g‘ridan-to‘g‘ri bazaga yoziladi).",
      created_at: createdAt,
    };
  },

  // Catalog CRUD
  listCatalog: () => apiRequest<CatalogItem[]>("/api/v1/catalog"),
  createCatalog: (payload: Omit<CatalogItem, "id">) =>
    apiRequest<CatalogItem>("/api/v1/catalog", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCatalog: (id: number, payload: Partial<Omit<CatalogItem, "id">>) =>
    apiRequest<CatalogItem>(`/api/v1/catalog/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteCatalog: (id: number, hardDelete = false) =>
    apiRequest<{ deleted: boolean }>(
      `/api/v1/catalog/${id}?hard_delete=${hardDelete}`,
      { method: "DELETE" }
    ),

  // Deals & Close Sale
  listDeals: () => apiRequest<DealItem[]>("/api/v1/deals"),
  updateDealStage: (dealId: number, stage: DealItem["stage"]) =>
    apiRequest<DealItem>(`/api/v1/deals/${dealId}`, {
      method: "PATCH",
      body: JSON.stringify({ stage }),
    }),
  closeSale: (
    dealId: number,
    payload: { payment_method: string; final_amount?: number; note?: string }
  ) =>
    apiRequest<DealItem>(`/api/v1/deals/${dealId}/close-sale`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Audit Logs
  listAuditLogs: (params?: { entity_type?: string; action?: string }) => {
    const query = new URLSearchParams();
    if (params?.entity_type) query.set("entity_type", params.entity_type);
    if (params?.action) query.set("action", params.action);
    const qs = query.toString() ? `?${query.toString()}` : "";
    return apiRequest<AuditLogItem[]>(`/api/v1/audit-logs${qs}`);
  },
};