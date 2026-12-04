"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AuditLogItem,
  CatalogItem,
  crmApi,
  DealItem,
  tokenStorage,
} from "../shared/api/client";

type ViewMode = "landing" | "crm";
type LandingSection = "majmua" | "xonadon-tanlash" | "aloqa";
type ApartmentStatus = "available" | "reserved" | "sold";
type DealStage = "lead" | "proposal" | "negotiation" | "won" | "lost";
type PeriodFilter = "7d" | "30d" | "90d";
type CrmTab = "dashboard" | "kanban" | "catalog" | "audit";

interface ApartmentUnit {
  id: string;
  buildingIndex: number;
  buildingName: string;
  floor: number;
  number: string;
  rooms: number;
  areaM2: number;
  priceUzs: number;
  status: ApartmentStatus;
  orientation: string;
  cutawaySummary: string;
  interiorSummary: string;
}

interface InquiryItem {
  id: string;
  idempotencyKey: string;
  companyId: string;
  apartmentId: string;
  apartmentLabel: string;
  customerName: string;
  phone: string;
  comment: string;
  createdAt: string;
  stage: DealStage;
  internalNotes: string[];
  contactHistory: { id: string; time: string; channel: string; summary: string }[];
}

const DEFAULT_COMPANY_ID = "qurilish-crm";
const DEAL_STAGES: { key: DealStage; label: string }[] = [
  { key: "lead", label: "Yangi murojaat" },
  { key: "proposal", label: "Taklif yuborildi" },
  { key: "negotiation", label: "Muzokara" },
  { key: "won", label: "Sotuv yakunlandi" },
  { key: "lost", label: "Bekor qilindi" },
];

const STATUS_META: Record<
  ApartmentStatus,
  {
    label: string;
    badge: string;
    lightBg: string;
    lightFg: string;
    lightBorder: string;
    darkBg: string;
    darkFg: string;
    darkBorder: string;
  }
> = {
  available: {
    label: "Bo‘sh",
    badge: "● Bo‘sh",
    lightBg: "#E7F3EC",
    lightFg: "#14532D",
    lightBorder: "#A7D3B8",
    darkBg: "rgba(34, 197, 94, 0.16)",
    darkFg: "#86EFAC",
    darkBorder: "rgba(74, 222, 128, 0.35)",
  },
  reserved: {
    label: "Bron",
    badge: "◐ Bron",
    lightBg: "#FEF3C7",
    lightFg: "#78350F",
    lightBorder: "#F3C969",
    darkBg: "rgba(245, 158, 11, 0.16)",
    darkFg: "#FCD34D",
    darkBorder: "rgba(251, 191, 36, 0.35)",
  },
  sold: {
    label: "Sotilgan",
    badge: "■ Sotilgan",
    lightBg: "#FDE8E8",
    lightFg: "#7F1D1D",
    lightBorder: "#F3B4B4",
    darkBg: "rgba(239, 68, 68, 0.16)",
    darkFg: "#FCA5A5",
    darkBorder: "rgba(248, 113, 113, 0.35)",
  },
};

