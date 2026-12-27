"""M6.1 numerical sanity check for the continuous global blueprint deformation.
No external dependencies. Run: python tests/test_warp_geometry.py

The deformation parameters intentionally mirror web/src/components/geometry.ts.
Update both when changing the shape. This checks local orientation, not browser shading.
"""
from itertools import product
from math import cos, sin, isfinite


def warp(x, y, z):
    nx, ny, nz = x / 1.5, y / 1.5, z / 1.5
    sx = 1 - 0.17 * (ny ** 4 + nz ** 4) / 2
    sy = 1 - 0.15 * (nx ** 4 + nz ** 4) / 2
    sz = 1 - 0.17 * (nx ** 4 + ny ** 4) / 2
    taper = 1 - 0.055 * ny
    theta = 0.16 * ny + 0.025 * sin(1.4 * nx)
    a, b = x * sx * taper, z * sz * taper
    return (
        a * cos(theta) - b * sin(theta) + 0.065 * sin(1.1 * y),
        y * sy + 0.055 * sin(0.8 * x + 0.45 * z),
        a * sin(theta) + b * cos(theta) + 0.045 * sin(0.9 * x),
    )


def determinant(matrix):
    a, b, c = matrix
    return (a[0] * (b[1] * c[2] - b[2] * c[1])
            - a[1] * (b[0] * c[2] - b[2] * c[0])
            + a[2] * (b[0] * c[1] - b[1] * c[0]))


step = 0.002
min_det = float('inf')
for point in product((-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5), repeat=3):
    derivatives = []
    for axis in range(3):
        plus = list(point)
        minus = list(point)
        plus[axis] += step
        minus[axis] -= step
        forward, backward = warp(*plus), warp(*minus)
        derivatives.append([(u - v) / (2 * step) for u, v in zip(forward, backward)])
    det = determinant(derivatives)
    assert isfinite(det) and det > 0.08, f'Fold or degeneracy at {point}: {det}'
    min_det = min(min_det, det)

# Two surfaces approaching the same seam from opposite sides must converge.
# The visual deformation is global and continuous; it does not deform each
# piece independently (which would produce visible cracks when assembled).
for axis in range(3):
    for center in (-0.5, 0.5):
        for v, w in product((-1.0, 0.0, 1.0), repeat=2):
            before = [v, w]
            after = [v, w]
            before.insert(axis, center - 1e-7)
            after.insert(axis, center + 1e-7)
            gap = sum((a - b) ** 2 for a, b in zip(warp(*before), warp(*after))) ** .5
            assert gap < 1e-6, f'Discontinuity near seam on axis {axis}: {gap}'

print(f'PASS: Smooth global warp preserves positive local orientation; min determinant {min_det:.3f}.')
