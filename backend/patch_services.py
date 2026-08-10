import os
import re

MODULES = ["voice", "video", "recruitment", "romance", "apk"]

def patch_file(filepath, module_name):
    if not os.path.exists(filepath):
        print(f"Skipping {filepath}")
        return
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()

    original = content

    # 1. Add imports if not present
    if "from src.core.history import log_module_history_bg" not in content:
        import_stmt = "from src.core.history import log_module_history_bg\nimport hashlib\n"
        if "from src.core.utils import generate_uuid" in content:
            content = re.sub(r"(from src\.core\.utils import generate_uuid[^\n]*\n)", r"\1" + import_stmt, content)
        elif "from ..core.utils import generate_uuid" in content:
            content = re.sub(r"(from \.\.core\.utils import generate_uuid[^\n]*\n)", r"\1" + "from ..core.history import log_module_history_bg\nimport hashlib\n", content)


    # 2. Add user_id to analyze_ functions
    content = re.sub(
        r"(async def analyze_[a-zA-Z0-9_]+\([^)]+)(\)\s*->)",
        lambda m: m.group(1) + ", user_id: str = None" + m.group(2) if "user_id" not in m.group(1) else m.group(0),
        content
    )

    # 3. Inject the logger right before return \w+AnalysisResult( or return \w+ScamAnalysis(
    logger_code = f"""
    if user_id:
        log_module_history_bg(
            module="{module_name}",
            report_id=file_id if 'file_id' in locals() else scan_id,
            user_id=user_id,
            input_ref="analyzed_input",
            ml_model_result={{}},
            llm_result=None,
            llm_provider_used=None,
            llm_model_name=None,
            final_trust_score=0.0,
            risk_level=risk_level if 'risk_level' in locals() else "unknown",
            classification="unknown"
        )

"""
    # Replace the return statements carefully
    content = re.sub(
        r"([ \t]+)(return [A-Za-z0-9_]*(?:Analysis|AnalysisResult|ScamAnalysis|ScamAnalysisResult)\()",
        r"\1" + logger_code.replace('\n', '\n' + r'\1') + r"\2",
        content
    )

    if content != original:
        with open(filepath, "w", encoding="utf-8") as f:
            f.write(content)
        print(f"Patched {filepath}")

def patch_routers():
    for mod in MODULES:
        rf = f"src/{mod}/router.py"
        if not os.path.exists(rf): continue
        with open(rf, "r", encoding="utf-8") as f:
            content = f.read()
        
        # Replace `await analyze_xxx(payload)` with `await analyze_xxx(payload, user_id=current_user.get("user_id"))`
        content = re.sub(
            r"(await analyze_[a-zA-Z0-9_]+\([^)]+)(?<!user_id=current_user\.get\(\"user_id\"\))\)",
            r'\1, user_id=current_user.get("user_id"))',
            content
        )
        # Handle cases with `await analyze_xxx(contents)` or `file.read()`
        with open(rf, "w", encoding="utf-8") as f:
            f.write(content)
        print(f"Patched router {rf}")

if __name__ == "__main__":
    for mod in MODULES:
        patch_file(f"src/{mod}/service.py", mod)
    patch_routers()
    print("Done")
