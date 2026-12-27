"""M6: Dependency-free sanity test for the deterministic Soma packing.
Run from the repository root: python tests/test_soma_geometry.py
"""
from collections import deque
from pathlib import Path
import re

root = Path(__file__).resolve().parents[1]
source = (root / "web/src/data/soma.ts").read_text(encoding="utf-8")
layout = source.split("const layers:", 1)[1].split("export const SOMA_CELLS", 1)[0]
rows = re.findall(r"\[\s*'(?:income|savings|investing|debt|stability|habits|horizon)'(?:\s*,\s*'(?:income|savings|investing|debt|stability|habits|horizon)'){2}\s*\]", layout)
assert len(rows) == 9, f"Expected 9 3-wide rows, got {len(rows)}"

modules = {name: set() for name in ["income", "savings", "investing", "debt", "stability", "habits", "horizon"]}
for row_index, row in enumerate(rows):
    x, y = divmod(row_index, 3)
    names = re.findall(r"'(\w+)'", row)
    for z, name in enumerate(names):
        modules[name].add((x - 1, y - 1, z - 1))

occupied = set().union(*modules.values())
assert len(occupied) == 27
assert len(occupied) == sum(map(len, modules.values())), "Cells overlap"
assert sorted(map(len, modules.values())) == [3, 4, 4, 4, 4, 4, 4]
assert occupied == {(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1)}

for name, cells in modules.items():
    seen = {next(iter(cells))}
    queue = deque(seen)
    while queue:
        cell = queue.popleft()
        for other in cells:
            if other not in seen and sum(abs(a-b) for a,b in zip(cell, other)) == 1:
                seen.add(other)
                queue.append(other)
    assert seen == cells, f"{name} has disconnected parts"
print('PASS: Seven separate, face-connected pieces fill exactly one 3 × 3 × 3 cube.')
