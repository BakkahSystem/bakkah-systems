from fastapi import APIRouter, UploadFile, File, Form, HTTPException
from fastapi.responses import StreamingResponse
from app.modules.tools.services.pdf_service import PDFService
from typing import List

router = APIRouter(prefix="/tools", tags=["Tools"])

@router.post("/pdf-merge")
async def merge_pdfs_api(
    files: List[UploadFile] = File(...),
    paper_size: str = Form("A4"),
    orientation: str = Form("Portrait"),
    mode: str = Form("Fit-to-Page")
):
    try:
        # التحقق إن الملفات المرفوعة فعلاً PDF
        valid_files = [f for f in files if f.filename.lower().endswith('.pdf')]
        if not valid_files:
            raise HTTPException(status_code=400, detail="No valid PDF files provided.")

        # معالجة الملفات في الـ Service
        pdf_stream = await PDFService.merge_and_resize_pdfs(valid_files, paper_size, orientation, mode)
        
        # إرسال الملف المدمج للفرونت إند للتحميل
        return StreamingResponse(
            pdf_stream, 
            media_type="application/pdf", 
            headers={"Content-Disposition": "attachment; filename=Bakkah_Merged.pdf"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))