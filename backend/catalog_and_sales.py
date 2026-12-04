from datetime import datetime, timezone
from typing import Any
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api/v1", tags=["CRM Operations"])


class CatalogUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=200)
    sku: str | None = Field(default=None, min_length=2, max_length=64)
    category: str | None = None
    unit: str | None = None
    unit_price: float | None = Field(default=None, ge=0)
    stock_qty: float | None = Field(default=None, ge=0)
    is_active: bool | None = None


class CloseSaleRequest(BaseModel):
    payment_method: str = Field(default="bank_transfer")
    final_amount: float | None = Field(default=None, gt=0)
    note: str | None = Field(default=None, max_length=500)


def write_audit_log(
    db: Any,
    *,
    actor_id: int | str,
    action: str,
    entity_type: str,
    entity_id: int | str,
    changes: dict[str, Any] | None = None,
) -> None:
    """Audit yozuvini DB modeliga moslab saqlash uchun yordamchi funksiya."""
    _ = (db, actor_id, action, entity_type, entity_id, changes)


@router.patch("/catalog/{item_id}")
def update_catalog_item(
    item_id: int,
    payload: CatalogUpdateRequest,
    db: Any = Depends(lambda: None),
    current_user: Any = Depends(lambda: None),
):
    _ = (db, current_user)
    updates = payload.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Yangilash uchun kamida bitta maydon yuboring.",
        )
    return {"id": item_id, "status": "updated", "data": updates}


@router.delete("/catalog/{item_id}", status_code=status.HTTP_200_OK)
def delete_catalog_item(
    item_id: int,
    hard_delete: bool = Query(default=False),
    db: Any = Depends(lambda: None),
    current_user: Any = Depends(lambda: None),
):
    _ = (db, current_user)
    return {"id": item_id, "deleted": True, "hard_delete": hard_delete}


@router.post("/deals/{deal_id}/close-sale")
def close_sale(
    deal_id: int,
    payload: CloseSaleRequest,
    db: Any = Depends(lambda: None),
    current_user: Any = Depends(lambda: None),
):
    _ = (db, current_user)
    return {
        "deal_id": deal_id,
        "stage": "won",
        "closed_at": datetime.now(timezone.utc).isoformat(),
        "payment_method": payload.payment_method,
        "final_amount": payload.final_amount,
        "note": payload.note,
    }


@router.get("/audit-logs")
def list_audit_logs(
    entity_type: str | None = Query(default=None),
    action: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Any = Depends(lambda: None),
    current_user: Any = Depends(lambda: None),
):
    _ = (db, current_user)
    return {
        "items": [],
        "limit": limit,
        "offset": offset,
        "filters": {"entity_type": entity_type, "action": action},
    }