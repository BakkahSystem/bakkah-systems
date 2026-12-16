import io
import pymupdf
from fastapi import UploadFile


class PDFService:
    PAPER_SIZES_MM = {
        "A4": (210, 297), "Letter": (215.9, 279.4), "A3": (297, 420),
        "A2": (420, 594), "A1": (594, 841), "A0": (841, 1189)
    }

    @staticmethod
    def mm_to_points(mm):
        return mm * 72 / 25.4

    @classmethod
    def get_paper_size(cls, choice, orientation):
        mm_w, mm_h = cls.PAPER_SIZES_MM.get(choice, cls.PAPER_SIZES_MM["A4"])
        pt_w, pt_h = cls.mm_to_points(mm_w), cls.mm_to_points(mm_h)

        if orientation.lower() == "landscape" and pt_w < pt_h:
            pt_w, pt_h = pt_h, pt_w
        elif orientation.lower() == "portrait" and pt_w > pt_h:
            pt_w, pt_h = pt_h, pt_w

        return pt_w, pt_h

    @classmethod
    async def merge_and_resize_pdfs(cls, files: list[UploadFile], paper_size: str, orientation: str, mode: str):
        merged_doc = pymupdf.open()
        target_w, target_h = cls.get_paper_size(paper_size, orientation)

        for file in files:
            # قراءة الملف في الميموري بدون حفظه على الهارد
            pdf_bytes = await file.read()
            src_doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")

            if mode == "Fast Merge" or mode == "Keep Original Sizes":
                merged_doc.insert_pdf(src_doc)
            else:
                for page in src_doc:
                    new_page = merged_doc.new_page(width=target_w, height=target_h)

                    if mode == "Normalize":
                        new_page.show_pdf_page(
                            pymupdf.Rect(0, 0, target_w, target_h),
                            src_doc,
                            page.number,
                            pymupdf.Matrix(target_w / page.rect.width, target_h / page.rect.height),
                        )
                    elif mode == "Fit-to-Page":
                        scale = min(target_w / page.rect.width, target_h / page.rect.height)
                        nw, nh = page.rect.width * scale, page.rect.height * scale
                        ox, oy = (target_w - nw) / 2, (target_h - nh) / 2
                        new_page.show_pdf_page(
                            pymupdf.Rect(ox, oy, ox + nw, oy + nh),
                            src_doc,
                            page.number,
                            pymupdf.Matrix(scale, scale),
                        )

                    # تدوير الصفحة لو لزم الأمر
                    if orientation.lower() == "landscape" and new_page.rect.width < new_page.rect.height:
                        new_page.set_rotation(90)
                    elif orientation.lower() == "portrait" and new_page.rect.height < new_page.rect.width:
                        new_page.set_rotation(0)

            src_doc.close()

        # إرجاع الملف كـ Bytes
        output_bytes = merged_doc.write()
        merged_doc.close()
        return io.BytesIO(output_bytes)