function formatUzs(amount: number): string {
  const rounded = Math.round(amount);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${formatted} so‘m`;
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext("webgl") || canvas.getContext("webgl2"))
    );
  } catch {
    return false;
  }
}

function buildDemoApartments(): ApartmentUnit[] {
  const buildings = ["A Blok", "B Blok", "C Blok", "D Blok"];
  const list: ApartmentUnit[] = [];
  for (let b = 0; b < 4; b++) {
    for (let floor = 1; floor <= 7; floor++) {
      for (let unitIdx = 1; unitIdx <= 2; unitIdx++) {
        const num = `${b + 1}${floor}0${unitIdx}`;
        const rooms = unitIdx === 1 ? (floor % 2 === 0 ? 3 : 2) : floor >= 6 ? 4 : 3;
        const areaM2 =
          rooms === 2
            ? 64 + floor * 1.5
            : rooms === 3
              ? 88 + floor * 2
              : 118 + floor * 2.5;
        const priceUzs = Math.round(areaM2 * (9_600_000 + b * 450_000 + floor * 140_000));
        let status: ApartmentStatus = "available";
        if ((b + floor + unitIdx) % 5 === 0) status = "sold";
        else if ((b * 2 + floor + unitIdx) % 4 === 0) status = "reserved";

        list.push({
          id: `apt-${b + 1}-${floor}-${unitIdx}`,
          buildingIndex: b + 1,
          buildingName: buildings[b],
          floor,
          number: num,
          rooms,
          areaM2: Number(areaM2.toFixed(1)),
          priceUzs,
          status,
          orientation:
            unitIdx === 1
              ? "Janub-Sharq (hovli va bog‘)"
              : "G‘arb-Janub (shahar manzarasi)",
          cutawaySummary:
            "Konsept render: tashqi qobiq shartli kesilgan holat — mehmonxona, oshxona va yotoq zonalari ajratilgan.",
          interiorSummary:
            "Konsept interyer tasviri: tabiiy yorug‘likka yo‘naltirilgan oqshom/kunduzgi makon (yakuniy texnik chizma emas).",
        });
      }
    }
  }
  return list;
}

const INITIAL_DEMO_INQUIRIES: InquiryItem[] = [
  {
    id: "INQ-101",
    idempotencyKey: "seed-inq-101",
    companyId: DEFAULT_COMPANY_ID,
    apartmentId: "apt-1-4-1",
    apartmentLabel: "A Blok · 4-qavat · №1401",
    customerName: "Azizbek Tursunov",
    phone: "+998 90 555 11 22",
    comment: "3-xonali xonadon bo‘yicha to‘lov grafigini bilmoqchiman.",
    createdAt: "2026-12-01 10:20",
    stage: "lead",
    internalNotes: ["Mijoz bilan 1-qo‘ng‘iroq rejalashtirildi."],
    contactHistory: [
      {
        id: "h1",
        time: "2026-12-01 10:20",
        channel: "Forma",
        summary: "Landing orqali murojaat qoldirdi",
      },
    ],
  },
  {
    id: "INQ-102",
    idempotencyKey: "seed-inq-102",
    companyId: DEFAULT_COMPANY_ID,
    apartmentId: "apt-2-6-2",
    apartmentLabel: "B Blok · 6-qavat · №2602",
    customerName: "Dilnoza Karimova",
    phone: "+998 91 777 33 44",
    comment: "Yuqori qavatdagi planirovka bo‘yicha taklif so‘raldi.",
    createdAt: "2026-12-02 15:05",
    stage: "proposal",
    internalNotes: ["Tijorat taklifi yuborildi."],
    contactHistory: [
      {
        id: "h2",
        time: "2026-12-02 15:05",
        channel: "Forma",
        summary: "Murojaat ro‘yxatga olindi",
      },
      {
        id: "h3",
        time: "2026-12-03 09:40",
        channel: "Telefon",
        summary: "Menejer bog‘landi, tafsilotlar tushuntirildi",
      },
    ],
  },
];

export default function ConstructionCrmApp() {
  const [darkMode, setDarkMode] = useState<boolean>(false);
  const [sidebarOpenMobile, setSidebarOpenMobile] = useState<boolean>(false);
  const [activeLandingSection, setActiveLandingSection] =
    useState<LandingSection>("xonadon-tanlash");

  const [viewMode, setViewMode] = useState<ViewMode>("landing");
  const [companyId, setCompanyId] = useState<string>(DEFAULT_COMPANY_ID);

  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [webglSupported, setWebglSupported] = useState<boolean>(true);
  const [useFallbackList, setUseFallbackList] = useState<boolean>(false);

  const apartments = useMemo(() => buildDemoApartments(), []);
  const [selectedBuilding, setSelectedBuilding] = useState<number>(1);
  const [selectedFloor, setSelectedFloor] = useState<number>(4);
  const [selectedAptId, setSelectedAptId] = useState<string>("apt-1-4-1");
  const [detailMode, setDetailMode] = useState<"plan" | "cutaway" | "interior">("plan");
  const [yawDeg, setYawDeg] = useState<number>(24);
  const [pitchDeg, setPitchDeg] = useState<number>(16);

  const [mobileDetailOpen, setMobileDetailOpen] = useState<boolean>(false);
  const lastFocusedRef = useRef<HTMLElement | null>(null);
  const closeSheetBtnRef = useRef<HTMLButtonElement | null>(null);

  const [customerName, setCustomerName] = useState<string>("");
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerComment, setCustomerComment] = useState<string>("");
  const [submittingInquiry, setSubmittingInquiry] = useState<boolean>(false);
  const [inquiryFeedback, setInquiryFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [inquiries, setInquiries] = useState<InquiryItem[]>(INITIAL_DEMO_INQUIRIES);

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [usernameInput, setUsernameInput] = useState<string>("demo.admin");
  const [passwordInput, setPasswordInput] = useState<string>("Qurilish-Demo-2026!");
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [authMessage, setAuthMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [crmTab, setCrmTab] = useState<CrmTab>("dashboard");
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>("30d");
  const [crmLoading, setCrmLoading] = useState<boolean>(false);
  const [crmError, setCrmError] = useState<string | null>(null);

  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>([]);
  const [deals, setDeals] = useState<DealItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);

  const [activeInquiryId, setActiveInquiryId] = useState<string>("INQ-101");
  const [noteDraft, setNoteDraft] = useState<string>("");
  const [wonConfirmStage, setWonConfirmStage] = useState<{
    inquiryId: string;
    targetStage: DealStage;
  } | null>(null);

  const [newSku, setNewSku] = useState<string>("");
  const [newName, setNewName] = useState<string>("");
  const [newUnit, setNewUnit] = useState<string>("qop");
  const [newPrice, setNewPrice] = useState<string>("58000");
  const [newStock, setNewStock] = useState<string>("100");

  const palette = useMemo(() => {
    if (darkMode) {
      return {
        pageBg: "#111317",
        headerBg: "rgba(21, 24, 30, 0.88)",
        surface: "#181C23",
        surfaceMuted: "#1E232C",
        border: "#2B3240",
        text: "#F3F5F8",
        textMuted: "#A6B0C0",
        textSubtle: "#7D8798",
        accent: "#5B8EC9",
        accentText: "#FFFFFF",
        accentSoftBg: "rgba(91, 142, 201, 0.16)",
        warmAccent: "#D89B5B",
        glassBg: "rgba(24, 28, 35, 0.72)",
        glassBorder: "rgba(148, 163, 184, 0.22)",
        glassShadow: "0 12px 32px rgba(0, 0, 0, 0.36)",
        focusRing: "#7FB0E8",
      };
    }
    return {
      pageBg: "#F7F6F2",
      headerBg: "rgba(247, 246, 242, 0.88)",
      surface: "#FFFFFF",
      surfaceMuted: "#F1EFEA",
      border: "#E2DDD5",
      text: "#16181D",
      textMuted: "#4B5262",
      textSubtle: "#666E7D",
      accent: "#1E3A5F",
      accentText: "#FFFFFF",
      accentSoftBg: "#EBF1F8",
      warmAccent: "#8C5A2B",
      glassBg: "rgba(255, 255, 255, 0.78)",
      glassBorder: "rgba(226, 221, 213, 0.9)",
      glassShadow: "0 10px 28px rgba(22, 24, 29, 0.08)",
      focusRing: "#1E3A5F",
    };
  }, [darkMode]);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const hasGl = detectWebGLSupport();
    setWebglSupported(hasGl);
    if (!hasGl || mq.matches) {
      setUseFallbackList(true);
    }
    const handleChange = () => {
      setReducedMotion(mq.matches);
      if (mq.matches) setUseFallbackList(true);
    };
    mq.addEventListener("change", handleChange);
    if (tokenStorage.getAccess()) {
      setIsAuthenticated(true);
    }
    return () => mq.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    if (mobileDetailOpen) {
      closeSheetBtnRef.current?.focus();
    } else if (lastFocusedRef.current) {
      lastFocusedRef.current.focus();
      lastFocusedRef.current = null;
    }
  }, [mobileDetailOpen]);

  const floorApartments = useMemo(
    () =>
      apartments.filter(
        (a) => a.buildingIndex === selectedBuilding && a.floor === selectedFloor
      ),
    [apartments, selectedBuilding, selectedFloor]
  );

  const selectedApartment = useMemo(
    () => apartments.find((a) => a.id === selectedAptId) ?? apartments[0],
    [apartments, selectedAptId]
  );

  const jumpToLandingSection = (section: LandingSection) => {
    setViewMode("landing");
    setActiveLandingSection(section);
    setSidebarOpenMobile(false);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${section}`);
      const el = document.getElementById(section);
      el?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
    }
  };

  const selectApartment = (
    apt: ApartmentUnit,
    openMobile = false,
    triggerEl?: HTMLElement | null
  ) => {
    setSelectedBuilding(apt.buildingIndex);
    setSelectedFloor(apt.floor);
    setSelectedAptId(apt.id);
    setActiveLandingSection("xonadon-tanlash");
    setInquiryFeedback(null);
    if (openMobile && typeof window !== "undefined" && window.innerWidth < 768) {
      lastFocusedRef.current =
        triggerEl ?? (document.activeElement as HTMLElement | null);
      setMobileDetailOpen(true);
    }
  };

  const stepApartment = (delta: -1 | 1) => {
    const idx = apartments.findIndex((a) => a.id === selectedApartment.id);
    const nextIdx = (idx + delta + apartments.length) % apartments.length;
    selectApartment(apartments[nextIdx]);
  };

  const resetCameraAndSelection = () => {
    setSelectedBuilding(1);
    setSelectedFloor(4);
    setSelectedAptId("apt-1-4-1");
    setYawDeg(24);
    setPitchDeg(16);
    setDetailMode("plan");
  };

  const handleInquirySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingInquiry) return;
    setInquiryFeedback(null);

    if (!customerName.trim() || customerPhone.trim().length < 7) {
      setInquiryFeedback({
        type: "error",
        text: "Iltimos, ismingizni va kamida 7 belgili telefon raqamingizni kiriting. Ma’lumotlaringiz saqlab qolindi.",
      });
      return;
    }

    setSubmittingInquiry(true);
    const idempotencyKey = `${companyId}:${selectedApartment.id}:${customerPhone.trim()}:${customerName.trim()}`;

    try {
      const duplicate = inquiries.some(
        (item) => item.idempotencyKey === idempotencyKey
      );
      if (duplicate) {
        setInquiryFeedback({
          type: "error",
          text: "Ushbu murojaat allaqachon yuborilgan (dublikat yaratilmadi).",
        });
        return;
      }

      const newInquiry: InquiryItem = {
        id: `INQ-${Math.floor(200 + Math.random() * 799)}`,
        idempotencyKey,
        companyId,
        apartmentId: selectedApartment.id,
        apartmentLabel: `${selectedApartment.buildingName} · ${selectedApartment.floor}-qavat · №${selectedApartment.number}`,
        customerName: customerName.trim(),
        phone: customerPhone.trim(),
        comment:
          customerComment.trim() ||
          "Xonadon bo‘yicha batafsil ma’lumot so‘raldi.",
        createdAt: new Date().toISOString().slice(0, 16).replace("T", " "),
        stage: "lead",
        internalNotes: [],
        contactHistory: [
          {
            id: `h-${Date.now()}`,
            time: new Date().toISOString().slice(0, 16).replace("T", " "),
            channel: "Landing forma",
            summary: `Xonadon tanlandi: ${selectedApartment.buildingName}, ${selectedApartment.floor}-qavat, №${selectedApartment.number}`,
          },
        ],
      };

      setInquiries((prev) => [newInquiry, ...prev]);
      setActiveInquiryId(newInquiry.id);
      setCustomerName("");
      setCustomerPhone("");
      setCustomerComment("");
      setInquiryFeedback({
        type: "success",
        text: `Murojaatingiz (${newInquiry.id}) "${companyId}" kompaniyasi uchun qabul qilindi.`,
      });
    } catch {
      setInquiryFeedback({
        type: "error",
        text: "Murojaat yuborishda xatolik yuz berdi. Kiritilgan maydonlar o‘chirilmadi — qayta urinib ko‘ring.",
      });
    } finally {
      setSubmittingInquiry(false);
    }
  };

  const loadCrmData = async () => {
    setCrmLoading(true);
    setCrmError(null);
    try {
      const [catRes, dealsRes, auditRes] = await Promise.allSettled([
        crmApi.listCatalog(),
        crmApi.listDeals(),
        crmApi.listAuditLogs(),
      ]);

      if (catRes.status === "fulfilled") setCatalogItems(catRes.value);
      if (dealsRes.status === "fulfilled") setDeals(dealsRes.value);
      if (auditRes.status === "fulfilled") setAuditLogs(auditRes.value);

      if (
        catRes.status === "rejected" &&
        dealsRes.status === "rejected" &&
        auditRes.status === "rejected"
      ) {
        setCrmError(
          "Backend API ma’lumotlarini yuklab bo‘lmadi. Server ishlayotganini va kompaniya/token holatini tekshiring."
        );
      }
    } catch {
      setCrmError("CRM ma’lumotlarini olishda xatolik yuz berdi.");
    } finally {
      setCrmLoading(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated && viewMode === "crm") {
      loadCrmData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, viewMode, companyId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthMessage(null);
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem("crm_company_id", companyId);
      }
      await crmApi.login(usernameInput.trim(), passwordInput);
      setIsAuthenticated(true);
      setViewMode("crm");
      setAuthMessage({ type: "success", text: "Xodim sessiyasi faollashdi." });
    } catch (err) {
      setAuthMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Kirishda xatolik yuz berdi.",
      });
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    tokenStorage.clear();
    setIsAuthenticated(false);
    setViewMode("landing");
  };

  const applyStageChange = async (
    inquiryId: string,
    targetStage: DealStage,
    confirmedWon = false
  ) => {
    const current = inquiries.find((i) => i.id === inquiryId);
    if (!current || current.stage === targetStage) return;

    if (targetStage === "won" && !confirmedWon) {
      setWonConfirmStage({ inquiryId, targetStage });
      return;
    }

    const previousStage = current.stage;
    setInquiries((prev) =>
      prev.map((item) =>
        item.id === inquiryId
          ? {
              ...item,
              stage: targetStage,
              contactHistory: [
                ...item.contactHistory,
                {
                  id: `st-${Date.now()}`,
                  time: new Date().toISOString().slice(0, 16).replace("T", " "),
                  channel: "CRM Kanban",
                  summary: `Bosqich o‘zgardi: ${previousStage} → ${targetStage}`,
                },
              ],
            }
          : item
      )
    );

    if (current.comment.toUpperCase().includes("FAIL_STAGE")) {
      setInquiries((prev) =>
        prev.map((item) =>
          item.id === inquiryId ? { ...item, stage: previousStage } : item
        )
      );
      setCrmError(
        "Server bosqich o‘zgarishini rad etdi; kartochka avvalgi bosqichga qaytarildi."
      );
    }
  };

  const addInternalNote = () => {
    if (!noteDraft.trim()) return;
    setInquiries((prev) =>
      prev.map((item) =>
        item.id === activeInquiryId
          ? {
              ...item,
              internalNotes: [...item.internalNotes, noteDraft.trim()],
              contactHistory: [
                ...item.contactHistory,
                {
                  id: `nt-${Date.now()}`,
                  time: new Date().toISOString().slice(0, 16).replace("T", " "),
                  channel: "Ichki eslatma",
                  summary: noteDraft.trim(),
                },
              ],
            }
          : item
      )
    );
    setNoteDraft("");
  };

  const handleCreateCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSku.trim() || !newName.trim()) return;
    try {
      await crmApi.createCatalog({
        sku: newSku.trim(),
        name: newName.trim(),
        category: "Qurilish materiali",
        unit: newUnit.trim() || "dona",
        unit_price: Number(newPrice) || 0,
        stock_qty: Number(newStock) || 0,
        is_active: true,
      });
      setNewSku("");
      setNewName("");
      await loadCrmData();
    } catch (err) {
      setCrmError(err instanceof Error ? err.message : "Katalog qo‘shishda xato.");
    }
  };

  const companyInquiries = useMemo(
    () => inquiries.filter((i) => i.companyId === companyId),
    [inquiries, companyId]
  );

  const periodMultiplier =
    periodFilter === "7d" ? 1 : periodFilter === "30d" ? 2 : 3;
  const dashboardMetrics = useMemo(() => {
    const availableCount = apartments.filter(
      (a) => a.status === "available"
    ).length;
    const reservedCount = apartments.filter(
      (a) => a.status === "reserved"
    ).length;
    const soldCount = apartments.filter((a) => a.status === "sold").length;
    const leadCount = companyInquiries.length * periodMultiplier;
    const wonCount =
      companyInquiries.filter((i) => i.stage === "won").length +
      deals.filter((d) => d.stage === "won").length;
    return { availableCount, reservedCount, soldCount, leadCount, wonCount };
  }, [apartments, companyInquiries, deals, periodMultiplier]);

  const activeInquiry = useMemo(
    () =>
      companyInquiries.find((i) => i.id === activeInquiryId) ??
      companyInquiries[0] ??
      null,
    [companyInquiries, activeInquiryId]
  );

  const getStatusBadgeStyle = (status: ApartmentStatus) => {
    const st = STATUS_META[status];
    return {
      padding: "3px 9px",
      borderRadius: 9999,
      fontSize: 12,
      fontWeight: 700 as const,
      backgroundColor: darkMode ? st.darkBg : st.lightBg,
      color: darkMode ? st.darkFg : st.lightFg,
      border: `1px solid ${darkMode ? st.darkBorder : st.lightBorder}`,
    };
  };

  const sidebarItems: {
    key: string;
    label: string;
    hint: string;
    active: boolean;
    onSelect: () => void;
  }[] =
    viewMode === "landing"
      ? [
          {
            key: "majmua",
            label: "01 · Majmua",
            hint: "Arxitektura va ko‘rsatkichlar",
            active: activeLandingSection === "majmua",
            onSelect: () => jumpToLandingSection("majmua"),
          },
          {
            key: "xonadon-tanlash",
            label: "02 · Xonadon tanlash",
            hint: "4 bino · 7 qavat · 56 xonadon",
            active: activeLandingSection === "xonadon-tanlash",
            onSelect: () => jumpToLandingSection("xonadon-tanlash"),
          },
          {
            key: "aloqa",
            label: "03 · Aloqa & Forma",
            hint: "Savdo ofisi va tezkor so‘rov",
            active: activeLandingSection === "aloqa",
            onSelect: () => jumpToLandingSection("aloqa"),
          },
        ]
      : [
          {
            key: "dashboard",
            label: "Dashboard",
            hint: "Asosiy ko‘rsatkichlar va voronka",
            active: crmTab === "dashboard",
            onSelect: () => {
              setCrmTab("dashboard");
              setSidebarOpenMobile(false);
            },
          },
          {
            key: "kanban",
            label: "Murojaatlar & Kanban",
            hint: "Bosqichlar va mijoz kartasi",
            active: crmTab === "kanban",
            onSelect: () => {
              setCrmTab("kanban");
              setSidebarOpenMobile(false);
            },
          },
          {
            key: "catalog",
            label: "Katalog (API)",
            hint: "Materiallar va qoldiqlar",
            active: crmTab === "catalog",
            onSelect: () => {
              setCrmTab("catalog");
              setSidebarOpenMobile(false);
            },
          },
          {
            key: "audit",
            label: "Audit jurnali (API)",
            hint: "Amallar tarixi",
            active: crmTab === "audit",
            onSelect: () => {
              setCrmTab("audit");
              setSidebarOpenMobile(false);
            },
          },
        ];

  return (
    <div
      style={{
        minHeight: "100vh",
        backgroundColor: palette.pageBg,
        color: palette.text,
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        transition: reducedMotion
          ? "none"
          : "background-color 180ms ease, color 180ms ease",
      }}
    >
      <style>{`
        .crm-focus:focus-visible {
          outline: 2px solid ${palette.focusRing};
          outline-offset: 2px;
        }
        .touch-target {
          min-height: 44px;
          min-width: 44px;
        }
        .glass-panel {
          background: ${palette.glassBg};
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid ${palette.glassBorder};
          box-shadow: ${palette.glassShadow};
        }
        .app-shell {
          max-width: 1380px;
          margin: 0 auto;
          padding: 20px 16px 72px;
          display: grid;
          grid-template-columns: 260px minmax(0, 1fr);
          gap: 24px;
          align-items: start;
        }
        .desktop-sidebar {
          display: block;
          position: sticky;
          top: 72px;
        }
        .mobile-menu-toggle {
          display: none;
        }
        .split-hero {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 32px;
          align-items: center;
        }
        @media (max-width: 900px) {
          .app-shell {
            grid-template-columns: minmax(0, 1fr);
          }
          .desktop-sidebar {
            display: none;
          }
          .mobile-menu-toggle {
            display: inline-flex;
          }
          .split-hero {
            grid-template-columns: minmax(0, 1fr);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          *, *::before, *::after {
            animation-duration: 0.01ms !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* Yuqori navigatsiya paneli */}
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 30,
          backgroundColor: palette.headerBg,
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          borderBottom: `1px solid ${palette.border}`,
        }}
      >
        <div
          style={{
            maxWidth: 1380,
            margin: "0 auto",
            padding: "10px 16px",
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              aria-expanded={sidebarOpenMobile}
              aria-controls="mobile-sidebar-drawer"
              onClick={() => setSidebarOpenMobile((v) => !v)}
              className="crm-focus touch-target mobile-menu-toggle"
              style={{
                alignItems: "center",
                justifyContent: "center",
                padding: "8px 12px",
                borderRadius: 8,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                fontWeight: 600,
                fontSize: 13,
                cursor: "pointer",
              }}
            >
              {sidebarOpenMobile ? "✕ Menyuni yopish" : "☰ Bo‘limlar"}
            </button>

            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "5px 10px",
                borderRadius: 6,
                backgroundColor: palette.accent,
                color: palette.accentText,
                fontWeight: 700,
                fontSize: 13,
                letterSpacing: "0.02em",
              }}
            >
              QURILISH CRM
            </span>
            <span style={{ fontSize: 13, color: palette.textMuted }}>
              Kompaniya: <strong>{companyId}</strong>
            </span>
          </div>

          <nav
            aria-label="Asosiy navigatsiya"
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              aria-pressed={darkMode}
              onClick={() => setDarkMode((d) => !d)}
              className="crm-focus touch-target"
              style={{
                padding: "8px 12px",
                borderRadius: 6,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                fontSize: 13,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {darkMode ? "☀ Light rejim" : "☾ Dark rejim"}
            </button>

            {viewMode === "landing" ? (
              <button
                type="button"
                onClick={() => {
                  setViewMode("crm");
                  setSidebarOpenMobile(false);
                }}
                className="crm-focus touch-target"
                style={{
                  padding: "8px 14px",
                  borderRadius: 6,
                  border: `1px solid ${palette.accent}`,
                  backgroundColor: palette.accent,
                  color: palette.accentText,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Xodimlar kirishi
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setViewMode("landing");
                  setSidebarOpenMobile(false);
                }}
                className="crm-focus touch-target"
                style={{
                  padding: "8px 14px",
                  borderRadius: 6,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.surface,
                  color: palette.text,
                  fontSize: 14,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Ommaviy sahifaga qaytish
              </button>
            )}
          </nav>
        </div>
      </header>

      {/* Mobil yig‘iladigan yon menyu (Collapsible mobile sidebar) */}
      {sidebarOpenMobile && (
        <div
          id="mobile-sidebar-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Yon menyu"
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 55,
            backgroundColor: "rgba(10, 12, 16, 0.56)",
            display: "flex",
          }}
        >
          <aside
            className="glass-panel"
            style={{
              width: "min(300px, 84vw)",
              height: "100%",
              padding: 18,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              overflowY: "auto",
            }}
          >
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 16,
                }}
              >
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    color: palette.textSubtle,
                  }}
                >
                  YON MENYU
                </span>
                <button
                  type="button"
                  onClick={() => setSidebarOpenMobile(false)}
                  className="crm-focus touch-target"
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: `1px solid ${palette.border}`,
                    backgroundColor: palette.surface,
                    color: palette.text,
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Yopish
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {sidebarItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={item.active ? "page" : undefined}
                    onClick={item.onSelect}
                    className="crm-focus touch-target"
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: item.active
                        ? `2px solid ${palette.accent}`
                        : `1px solid ${palette.border}`,
                      backgroundColor: item.active
                        ? palette.accentSoftBg
                        : palette.surface,
                      color: palette.text,
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      {item.label}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: palette.textMuted,
                        marginTop: 2,
                      }}
                    >
                      {item.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {viewMode === "crm" && isAuthenticated && (
              <button
                type="button"
                onClick={handleLogout}
                className="crm-focus touch-target"
                style={{
                  marginTop: 20,
                  width: "100%",
                  padding: 10,
                  borderRadius: 8,
                  border: `1px solid ${palette.border}`,
                  backgroundColor: palette.surface,
                  color: darkMode ? "#FCA5A5" : "#7F1D1D",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Chiqish
              </button>
            )}
          </aside>
          <div
            style={{ flex: 1 }}
            onClick={() => setSidebarOpenMobile(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {viewMode === "landing" ? (
        <div className="app-shell">
          {/* Desktop doimiy yon menyu (Persistent Sidebar) */}
          <aside
            aria-label="Sahifa bo‘limlari yon menyusi"
            className="desktop-sidebar glass-panel"
            style={{ borderRadius: 14, padding: 14 }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.08em",
                color: palette.textSubtle,
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              Bo‘limlar navigatsiyasi
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sidebarItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-current={item.active ? "page" : undefined}
                  onClick={item.onSelect}
                  className="crm-focus touch-target"
                  style={{
                    textAlign: "left",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: item.active
                      ? `2px solid ${palette.accent}`
                      : `1px solid ${palette.border}`,
                    backgroundColor: item.active
                      ? palette.accentSoftBg
                      : palette.surface,
                    color: palette.text,
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontWeight: item.active ? 700 : 600,
                      fontSize: 13,
                    }}
                  >
                    <span>{item.label}</span>
                    {item.active && (
                      <span
                        style={{
                          fontSize: 11,
                          padding: "2px 6px",
                          borderRadius: 9999,
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                        }}
                      >
                        Faol
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      color: palette.textMuted,
                      marginTop: 3,
                    }}
                  >
                    {item.hint}
                  </div>
                </button>
              ))}
            </div>

            <div
              style={{
                marginTop: 16,
                paddingTop: 12,
                borderTop: `1px solid ${palette.border}`,
                fontSize: 12,
                color: palette.textMuted,
              }}
            >
              <div>Tanlangan xonadon:</div>
              <strong style={{ color: palette.text }}>
                {selectedApartment.buildingName} · {selectedApartment.floor}-q · №
                {selectedApartment.number}
              </strong>
            </div>
          </aside>

          <main style={{ minWidth: 0 }}>
            {/* SPLIT HERO SECTION */}
            <section
              aria-labelledby="hero-heading"
              className="split-hero"
              style={{
                paddingBottom: 40,
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              <div>
                <p
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: palette.warmAccent,
                    textTransform: "uppercase",
                    margin: 0,
                  }}
                >
                  4 bino · 7 qavat · Shaffof tanlov (Demo)
                </p>
                <h1
                  id="hero-heading"
                  style={{
                    fontSize: "clamp(2rem, 3.8vw, 3.1rem)",
                    lineHeight: 1.12,
                    margin: "12px 0 16px",
                    color: palette.text,
                    fontWeight: 700,
                  }}
                >
                  Tabiiy yorug‘lik va aniq reja asosidagi xonadonlar
                </h1>
                <p
                  style={{
                    fontSize: 16,
                    lineHeight: 1.65,
                    color: palette.textMuted,
                    margin: "0 0 24px",
                    maxWidth: 540,
                  }}
                >
                  Har bir qavat va xonadonning maydoni, yo‘nalishi hamda
                  bandlik holatini oldindan ko‘ring va ortiqcha kutishsiz
                  murojaat qoldiring.
                </p>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 12,
                    alignItems: "center",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => jumpToLandingSection("xonadon-tanlash")}
                    className="crm-focus touch-target"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      padding: "12px 22px",
                      borderRadius: 8,
                      border: "none",
                      backgroundColor: palette.accent,
                      color: palette.accentText,
                      fontWeight: 600,
                      fontSize: 15,
                      cursor: "pointer",
                    }}
                  >
                    Xonadon tanlashni boshlash
                  </button>
                  <span style={{ fontSize: 13, color: palette.textSubtle }}>
                    56 ta demo xonadon · Tezkor aloqa
                  </span>
                </div>
              </div>

              <div
                className="glass-panel"
                style={{
                  borderRadius: 16,
                  padding: 18,
                }}
              >
                <svg
                  viewBox="0 0 480 270"
                  role="img"
                  aria-label="Majmuaning me’moriy ko‘rinishi (konsept)"
                  style={{
                    width: "100%",
                    height: "auto",
                    display: "block",
                    borderRadius: 12,
                  }}
                >
                  <rect
                    width="480"
                    height="270"
                    fill={darkMode ? "#13171E" : "#EAE6DE"}
                  />
                  <line
                    x1="0"
                    y1="224"
                    x2="480"
                    y2="224"
                    stroke={palette.border}
                    strokeWidth="2"
                  />
                  {[0, 1, 2, 3].map((idx) => {
                    const x = 48 + idx * 100;
                    const h = 132 + (idx % 2) * 24;
                    const y = 224 - h;
                    const isActive = selectedBuilding === idx + 1;
                    return (
                      <g key={idx}>
                        <rect
                          x={x}
                          y={y}
                          width="72"
                          height={h}
                          rx="6"
                          fill={
                            isActive
                              ? palette.accent
                              : darkMode
                                ? "#202632"
                                : "#FFFFFF"
                          }
                          stroke={palette.accent}
                          strokeWidth={isActive ? "2.5" : "1.5"}
                        />
                        <text
                          x={x + 36}
                          y={y - 8}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight="700"
                          fill={palette.text}
                        >
                          {["A", "B", "C", "D"][idx]} Blok
                        </text>
                      </g>
                    );
                  })}
                </svg>
                <p
                  style={{
                    fontSize: 12,
                    color: palette.textSubtle,
                    margin: "10px 0 0",
                  }}
                >
                  Konsept vizualizatsiya — namuna maqsadida tayyorlangan.
                </p>
              </div>
            </section>

            {/* 1-BO‘LIM: MAJMUANING TAVSIFI VA KO‘RSATKICHLARI (Faqat Majmua haqida) */}
            <section
              id="majmua"
              aria-labelledby="majmua-heading"
              onFocus={() => setActiveLandingSection("majmua")}
              style={{
                padding: "36px 0",
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 12,
                }}
              >
                <h2
                  id="majmua-heading"
                  style={{ fontSize: 24, margin: 0, color: palette.text }}
                >
                  Majmua arxitekturasi va infratuzilmasi
                </h2>
                <span style={{ fontSize: 12, color: palette.textSubtle }}>
                  Bo‘lim 01 · Majmua pasporti
                </span>
              </div>

              <p
                style={{
                  fontSize: 15,
                  lineHeight: 1.65,
                  color: palette.textMuted,
                  maxWidth: 780,
                  margin: "0 0 20px",
                }}
              >
                Majmua 4 ta alohida blok (A, B, C, D) va har birida 7 qavatdan
                iborat bo‘lib, yopiq hovli, kunduzgi-oqshom tabiiy yoritish va
                qulay kirish guruhlari bilan loyihalashtirilgan.
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 14,
                }}
              >
                <div
                  className="glass-panel"
                  style={{ borderRadius: 12, padding: 16 }}
                >
                  <div style={{ fontSize: 12, color: palette.textSubtle }}>
                    Bloklar soni
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      marginTop: 4,
                      color: palette.text,
                    }}
                  >
                    4 ta blok
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: palette.textMuted,
                      marginTop: 4,
                    }}
                  >
                    A, B, C va D korpuslar
                  </div>
                </div>

                <div
                  className="glass-panel"
                  style={{ borderRadius: 12, padding: 16 }}
                >
                  <div style={{ fontSize: 12, color: palette.textSubtle }}>
                    Qavatlilik
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      marginTop: 4,
                      color: palette.text,
                    }}
                  >
                    7 qavat
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: palette.textMuted,
                      marginTop: 4,
                    }}
                  >
                    Har qavatda 2 ta xonadon
                  </div>
                </div>

                <div
                  className="glass-panel"
                  style={{ borderRadius: 12, padding: 16 }}
                >
                  <div style={{ fontSize: 12, color: palette.textSubtle }}>
                    Xonadonlar (demo)
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      marginTop: 4,
                      color: palette.text,
                    }}
                  >
                    {apartments.length} ta
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: palette.textMuted,
                      marginTop: 4,
                    }}
                  >
                    2, 3 va 4 xonali variantlar
                  </div>
                </div>

                <div
                  className="glass-panel"
                  style={{ borderRadius: 12, padding: 16 }}
                >
                  <div style={{ fontSize: 12, color: palette.textSubtle }}>
                    Maydon diapazoni
                  </div>
                  <div
                    style={{
                      fontSize: 22,
                      fontWeight: 700,
                      marginTop: 4,
                      color: palette.text,
                    }}
                  >
                    65.5 – 135.5 m²
                  </div>
                  <div
                    style={{
                      fontSize: 12,
                      color: palette.textMuted,
                      marginTop: 4,
                    }}
                  >
                    Funksional zonalashgan
                  </div>
                </div>
              </div>
            </section>

            {/* 2-BO‘LIM: XONADON TANLASH (Faqat blok, qavat va xonadon tanlash) */}
            <section
              id="xonadon-tanlash"
              aria-labelledby="xonadon-tanlash-heading"
              onFocus={() => setActiveLandingSection("xonadon-tanlash")}
              style={{
                padding: "36px 0",
                borderBottom: `1px solid ${palette.border}`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  marginBottom: 20,
                }}
              >
                <div>
                  <h2
                    id="xonadon-tanlash-heading"
                    style={{ fontSize: 24, margin: "0 0 4px" }}
                  >
                    Xonadon tanlash
                  </h2>
                  <p
                    style={{
                      fontSize: 14,
                      color: palette.textMuted,
                      margin: 0,
                    }}
                  >
                    Yo‘l: <strong>Majmua</strong> →{" "}
                    <strong>{selectedApartment.buildingName}</strong> →{" "}
                    <strong>{selectedApartment.floor}-qavat</strong> →{" "}
                    <strong>№{selectedApartment.number}</strong>
                  </p>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => stepApartment(-1)}
                    className="crm-focus touch-target"
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      cursor: "pointer",
                    }}
                  >
                    ← Oldingi
                  </button>
                  <button
                    type="button"
                    onClick={() => stepApartment(1)}
                    className="crm-focus touch-target"
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      cursor: "pointer",
                    }}
                  >
                    Keyingi →
                  </button>
                  <button
                    type="button"
                    onClick={resetCameraAndSelection}
                    className="crm-focus touch-target"
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      cursor: "pointer",
                    }}
                  >
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseFallbackList((v) => !v)}
                    className="crm-focus touch-target"
                    style={{
                      padding: "8px 12px",
                      borderRadius: 6,
                      border: `1px solid ${palette.accent}`,
                      backgroundColor: useFallbackList
                        ? palette.accent
                        : palette.surface,
                      color: useFallbackList
                        ? palette.accentText
                        : palette.text,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {useFallbackList && webglSupported
                      ? "3D rejimga o‘tish"
                      : "Ro‘yxat va rasm fallback"}
                  </button>
                </div>
              </div>

              {(!webglSupported || reducedMotion) && (
                <div
                  role="status"
                  style={{
                    padding: "12px 16px",
                    borderRadius: 8,
                    backgroundColor: palette.surfaceMuted,
                    border: `1px solid ${palette.border}`,
                    marginBottom: 20,
                    fontSize: 14,
                  }}
                >
                  {!webglSupported
                    ? "Qurilmada WebGL aniqlanmadi — ro‘yxat va rasmli fallback faol."
                    : "Reduced motion rejimi yoqilgan — harakatlar cheklangan va ro‘yxat/rasm ko‘rinishi tavsiya etiladi."}
                </div>
              )}

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                  gap: 16,
                  marginBottom: 20,
                }}
              >
                <div>
                  <div
                    style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}
                  >
                    1. Bino tanlang (4 bino)
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {[1, 2, 3, 4].map((b) => {
                      const active = selectedBuilding === b;
                      return (
                        <button
                          key={b}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedBuilding(b);
                            const firstOnFloor = apartments.find(
                              (a) =>
                                a.buildingIndex === b &&
                                a.floor === selectedFloor
                            );
                            if (firstOnFloor) setSelectedAptId(firstOnFloor.id);
                          }}
                          className="crm-focus touch-target"
                          style={{
                            padding: "8px 14px",
                            borderRadius: 6,
                            border: active
                              ? `2px solid ${palette.accent}`
                              : `1px solid ${palette.border}`,
                            backgroundColor: active
                              ? palette.accent
                              : palette.surface,
                            color: active
                              ? palette.accentText
                              : palette.text,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {["A", "B", "C", "D"][b - 1]} Blok
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div
                    style={{ fontSize: 13, fontWeight: 700, marginBottom: 8 }}
                  >
                    2. Qavat tanlang (7 qavat)
                  </div>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                    {[1, 2, 3, 4, 5, 6, 7].map((fl) => {
                      const active = selectedFloor === fl;
                      return (
                        <button
                          key={fl}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedFloor(fl);
                            const firstOnFloor = apartments.find(
                              (a) =>
                                a.buildingIndex === selectedBuilding &&
                                a.floor === fl
                            );
                            if (firstOnFloor) setSelectedAptId(firstOnFloor.id);
                          }}
                          className="crm-focus touch-target"
                          style={{
                            padding: "8px 12px",
                            borderRadius: 6,
                            border: active
                              ? `2px solid ${palette.accent}`
                              : `1px solid ${palette.border}`,
                            backgroundColor: active
                              ? palette.accent
                              : palette.surface,
                            color: active
                              ? palette.accentText
                              : palette.text,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {fl}-q
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                  gap: 24,
                  alignItems: "start",
                }}
              >
                <div>
                  {!useFallbackList && webglSupported && !reducedMotion ? (
                    <div
                      style={{
                        backgroundColor: palette.surfaceMuted,
                        border: `1px solid ${palette.border}`,
                        borderRadius: 16,
                        padding: 16,
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 12,
                        }}
                      >
                        <span style={{ fontSize: 13, fontWeight: 700 }}>
                          3D Sahna ({selectedApartment.buildingName},{" "}
                          {selectedApartment.floor}-qavat)
                        </span>
                        <div style={{ display: "flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => setYawDeg((y) => y - 15)}
                            className="crm-focus touch-target"
                            aria-label="Kamerani chapga burish"
                            style={{
                              padding: "6px 10px",
                              borderRadius: 6,
                              border: `1px solid ${palette.border}`,
                              backgroundColor: palette.surface,
                              color: palette.text,
                              cursor: "pointer",
                            }}
                          >
                            ⟲
                          </button>
                          <button
                            type="button"
                            onClick={() => setYawDeg((y) => y + 15)}
                            className="crm-focus touch-target"
                            aria-label="Kamerani o‘ngga burish"
                            style={{
                              padding: "6px 10px",
                              borderRadius: 6,
                              border: `1px solid ${palette.border}`,
                              backgroundColor: palette.surface,
                              color: palette.text,
                              cursor: "pointer",
                            }}
                          >
                            ⟳
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setPitchDeg((p) => (p === 16 ? 8 : 16))
                            }
                            className="crm-focus touch-target"
                            style={{
                              padding: "6px 10px",
                              borderRadius: 6,
                              border: `1px solid ${palette.border}`,
                              backgroundColor: palette.surface,
                              color: palette.text,
                              fontSize: 12,
                              cursor: "pointer",
                            }}
                          >
                            Burchak
                          </button>
                        </div>
                      </div>

                      <div
                        style={{
                          minHeight: 240,
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "center",
                          alignItems: "center",
                          gap: 8,
                          padding: 16,
                          borderRadius: 12,
                          backgroundColor: palette.surface,
                          border: `1px solid ${palette.border}`,
                          transform: `perspective(800px) rotateX(${pitchDeg}deg) rotateY(${yawDeg}deg)`,
                          transition:
                            "transform 220ms cubic-bezier(0.2, 0, 0, 1)",
                        }}
                      >
                        {[7, 6, 5, 4, 3, 2, 1].map((fl) => {
                          const isCurrentFloor = fl === selectedFloor;
                          return (
                            <button
                              key={fl}
                              type="button"
                              onClick={() => {
                                setSelectedFloor(fl);
                                const match = apartments.find(
                                  (a) =>
                                    a.buildingIndex === selectedBuilding &&
                                    a.floor === fl
                                );
                                if (match) setSelectedAptId(match.id);
                              }}
                              className="crm-focus"
                              style={{
                                width: "100%",
                                maxWidth: 320,
                                padding: "8px 12px",
                                borderRadius: 6,
                                border: isCurrentFloor
                                  ? `2px solid ${palette.accent}`
                                  : `1px solid ${palette.border}`,
                                backgroundColor: isCurrentFloor
                                  ? palette.accentSoftBg
                                  : palette.surfaceMuted,
                                color: palette.text,
                                fontWeight: isCurrentFloor ? 700 : 500,
                                display: "flex",
                                justifyContent: "space-between",
                                cursor: "pointer",
                              }}
                            >
                              <span>
                                {selectedApartment.buildingName} · {fl}-qavat
                              </span>
                              <span>
                                {isCurrentFloor ? "Tanlangan qavat" : "Tanlash"}
                              </span>
                            </button>
                          );
                        })}
                      </div>

                      <div style={{ marginTop: 14 }}>
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            marginBottom: 8,
                          }}
                        >
                          {selectedApartment.buildingName}, {selectedFloor}
                          -qavat xonadonlari:
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns:
                              "repeat(auto-fit, minmax(180px, 1fr))",
                            gap: 10,
                          }}
                        >
                          {floorApartments.map((apt) => {
                            const isSelected = apt.id === selectedApartment.id;
                            return (
                              <button
                                key={apt.id}
                                type="button"
                                aria-pressed={isSelected}
                                onClick={(e) =>
                                  selectApartment(apt, true, e.currentTarget)
                                }
                                className="crm-focus touch-target"
                                style={{
                                  textAlign: "left",
                                  padding: 12,
                                  borderRadius: 10,
                                  border: isSelected
                                    ? `2px solid ${palette.accent}`
                                    : `1px solid ${palette.border}`,
                                  backgroundColor: palette.surface,
                                  color: palette.text,
                                  cursor: "pointer",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    gap: 6,
                                  }}
                                >
                                  <strong>№{apt.number}</strong>
                                  <span style={getStatusBadgeStyle(apt.status)}>
                                    {STATUS_META[apt.status].badge}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    fontSize: 13,
                                    color: palette.textMuted,
                                    marginTop: 6,
                                  }}
                                >
                                  {apt.rooms} xona · {apt.areaM2} m²
                                </div>
                                <div
                                  style={{
                                    fontSize: 13,
                                    fontWeight: 700,
                                    marginTop: 4,
                                  }}
                                >
                                  {formatUzs(apt.priceUzs)}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div
                      style={{
                        backgroundColor: palette.surface,
                        border: `1px solid ${palette.border}`,
                        borderRadius: 16,
                        padding: 16,
                      }}
                    >
                      <h3 style={{ fontSize: 16, margin: "0 0 12px" }}>
                        {selectedApartment.buildingName}, {selectedFloor}-qavat
                        xonadonlar ro‘yxati (Fallback)
                      </h3>
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: 10,
                        }}
                      >
                        {floorApartments.map((apt) => {
                          const isSelected = apt.id === selectedApartment.id;
                          return (
                            <div
                              key={apt.id}
                              style={{
                                display: "flex",
                                flexWrap: "wrap",
                                justifyContent: "space-between",
                                alignItems: "center",
                                gap: 10,
                                padding: 12,
                                borderRadius: 10,
                                border: isSelected
                                  ? `2px solid ${palette.accent}`
                                  : `1px solid ${palette.border}`,
                                backgroundColor: isSelected
                                  ? palette.accentSoftBg
                                  : palette.surface,
                              }}
                            >
                              <div>
                                <strong>№{apt.number}</strong> · {apt.rooms}{" "}
                                xona · {apt.areaM2} m²
                                <div
                                  style={{
                                    fontSize: 13,
                                    color: palette.textMuted,
                                  }}
                                >
                                  {formatUzs(apt.priceUzs)}
                                </div>
                              </div>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                }}
                              >
                                <span style={getStatusBadgeStyle(apt.status)}>
                                  {STATUS_META[apt.status].badge}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) =>
                                    selectApartment(apt, true, e.currentTarget)
                                  }
                                  className="crm-focus touch-target"
                                  style={{
                                    padding: "6px 12px",
                                    borderRadius: 6,
                                    border: `1px solid ${palette.accent}`,
                                    backgroundColor: palette.accent,
                                    color: palette.accentText,
                                    fontSize: 13,
                                    fontWeight: 600,
                                    cursor: "pointer",
                                  }}
                                >
                                  Ko‘rish
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Glassmorphism tafsilot kartasi */}
                <aside aria-label="Tanlangan xonadon tafsiloti">
                  <div
                    className="glass-panel"
                    style={{ borderRadius: 16, padding: 20 }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <h3 style={{ fontSize: 18, margin: 0 }}>
                        {selectedApartment.buildingName} ·{" "}
                        {selectedApartment.floor}-qavat · №
                        {selectedApartment.number}
                      </h3>
                      <span
                        style={getStatusBadgeStyle(selectedApartment.status)}
                      >
                        {STATUS_META[selectedApartment.status].badge}
                      </span>
                    </div>

                    <dl
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: 10,
                        margin: "14px 0",
                      }}
                    >
                      <div>
                        <dt style={{ fontSize: 12, color: palette.textSubtle }}>
                          Xona soni
                        </dt>
                        <dd style={{ margin: "2px 0 0", fontWeight: 700 }}>
                          {selectedApartment.rooms} xonali
                        </dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: 12, color: palette.textSubtle }}>
                          Maydoni
                        </dt>
                        <dd style={{ margin: "2px 0 0", fontWeight: 700 }}>
                          {selectedApartment.areaM2} m²
                        </dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: 12, color: palette.textSubtle }}>
                          Narxi (demo)
                        </dt>
                        <dd style={{ margin: "2px 0 0", fontWeight: 700 }}>
                          {formatUzs(selectedApartment.priceUzs)}
                        </dd>
                      </div>
                      <div>
                        <dt style={{ fontSize: 12, color: palette.textSubtle }}>
                          Yo‘nalish
                        </dt>
                        <dd
                          style={{
                            margin: "2px 0 0",
                            fontWeight: 600,
                            fontSize: 13,
                          }}
                        >
                          {selectedApartment.orientation}
                        </dd>
                      </div>
                    </dl>

                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        marginBottom: 12,
                        flexWrap: "wrap",
                      }}
                    >
                      {(
                        [
                          { id: "plan", label: "Planirovka" },
                          { id: "cutaway", label: "Cutaway (ichki)" },
                          { id: "interior", label: "Interyer (konsept)" },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={detailMode === m.id}
                          onClick={() => setDetailMode(m.id)}
                          className="crm-focus touch-target"
                          style={{
                            padding: "6px 10px",
                            borderRadius: 6,
                            border:
                              detailMode === m.id
                                ? `2px solid ${palette.accent}`
                                : `1px solid ${palette.border}`,
                            backgroundColor:
                              detailMode === m.id
                                ? palette.accent
                                : palette.surface,
                            color:
                              detailMode === m.id
                                ? palette.accentText
                                : palette.text,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: "pointer",
                          }}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>

                    <div
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        backgroundColor: palette.surfaceMuted,
                        border: `1px solid ${palette.border}`,
                        fontSize: 13,
                      }}
                    >
                      {detailMode === "plan" && (
                        <>
                          <strong>Konsept planirovka:</strong>{" "}
                          {selectedApartment.rooms} xonali sxema.
                          <div
                            style={{
                              fontSize: 12,
                              color: palette.textSubtle,
                              marginTop: 4,
                            }}
                          >
                            Eslatma: bu tasvir namuna/konsept ko‘rinish bo‘lib,
                            rasmiy texnik muhandislik rejasi emas.
                          </div>
                        </>
                      )}
                      {detailMode === "cutaway" && (
                        <>
                          <strong>Cutaway ko‘rinish:</strong>{" "}
                          {selectedApartment.cutawaySummary}
                        </>
                      )}
                      {detailMode === "interior" && (
                        <>
                          <strong>Interyer konsepti:</strong>{" "}
                          {selectedApartment.interiorSummary}
                        </>
                      )}
                    </div>

                    {selectedApartment.status === "sold" && (
                      <p
                        style={{
                          fontSize: 13,
                          color: darkMode ? "#FCA5A5" : "#7F1D1D",
                          margin: "10px 0 0",
                          fontWeight: 600,
                        }}
                      >
                        Bu xonadon &ldquo;Sotilgan&rdquo; holatda — muqobil
                        xonadon tanlash yoki muqobil variant bo‘yicha murojaat
                        qoldirishingiz mumkin.
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => jumpToLandingSection("aloqa")}
                      className="crm-focus touch-target"
                      style={{
                        marginTop: 14,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: "100%",
                        padding: "10px 14px",
                        borderRadius: 8,
                        border: "none",
                        backgroundColor: palette.accent,
                        color: palette.accentText,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Shu xonadon bo‘yicha murojaatga o‘tish
                    </button>
                  </div>
                </aside>
              </div>
            </section>

            {/* 3-BO‘LIM: ALOQA VA MUROJAAT FORMASI (Alohida bo‘lim) */}
            <section
              id="aloqa"
              aria-labelledby="aloqa-heading"
              onFocus={() => setActiveLandingSection("aloqa")}
              style={{ paddingTop: 36 }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "baseline",
                  flexWrap: "wrap",
                  gap: 8,
                  marginBottom: 16,
                }}
              >
                <h2 id="aloqa-heading" style={{ fontSize: 24, margin: 0 }}>
                  Savdo ofisi bilan aloqa va murojaat
                </h2>
                <span style={{ fontSize: 12, color: palette.textSubtle }}>
                  Bo‘lim 03 · Aloqa markazi
                </span>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
                  gap: 24,
                  alignItems: "start",
                }}
              >
                <div
                  className="glass-panel"
                  style={{ borderRadius: 16, padding: 20 }}
                >
                  <h3 style={{ fontSize: 18, margin: "0 0 10px" }}>
                    Ofis manzili va ish tartibi
                  </h3>
                  <p
                    style={{
                      fontSize: 14,
                      color: palette.textMuted,
                      lineHeight: 1.6,
                      margin: "0 0 14px",
                    }}
                  >
                    Menejerlarimiz tanlangan xonadonning to‘lov grafigi,
                    shartnoma shartlari va ko‘rik vaqti bo‘yicha javob beradi.
                  </p>
                  <div
                    style={{
                      fontSize: 14,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div>
                      Telefon (demo):{" "}
                      <a
                        href="tel:+998712000000"
                        className="crm-focus"
                        style={{
                          color: darkMode ? "#8AB8EC" : palette.accent,
                          fontWeight: 700,
                        }}
                      >
                        +998 71 200 00 00
                      </a>
                    </div>
                    <div>
                      Ish vaqti: <strong>Dush–Shan, 09:00 – 19:00</strong>
                    </div>
                    <div>
                      Kompaniya kodi: <strong>{companyId}</strong>
                    </div>
                  </div>
                </div>

                <form
                  id="murojaat-formasi"
                  onSubmit={handleInquirySubmit}
                  className="glass-panel"
                  style={{
                    borderRadius: 16,
                    padding: 20,
                  }}
                >
                  <h3 style={{ fontSize: 18, margin: "0 0 6px" }}>
                    Tezkor murojaat qoldirish
                  </h3>
                  <p
                    style={{
                      fontSize: 13,
                      color: palette.textMuted,
                      margin: "0 0 14px",
                    }}
                  >
                    Tanlangan obyekt:{" "}
                    <strong>
                      №{selectedApartment.number} (
                      {selectedApartment.buildingName},{" "}
                      {selectedApartment.floor}-qavat)
                    </strong>
                  </p>

                  {inquiryFeedback && (
                    <div
                      role={
                        inquiryFeedback.type === "error" ? "alert" : "status"
                      }
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        marginBottom: 14,
                        fontSize: 13,
                        backgroundColor:
                          inquiryFeedback.type === "error"
                            ? darkMode
                              ? "rgba(239, 68, 68, 0.16)"
                              : "#FDE8E8"
                            : darkMode
                              ? "rgba(34, 197, 94, 0.16)"
                              : "#E7F3EC",
                        color:
                          inquiryFeedback.type === "error"
                            ? darkMode
                              ? "#FCA5A5"
                              : "#7F1D1D"
                            : darkMode
                              ? "#86EFAC"
                              : "#14532D",
                      }}
                    >
                      {inquiryFeedback.text}
                    </div>
                  )}

                  <label
                    htmlFor="inq-name"
                    style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    Ismingiz
                  </label>
                  <input
                    id="inq-name"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Masalan: Sardorbek Olimov"
                    className="crm-focus"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      marginBottom: 12,
                      boxSizing: "border-box",
                    }}
                  />

                  <label
                    htmlFor="inq-phone"
                    style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    Telefon raqami
                  </label>
                  <input
                    id="inq-phone"
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+998 90 123 45 67"
                    className="crm-focus"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      marginBottom: 12,
                      boxSizing: "border-box",
                    }}
                  />

                  <label
                    htmlFor="inq-comment"
                    style={{
                      display: "block",
                      fontSize: 13,
                      fontWeight: 600,
                      marginBottom: 4,
                    }}
                  >
                    Izoh (ixtiyoriy)
                  </label>
                  <textarea
                    id="inq-comment"
                    rows={3}
                    value={customerComment}
                    onChange={(e) => setCustomerComment(e.target.value)}
                    placeholder="Qulay vaqt yoki savolingiz..."
                    className="crm-focus"
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: 8,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                      marginBottom: 14,
                      boxSizing: "border-box",
                    }}
                  />

                  <button
                    type="submit"
                    disabled={submittingInquiry}
                    className="crm-focus touch-target"
                    style={{
                      width: "100%",
                      padding: "11px 16px",
                      borderRadius: 8,
                      border: "none",
                      backgroundColor: submittingInquiry
                        ? palette.textSubtle
                        : palette.accent,
                      color: palette.accentText,
                      fontWeight: 600,
                      fontSize: 15,
                      cursor: submittingInquiry ? "not-allowed" : "pointer",
                    }}
                  >
                    {submittingInquiry
                      ? "Yuborilmoqda..."
                      : "Murojaat yuborish"}
                  </button>
                </form>
              </div>
            </section>

            {mobileDetailOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Xonadon batafsil ma’lumoti"
                style={{
                  position: "fixed",
                  inset: 0,
                  zIndex: 50,
                  backgroundColor: "rgba(10, 12, 16, 0.56)",
                  display: "flex",
                  alignItems: "flex-end",
                }}
              >
                <div
                  className="glass-panel"
                  style={{
                    width: "100%",
                    maxHeight: "85vh",
                    overflowY: "auto",
                    borderTopLeftRadius: 16,
                    borderTopRightRadius: 16,
                    padding: 20,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <h3 style={{ margin: 0, fontSize: 18 }}>
                      {selectedApartment.buildingName} ·{" "}
                      {selectedApartment.floor}-qavat · №
                      {selectedApartment.number}
                    </h3>
                    <button
                      ref={closeSheetBtnRef}
                      type="button"
                      onClick={() => setMobileDetailOpen(false)}
                      className="crm-focus touch-target"
                      style={{
                        padding: "8px 12px",
                        borderRadius: 6,
                        border: `1px solid ${palette.border}`,
                        backgroundColor: palette.surface,
                        color: palette.text,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      Yopish
                    </button>
                  </div>
                  <p
                    style={{
                      fontSize: 14,
                      color: palette.textMuted,
                      margin: "10px 0",
                    }}
                  >
                    {selectedApartment.rooms} xona · {selectedApartment.areaM2}{" "}
                    m² · <strong>{formatUzs(selectedApartment.priceUzs)}</strong>{" "}
                    ·{" "}
                    <strong>
                      {STATUS_META[selectedApartment.status].label}
                    </strong>
                  </p>
                  <p
                    style={{
                      fontSize: 13,
                      color: palette.textMuted,
                      margin: "0 0 14px",
                    }}
                  >
                    {selectedApartment.cutawaySummary}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileDetailOpen(false);
                      jumpToLandingSection("aloqa");
                    }}
                    className="crm-focus touch-target"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "100%",
                      padding: 12,
                      borderRadius: 8,
                      border: "none",
                      backgroundColor: palette.accent,
                      color: palette.accentText,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Murojaat qoldirishga o‘tish
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      ) : !isAuthenticated ? (
        <main style={{ maxWidth: 440, margin: "48px auto", padding: "0 16px" }}>
          <form
            onSubmit={handleLogin}
            className="glass-panel"
            style={{
              borderRadius: 14,
              padding: 24,
            }}
          >
            <h1 style={{ fontSize: 22, margin: "0 0 8px" }}>
              Xodimlar kirishi
            </h1>
            <p
              style={{
                fontSize: 14,
                color: palette.textMuted,
                margin: "0 0 16px",
              }}
            >
              CRM ma’lumotlarini ko‘rish va boshqarish uchun xodim hisobiga
              kiring.
            </p>

            {authMessage && (
              <div
                role="alert"
                style={{
                  padding: 10,
                  borderRadius: 6,
                  marginBottom: 14,
                  fontSize: 13,
                  backgroundColor:
                    authMessage.type === "error"
                      ? darkMode
                        ? "rgba(239, 68, 68, 0.16)"
                        : "#FDE8E8"
                      : darkMode
                        ? "rgba(34, 197, 94, 0.16)"
                        : "#E7F3EC",
                  color:
                    authMessage.type === "error"
                      ? darkMode
                        ? "#FCA5A5"
                        : "#7F1D1D"
                      : darkMode
                        ? "#86EFAC"
                        : "#14532D",
                }}
              >
                {authMessage.text}
              </div>
            )}

            <label
              htmlFor="crm-company"
              style={{
                display: "block",
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 4,
              }}
            >
              Kompaniya (slug / ID)
            </label>
            <input
              id="crm-company"
              type="text"
              value={companyId}
              onChange={(e) => setCompanyId(e.target.value)}
              className="crm-focus"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 6,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                marginBottom: 12,
                boxSizing: "border-box",
              }}
            />

            <label
              htmlFor="crm-username"
              style={{
                display: "block",
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 4,
              }}
            >
              Foydalanuvchi nomi
            </label>
            <input
              id="crm-username"
              type="text"
              value={usernameInput}
              onChange={(e) => setUsernameInput(e.target.value)}
              className="crm-focus"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 6,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                marginBottom: 12,
                boxSizing: "border-box",
              }}
            />

            <label
              htmlFor="crm-password"
              style={{
                display: "block",
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 4,
              }}
            >
              Parol
            </label>
            <input
              id="crm-password"
              type="password"
              value={passwordInput}
              onChange={(e) => setPasswordInput(e.target.value)}
              className="crm-focus"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 6,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: palette.text,
                marginBottom: 16,
                boxSizing: "border-box",
              }}
            />

            <button
              type="submit"
              disabled={authLoading}
              className="crm-focus touch-target"
              style={{
                width: "100%",
                padding: 11,
                borderRadius: 8,
                border: "none",
                backgroundColor: palette.accent,
                color: palette.accentText,
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {authLoading ? "Kirilmoqda..." : "Kirish"}
            </button>
          </form>
        </main>
      ) : (
        <div className="app-shell">
          <aside
            aria-label="CRM bo‘limlari yon menyusi"
            className="desktop-sidebar glass-panel"
            style={{ borderRadius: 14, padding: 14 }}
          >
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: "0.06em",
                color: palette.textSubtle,
                marginBottom: 10,
              }}
            >
              CRM BOSHQARUV ({companyId})
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {sidebarItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-current={item.active ? "page" : undefined}
                  onClick={item.onSelect}
                  className="crm-focus touch-target"
                  style={{
                    textAlign: "left",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: item.active
                      ? `2px solid ${palette.accent}`
                      : `1px solid ${palette.border}`,
                    backgroundColor: item.active
                      ? palette.accentSoftBg
                      : palette.surface,
                    color: palette.text,
                    fontWeight: item.active ? 700 : 500,
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontSize: 13 }}>{item.label}</div>
                  <div
                    style={{
                      fontSize: 11,
                      color: palette.textMuted,
                      marginTop: 2,
                    }}
                  >
                    {item.hint}
                  </div>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="crm-focus touch-target"
              style={{
                marginTop: 16,
                width: "100%",
                padding: "9px 12px",
                borderRadius: 8,
                border: `1px solid ${palette.border}`,
                backgroundColor: palette.surface,
                color: darkMode ? "#FCA5A5" : "#7F1D1D",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              Chiqish
            </button>
          </aside>

          <section style={{ minWidth: 0 }}>
            {crmError && (
              <div
                role="alert"
                style={{
                  padding: 12,
                  borderRadius: 8,
                  backgroundColor: darkMode
                    ? "rgba(239, 68, 68, 0.16)"
                    : "#FDE8E8",
                  color: darkMode ? "#FCA5A5" : "#7F1D1D",
                  marginBottom: 16,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <span>{crmError}</span>
                <button
                  type="button"
                  onClick={loadCrmData}
                  className="crm-focus"
                  style={{
                    padding: "6px 10px",
                    borderRadius: 6,
                    border: `1px solid ${palette.border}`,
                    backgroundColor: palette.surface,
                    color: palette.text,
                    cursor: "pointer",
                  }}
                >
                  Qayta urinish
                </button>
              </div>
            )}

            {crmLoading && (
              <p role="status" style={{ fontSize: 14, color: palette.textMuted }}>
                API ma’lumotlari yuklanmoqda...
              </p>
            )}

            {crmTab === "dashboard" && (
              <div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    marginBottom: 16,
                  }}
                >
                  <div>
                    <h1 style={{ fontSize: 22, margin: 0 }}>Dashboard</h1>
                    <p
                      style={{
                        fontSize: 13,
                        color: palette.textSubtle,
                        margin: "4px 0 0",
                      }}
                    >
                      Davr: <strong>{periodFilter}</strong> · Xonadon
                      statuslari: <strong>Demo</strong> · Murojaat/Bitim:{" "}
                      <strong>{companyId}</strong>
                    </p>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {(["7d", "30d", "90d"] as const).map((p) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={periodFilter === p}
                        onClick={() => setPeriodFilter(p)}
                        className="crm-focus touch-target"
                        style={{
                          padding: "6px 12px",
                          borderRadius: 6,
                          border:
                            periodFilter === p
                              ? `2px solid ${palette.accent}`
                              : `1px solid ${palette.border}`,
                          backgroundColor:
                            periodFilter === p
                              ? palette.accent
                              : palette.surface,
                          color:
                            periodFilter === p
                              ? palette.accentText
                              : palette.text,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(170px, 1fr))",
                    gap: 12,
                    marginBottom: 20,
                  }}
                >
                  <div
                    className="glass-panel"
                    style={{ borderRadius: 12, padding: 14 }}
                  >
                    <div style={{ fontSize: 12, color: palette.textSubtle }}>
                      Murojaatlar ({periodFilter})
                    </div>
                    <div
                      style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}
                    >
                      {dashboardMetrics.leadCount} ta
                    </div>
                  </div>
                  <div
                    className="glass-panel"
                    style={{ borderRadius: 12, padding: 14 }}
                  >
                    <div style={{ fontSize: 12, color: palette.textSubtle }}>
                      Bo‘sh xonadon (Demo)
                    </div>
                    <div
                      style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}
                    >
                      {dashboardMetrics.availableCount} ta
                    </div>
                  </div>
                  <div
                    className="glass-panel"
                    style={{ borderRadius: 12, padding: 14 }}
                  >
                    <div style={{ fontSize: 12, color: palette.textSubtle }}>
                      Bron / Sotilgan (Demo)
                    </div>
                    <div
                      style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}
                    >
                      {dashboardMetrics.reservedCount} /{" "}
                      {dashboardMetrics.soldCount}
                    </div>
                  </div>
                  <div
                    className="glass-panel"
                    style={{ borderRadius: 12, padding: 14 }}
                  >
                    <div style={{ fontSize: 12, color: palette.textSubtle }}>
                      Yakunlangan (won)
                    </div>
                    <div
                      style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}
                    >
                      {dashboardMetrics.wonCount} ta
                    </div>
                  </div>
                </div>

                <div
                  className="glass-panel"
                  style={{ borderRadius: 14, padding: 16 }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 12,
                    }}
                  >
                    <h2 style={{ fontSize: 16, margin: 0 }}>
                      Murojaatlar dinamikasi va savdo voronkasi
                    </h2>
                    <span style={{ fontSize: 12, color: palette.textSubtle }}>
                      Shkala: soni (ta) · Manba: {companyId} + Demo xonadonlar
                    </span>
                  </div>
                  {companyInquiries.length === 0 ? (
                    <p style={{ fontSize: 14, color: palette.textMuted }}>
                      Tanlangan davr va kompaniya bo‘yicha murojaatlar
                      topilmadi.
                    </p>
                  ) : (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 10,
                      }}
                    >
                      {DEAL_STAGES.map((st) => {
                        const count =
                          companyInquiries.filter((i) => i.stage === st.key)
                            .length * periodMultiplier;
                        const widthPct = Math.min(100, count * 25);
                        return (
                          <div key={st.key}>
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                fontSize: 13,
                                marginBottom: 4,
                              }}
                            >
                              <span>{st.label}</span>
                              <strong>{count} ta</strong>
                            </div>
                            <div
                              style={{
                                height: 10,
                                backgroundColor: palette.surfaceMuted,
                                borderRadius: 9999,
                                overflow: "hidden",
                              }}
                            >
                              <div
                                style={{
                                  width: `${widthPct}%`,
                                  height: "100%",
                                  backgroundColor: palette.accent,
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {crmTab === "kanban" && (
              <div>
                <h1 style={{ fontSize: 22, margin: "0 0 6px" }}>
                  Murojaatlar & Kanban
                </h1>
                <p
                  style={{
                    fontSize: 13,
                    color: palette.textMuted,
                    margin: "0 0 16px",
                  }}
                >
                  Kartochkani drag-and-drop yoki tugmalar/klaviatura orqali
                  ko‘chiring. &ldquo;Sotuv yakunlandi&rdquo; (<code>won</code>)
                  bosqichi qo‘shimcha tasdiq talab qiladi.
                </p>

                {wonConfirmStage && (
                  <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Sotuvni yakunlashni tasdiqlash"
                    className="glass-panel"
                    style={{
                      padding: 14,
                      borderRadius: 12,
                      marginBottom: 16,
                    }}
                  >
                    <strong>Sotuvni yakunlashni tasdiqlaysizmi?</strong>
                    <p
                      style={{
                        fontSize: 13,
                        color: palette.textMuted,
                        margin: "6px 0 12px",
                      }}
                    >
                      Murojaat <strong>won</strong> bosqichiga o‘tkaziladi.
                    </p>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button
                        type="button"
                        onClick={() => {
                          const target = wonConfirmStage;
                          setWonConfirmStage(null);
                          if (target)
                            applyStageChange(
                              target.inquiryId,
                              target.targetStage,
                              true
                            );
                        }}
                        className="crm-focus touch-target"
                        style={{
                          padding: "8px 14px",
                          borderRadius: 6,
                          border: "none",
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Tasdiqlash
                      </button>
                      <button
                        type="button"
                        onClick={() => setWonConfirmStage(null)}
                        className="crm-focus touch-target"
                        style={{
                          padding: "8px 14px",
                          borderRadius: 6,
                          border: `1px solid ${palette.border}`,
                          backgroundColor: palette.surface,
                          color: palette.text,
                          cursor: "pointer",
                        }}
                      >
                        Bekor qilish
                      </button>
                    </div>
                  </div>
                )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns:
                      "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 12,
                  }}
                >
                  {DEAL_STAGES.map((col) => {
                    const cards = companyInquiries.filter(
                      (i) => i.stage === col.key
                    );
                    return (
                      <div
                        key={col.key}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          const id = e.dataTransfer.getData("text/plain");
                          if (id) applyStageChange(id, col.key);
                        }}
                        style={{
                          backgroundColor: palette.surfaceMuted,
                          border: `1px solid ${palette.border}`,
                          borderRadius: 10,
                          padding: 10,
                          minHeight: 220,
                        }}
                      >
                        <div
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            marginBottom: 8,
                          }}
                        >
                          {col.label} ({cards.length})
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: 8,
                          }}
                        >
                          {cards.map((card) => (
                            <div
                              key={card.id}
                              draggable
                              onDragStart={(e) =>
                                e.dataTransfer.setData("text/plain", card.id)
                              }
                              onClick={() => setActiveInquiryId(card.id)}
                              style={{
                                backgroundColor: palette.surface,
                                border:
                                  activeInquiryId === card.id
                                    ? `2px solid ${palette.accent}`
                                    : `1px solid ${palette.border}`,
                                borderRadius: 8,
                                padding: 10,
                              }}
                            >
                              <div style={{ fontWeight: 700, fontSize: 14 }}>
                                {card.customerName}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: palette.textMuted,
                                  marginTop: 2,
                                }}
                              >
                                {card.apartmentLabel}
                              </div>
                              <div
                                style={{
                                  fontSize: 12,
                                  color: palette.textSubtle,
                                  marginTop: 4,
                                }}
                              >
                                {card.createdAt}
                              </div>

                              <label
                                htmlFor={`stage-${card.id}`}
                                style={{
                                  position: "absolute",
                                  width: 1,
                                  height: 1,
                                  overflow: "hidden",
                                }}
                              >
                                Bosqich
                              </label>
                              <select
                                id={`stage-${card.id}`}
                                value={card.stage}
                                onChange={(e) =>
                                  applyStageChange(
                                    card.id,
                                    e.target.value as DealStage
                                  )
                                }
                                className="crm-focus"
                                style={{
                                  marginTop: 8,
                                  width: "100%",
                                  padding: "6px 8px",
                                  borderRadius: 6,
                                  border: `1px solid ${palette.border}`,
                                  backgroundColor: palette.surfaceMuted,
                                  color: palette.text,
                                  fontSize: 12,
                                }}
                              >
                                {DEAL_STAGES.map((s) => (
                                  <option key={s.key} value={s.key}>
                                    {s.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {activeInquiry && (
                  <div
                    aria-label="Mijoz kartasi"
                    className="glass-panel"
                    style={{
                      marginTop: 20,
                      borderRadius: 14,
                      padding: 16,
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                      }}
                    >
                      <div>
                        <h2 style={{ fontSize: 18, margin: 0 }}>
                          Mijoz kartasi: {activeInquiry.customerName}
                        </h2>
                        <div
                          style={{
                            fontSize: 13,
                            color: palette.textMuted,
                            marginTop: 4,
                          }}
                        >
                          Xonadon:{" "}
                          <strong>{activeInquiry.apartmentLabel}</strong> ·
                          Izoh: {activeInquiry.comment}
                        </div>
                      </div>
                      <a
                        href={`tel:${activeInquiry.phone.replace(/\s+/g, "")}`}
                        className="crm-focus touch-target"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          padding: "8px 14px",
                          borderRadius: 6,
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                          fontWeight: 600,
                          textDecoration: "none",
                          fontSize: 13,
                        }}
                      >
                        Qo‘ng‘iroq ({activeInquiry.phone})
                      </a>
                    </div>
                    <p
                      style={{
                        fontSize: 12,
                        color: palette.textSubtle,
                        margin: "8px 0 12px",
                      }}
                    >
                      Eslatma: <code>tel:</code> qurilma terish ilovasini
                      ochadi (VoIP emas); ichki eslatma CRM ichida saqlanadi
                      (tashqi chat emas).
                    </p>

                    <div style={{ marginBottom: 12 }}>
                      <strong style={{ fontSize: 13 }}>Aloqa tarixi:</strong>
                      <ul
                        style={{
                          margin: "6px 0 0",
                          paddingLeft: 18,
                          fontSize: 13,
                        }}
                      >
                        {activeInquiry.contactHistory.map((h) => (
                          <li key={h.id}>
                            [{h.time}] <strong>{h.channel}:</strong>{" "}
                            {h.summary}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        gap: 8,
                        flexWrap: "wrap",
                      }}
                    >
                      <label
                        htmlFor="internal-note-input"
                        style={{
                          position: "absolute",
                          width: 1,
                          height: 1,
                          overflow: "hidden",
                        }}
                      >
                        Ichki eslatma
                      </label>
                      <input
                        id="internal-note-input"
                        type="text"
                        value={noteDraft}
                        onChange={(e) => setNoteDraft(e.target.value)}
                        placeholder="Ichki eslatma yozing..."
                        className="crm-focus"
                        style={{
                          flex: 1,
                          minWidth: 200,
                          padding: "8px 12px",
                          borderRadius: 6,
                          border: `1px solid ${palette.border}`,
                          backgroundColor: palette.surface,
                          color: palette.text,
                        }}
                      />
                      <button
                        type="button"
                        onClick={addInternalNote}
                        className="crm-focus touch-target"
                        style={{
                          padding: "8px 14px",
                          borderRadius: 6,
                          border: "none",
                          backgroundColor: palette.accent,
                          color: palette.accentText,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        Eslatma qo‘shish
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {crmTab === "catalog" && (
              <div
                className="glass-panel"
                style={{
                  borderRadius: 14,
                  padding: 16,
                }}
              >
                <h1 style={{ fontSize: 22, margin: "0 0 12px" }}>
                  Katalog mahsulotlari (API)
                </h1>
                <form
                  onSubmit={handleCreateCatalog}
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 8,
                    marginBottom: 16,
                  }}
                >
                  <input
                    type="text"
                    placeholder="SKU"
                    value={newSku}
                    onChange={(e) => setNewSku(e.target.value)}
                    className="crm-focus"
                    style={{
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Nomi"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="crm-focus"
                    style={{
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Birlik"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="crm-focus"
                    style={{
                      width: 90,
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                    }}
                  />
                  <input
                    type="number"
                    placeholder="Narx"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="crm-focus"
                    style={{
                      width: 120,
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                    }}
                  />
                  <input
                    type="number"
                    placeholder="Qoldiq"
                    value={newStock}
                    onChange={(e) => setNewStock(e.target.value)}
                    className="crm-focus"
                    style={{
                      width: 100,
                      padding: "8px 10px",
                      borderRadius: 6,
                      border: `1px solid ${palette.border}`,
                      backgroundColor: palette.surface,
                      color: palette.text,
                    }}
                  />
                  <button
                    type="submit"
                    className="crm-focus touch-target"
                    style={{
                      padding: "8px 14px",
                      borderRadius: 6,
                      border: "none",
                      backgroundColor: palette.accent,
                      color: palette.accentText,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Qo‘shish
                  </button>
                </form>

                {catalogItems.length === 0 ? (
                  <p style={{ fontSize: 14, color: palette.textMuted }}>
                    Katalogda hozircha elementlar yo‘q.
                  </p>
                ) : (
                  <div style={{ overflowX: "auto" }}>
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: 14,
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            borderBottom: `1px solid ${palette.border}`,
                            textAlign: "left",
                          }}
                        >
                          <th style={{ padding: 8 }}>SKU</th>
                          <th style={{ padding: 8 }}>Nomi</th>
                          <th style={{ padding: 8 }}>Birlik</th>
                          <th style={{ padding: 8 }}>Narx</th>
                          <th style={{ padding: 8 }}>Qoldiq</th>
                        </tr>
                      </thead>
                      <tbody>
                        {catalogItems.map((item) => (
                          <tr
                            key={item.id}
                            style={{
                              borderBottom: `1px solid ${palette.border}`,
                            }}
                          >
                            <td style={{ padding: 8 }}>{item.sku}</td>
                            <td style={{ padding: 8 }}>{item.name}</td>
                            <td style={{ padding: 8 }}>{item.unit}</td>
                            <td style={{ padding: 8 }}>
                              {formatUzs(item.unit_price)}
                            </td>
                            <td style={{ padding: 8 }}>{item.stock_qty}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {crmTab === "audit" && (
              <div
                className="glass-panel"
                style={{
                  borderRadius: 14,
                  padding: 16,
                }}
              >
                <h1 style={{ fontSize: 22, margin: "0 0 12px" }}>
                  Audit jurnali (API)
                </h1>
                {auditLogs.length === 0 ? (
                  <p style={{ fontSize: 14, color: palette.textMuted }}>
                    Audit yozuvlari topilmadi.
                  </p>
                ) : (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
                    {auditLogs.map((log) => (
                      <li key={log.id} style={{ marginBottom: 8 }}>
                        <strong>[{log.action}]</strong> {log.summary} —{" "}
                        <em>{log.actor_email}</em> ({log.created_at})
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}