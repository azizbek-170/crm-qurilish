"""Qurilish CRM bazasini o'zbekcha test foydalanuvchilar va ma'lumotlar bilan to'ldirish."""

TEST_USERS = [
    {
        "company_id": "ozod-demo",
        "username": "demo.admin",
        "email": "demo.admin@qurilish-crm.uz",
        "full_name": "Jasur Karimov",
        "role": "admin",
        "password": "Qurilish-Demo-2026!",
        "phone": "+998 90 123 45 67",
    },
    {
        "company_id": "ozod-demo",
        "username": "demo.sotuvchi",
        "email": "demo.sotuvchi@qurilish-crm.uz",
        "full_name": "Madina Rustamova",
        "role": "sales_manager",
        "password": "Qurilish-Demo-2026!",
        "phone": "+998 91 234 56 78",
    },
    {
        "company_id": "ozod-demo",
        "username": "demo.kuzatuvchi",
        "email": "demo.kuzatuvchi@qurilish-crm.uz",
        "full_name": "Sardor Alimov",
        "role": "viewer",
        "password": "Qurilish-Demo-2026!",
        "phone": "+998 93 345 67 89",
    },
]

CATALOG_ITEMS_UZ = [
    {
        "sku": "CEM-M400-50",
        "name": "Portland Tsement M400 (50 kg qop)",
        "category": "Tsement va qorishmalar",
        "unit": "qop",
        "unit_price": 58000.0,
        "stock_qty": 1200.0,
        "is_active": True,
    },
    {
        "sku": "ARM-A500C-12",
        "name": "Armatura A500C Ø12 mm (11.7 m)",
        "category": "Metall prokat",
        "unit": "tonna",
        "unit_price": 9450000.0,
        "stock_qty": 45.0,
        "is_active": True,
    },
    {
        "sku": "GBL-600X300X200",
        "name": "Gazoblok D500 (600×300×200 mm)",
        "category": "Devorbop materiallar",
        "unit": "m³",
        "unit_price": 790000.0,
        "stock_qty": 320.0,
        "is_active": True,
    },
    {
        "sku": "KNF-GKL-125",
        "name": "Gipsokarton 12.5 mm (2500×1200 mm)",
        "category": "Pardozlash materiallari",
        "unit": "list",
        "unit_price": 64000.0,
        "stock_qty": 540.0,
        "is_active": True,
    },
    {
        "sku": "SRV-MONOLIT-M300",
        "name": "Tayyor beton M300 (B22.5) yetkazib berish bilan",
        "category": "Beton va xizmatlar",
        "unit": "m³",
        "unit_price": 860000.0,
        "stock_qty": 500.0,
        "is_active": True,
    },
]

DEALS_UZ = [
    {
        "title": "Yangiobod turar joy majmuasi — 1-blok poydevor materiallari",
        "client_name": "«Baraka Qurilish Invest» MCHJ",
        "stage": "negotiation",
        "amount": 184500000.0,
        "note": "Bosqichma-bosqich yetkazib berish kelishilgan.",
    },
    {
        "title": "Sergeli logistika ombori — metall va devorbop paket",
        "client_name": "«Toshkent Sanoat Logistika» XK",
        "stage": "won",
        "amount": 427500000.0,
        "note": "To‘lov to‘liq o‘tkazilgan, sotuv yakunlangan.",
    },
    {
        "title": "Chirchiq biznes markazi — ichki pardozlash materiallari",
        "client_name": "«Nurli Kelajak Stroy» MCHJ",
        "stage": "proposal",
        "amount": 69120000.0,
        "note": "Tijorat taklifi yuborildi.",
    },
]

AUDIT_LOGS_UZ = [
    {
        "actor": "demo.admin",
        "action": "CATALOG_CREATE",
        "entity_type": "catalog_item",
        "entity_id": "CEM-M400-50",
        "summary": "Portland Tsement M400 (50 kg qop) katalogga qo‘shildi",
    },
    {
        "actor": "demo.sotuvchi",
        "action": "SALE_CLOSED",
        "entity_type": "deal",
        "entity_id": "DEAL-102",
        "summary": "«Toshkent Sanoat Logistika» XK bo‘yicha sotuv yakunlandi (427 500 000 so‘m)",
    },
    {
        "actor": "demo.kuzatuvchi",
        "action": "CATALOG_UPDATE",
        "entity_type": "catalog_item",
        "entity_id": "ARM-A500C-12",
        "summary": "Armatura A500C Ø12 mm qoldig‘i va narxi yangilandi",
    },
]


def run_seed() -> None:
    print(
        f"Tayyor: {len(TEST_USERS)} foydalanuvchi, "
        f"{len(CATALOG_ITEMS_UZ)} katalog elementi, "
        f"{len(DEALS_UZ)} bitim, {len(AUDIT_LOGS_UZ)} audit yozuvi."
    )


if __name__ == "__main__":
    run_seed()