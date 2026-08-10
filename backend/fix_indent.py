import os
import glob

files = glob.glob("src/*/service.py")

for filepath in files:
    with open(filepath, "r", encoding="utf-8") as f:
        lines = f.readlines()
    
    new_lines = []
    in_block = False
    block_indent = 0
    extra_indent = 4
    
    for i, line in enumerate(lines):
        # The faulty block starts with a blank line with extra indentation, or just the `if user_id:` line with extra indentation.
        # Let's just find `if user_id:` that has too much indentation.
        
        stripped = line.lstrip()
        current_indent = len(line) - len(stripped)
        
        # We know the logger block has exactly 15 lines.
        # Actually, let's just do a simple string replace for the entire block if we can find it.
        pass

# Better approach:
for filepath in files:
    with open(filepath, "r", encoding="utf-8") as f:
        content = f.read()
    
    # We want to find cases where there are spaces followed by another 4 spaces in the logger block.
    # The logger block starts with `\n    if user_id:`
    # We can just look for the pattern:
    # \n(\s+)    if user_id:
    # \n\1        log_module_history_bg(
    
    import re
    # We need to capture the base indentation (\s+)
    # Then remove the 4 extra spaces from all lines of the block.
    # A block looks like:
    # \n{indent}    if user_id:\n{indent}        log_module_history_bg( ... \n{indent}        )
    
    # Actually, if we just do:
    # content = re.sub(r'\n(\s+)    if user_id:', r'\n\1if user_id:', content)
    # but we need to dedent the whole block.
    
    def replacer(match):
        base_indent = match.group(1)
        block = match.group(0)
        # block contains the matched text. We want to remove 4 spaces after every newline + base_indent
        # But wait, match.group(0) is just the start. Let's match the whole block.
        pass

    # The simplest is to split by lines, find "if user_id:" and if it's over-indented compared to the next return statement, dedent it.
    
    new_lines = []
    lines = content.split('\n')
    
    # We will just look for `        if user_id:` (8 spaces or more)
    # Let's just manually fix the exact block injected by the patch script.
    
    original = content
    # The patch script injected:
    # \n\1\n\1    if user_id:\n\1        log_module_history_bg(...)\n\1\n\1return
    
    # We can just un-indent the specific lines.
    # Let's iterate through lines.
    fixed_lines = []
    i = 0
    while i < len(lines):
        line = lines[i]
        if "    if user_id:" in line and "log_module_history_bg" in (lines[i+1] if i+1 < len(lines) else ""):
            # We found the start of the block!
            # The base indent is the indent of this line minus 4.
            indent_len = len(line) - len(line.lstrip())
            if indent_len >= 4:
                # Unindent this line and the next 13 lines by 4 spaces.
                for j in range(15):
                    if i + j < len(lines):
                        if lines[i+j].startswith(" " * 4):
                            fixed_lines.append(lines[i+j][4:])
                        else:
                            fixed_lines.append(lines[i+j])
                i += 15
                continue
        fixed_lines.append(line)
        i += 1
        
    with open(filepath, "w", encoding="utf-8") as f:
        f.write("\n".join(fixed_lines))

print("Fixed indentation")
