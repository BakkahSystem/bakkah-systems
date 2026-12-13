"""
Run the full extraction pipeline on a file and save the JSON output.

  python scripts/run_extraction.py samples/Test_pmp_extraction_project_Schedule.xlsx --offline
      -> NO API call: uses a known mapping for the sample file (checks parser,
         applier, hierarchy, validation, contract).

  python scripts/run_extraction.py samples/variant_flat.csv
      -> REAL call to NVIDIA (needs .env with NVIDIA_API_KEY and NVIDIA_MODEL).
"""
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.schemas.contracts import ProjectConfig  # noqa: E402
from app.services import extraction_service  # noqa: E402


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("file")
    parser.add_argument("--offline", action="store_true",
                        help="mock the AI mapping (only valid for the original sample file)")
    parser.add_argument("--out", default=None)
    args = parser.parse_args()

    if args.offline:
        from tests.test_extraction_service import create_test_mapping
        extraction_service.analyze_spreadsheet = lambda file_name, sheets_data: create_test_mapping()

    result = extraction_service.extract_from_spreadsheet(args.file, ProjectConfig())

    out = Path(args.out) if args.out else ROOT / "output" / (Path(args.file).stem + ".json")
    out.parent.mkdir(exist_ok=True)
    out.write_text(result.model_dump_json(indent=2), encoding="utf-8")

    print(f"status            : {result.status.value}")
    print(f"project_name      : {result.project_name}")
    print(f"tasks             : {result.total_tasks}")
    print(f"milestones        : {sum(t.is_milestone for t in result.tasks)}")
    print(f"excluded rows     : {len(result.excluded_rows)}")
    print(f"warnings          : {result.total_warnings}  {sorted({w.code for w in result.warnings})}")
    print("\nfirst 8 tasks (depth | ref | parent | title):")
    for t in result.tasks[:8]:
        print(f"  {t.depth} | {t.source_id} | {t.parent_source_id} | {t.title}")
    print(f"\nfull JSON saved to: {out}")


if __name__ == "__main__":
    main()
