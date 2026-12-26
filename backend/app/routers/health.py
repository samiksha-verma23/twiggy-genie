
from fastapi import APIRouter
from app.data_store import get_dataset_summary

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Twiggy Genie API",
        "dataset": get_dataset_summary()
    }
