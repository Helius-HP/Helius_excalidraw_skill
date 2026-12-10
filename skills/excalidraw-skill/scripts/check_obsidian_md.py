#!/usr/bin/env python3
"""Check an .excalidraw.md file the way the Obsidian Excalidraw plugin reads it.

The plugin maps "## Text Elements" entries to text elements with the regex
/\\s\\^(.{8})[\\n]+/g, so a block id must be exactly 8 characters. An entry
with any other id length is not recognised: its text is merged into the next
entry, and Obsidian rewrites the drawing with the wrong text.

Usage: check_obsidian_md.py <file.excalidraw.md>   (exit 0 = pass, 1 = fail)
"""
import json
import re
import sys


def main(path):
    md = open(path, encoding="utf-8").read().replace("\r\n", "\n")
    m = re.search(r"\n## Text Elements\n(.*?)\n%%\n## Drawing\n", md, re.S)
    if not m:
        print("FAIL: no '## Text Elements' section before '## Drawing'")
        return 1
    section = m.group(1) + "\n"

    written = re.findall(r"\s\^(\S+)\n", section)
    plugin = re.findall(r"\s\^(.{8})[\n]+", section)
    bad = [i for i in written if len(i) != 8]

    ok = True
    if bad:
        ok = False
        print(f"FAIL: {len(bad)} block id(s) are not 8 characters: {bad}")
    if len(plugin) != len(written):
        ok = False
        print(f"FAIL: file has {len(written)} entries, the plugin regex sees {len(plugin)}")

    js = re.search(r"\n## Drawing\n```json\n(.*?)\n```", md, re.S)
    if js:
        scene = json.loads(js.group(1))
        ids = {e["id"] for e in scene["elements"]
               if e.get("type") == "text" and not e.get("isDeleted") and (e.get("text") or "") != ""}
        missing = ids - set(plugin)
        extra = set(plugin) - ids
        if missing or extra:
            ok = False
            print(f"FAIL: text ids without a readable entry: {sorted(missing)}; entries without an element: {sorted(extra)}")
        print(f"text elements in Drawing: {len(ids)}, entries the plugin reads: {len(plugin)}")
    else:
        print(f"Drawing block is compressed (Obsidian saved it); id check only. Entries: {len(written)}")

    print("PASS" if ok else "FAIL")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
