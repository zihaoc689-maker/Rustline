"""Trace armored sections of the gameplay PNGs. Requires Pillow, NumPy and Shapely.

Run with the game's Node.js runtime available. The output is authored collision
data in the same source coordinates as the unmodified sprite registrations.
"""

import json
import subprocess
from pathlib import Path

from PIL import Image
import numpy as np
from shapely import Polygon, box, union_all


PROJECT = Path(__file__).resolve().parents[1]
INSET = 4
PENETRATOR_PADDING = 18

# Follow the armor/running-gear seam in sprite coordinates. Alpha supplies the
# actual edge wherever the underlying sprite is transparent. The seam only
# cuts pixels where armor and running gear are drawn directly against each other.
LOWER_ARMOR = {
    'T-62': [(0,480),(683,480),(705,488),(2000,488),(2072,480),(2172,480)],
    'Hyena': [(0,693),(240,693),(280,622),(319,579),(482,579),(578,679),(613,712),
              (1141,712),(1217,586),(1392,586),(1500,669),(1530,712),(1774,712)],
    'RedTruck': [(0,707),(290,707),(385,652),(478,535),(680,535),(810,622),
                 (888,535),(1115,535),(1220,619),(1336,535),(1579,535),(1690,620),(1774,620)],
    'Abrams': [(0,487),(386,487),(415,510),(465,548),(1708,548),(1715,541),
               (1726,541),(1746,524),(1746,514),(1760,514),(1760,504),(2100,504)],
    'T-90M': [(0,584),(375,584),(397,601),(472,619),(1510,619),(1565,607),
              (1600,585),(1635,575),(1774,575)],
    'Leopard 2': [(0,579),(382,579),(399,595),(436,598),(454,624),(1541,624),
                  (1566,615),(1588,598),(1774,598)],
    'BMPT': [(0,629),(175,629),(223,651),(248,687),(267,709),(1520,709),
             (1544,697),(1579,681),(1774,681)],
    'Bradley': [(0,688),(166,688),(178,633),(209,650),(248,682),(1589,682),
                (1595,638),(1774,638)],
    'CV90': [(0,607),(123,607),(165,635),(224,722),(1483,722),(1500,711),
             (1514,696),(1530,672),(1567,632),(1774,632)],
    'ZTZ100': [(0,618),(281,618),(328,654),(384,674),(426,702),
               *(p for x in [500,692,884,1072,1263,1449] for p in
                 [(x-68,702),(x-51,678),(x-38,670),(x+40,670),(x+51,678),(x+68,702)]),
               (1520,702),(1538,685),(1606,668),(1645,636),(1774,636)],
    'ZBL': [(0,608),(277,608),(336,708),(391,754),(464,754),
            *(p for x in [607,865,1176,1447] for p in
              [(x-122,747),(x-115,714),(x-101,686),(x-88,663),(x-61,643),
               (x-38,630),(x+39,630),(x+64,645),(x+92,672),(x+109,699),
               (x+117,726),(x+122,747)]),
            (1616,747),(1651,684),(1680,613),(1774,613)],
}

# Pacific part cuts follow the renderer's split layers. The barrel exclusions
# on all models stop at the mantlets and preserve the roof mounting housings.
PACIFIC = {
    'ZTZ100': {'file':'reference-vehicles/ztz100-detailed.png',
               'turret':[[0,0],[1434,0],[1434,461],[1375,497],[710,497],[681,476],[0,470]],
               'gunMask':[[0,374],[698,374],[698,462],[0,462]]},
    'ZBL': {'file':'reference-vehicles/zbl-detailed.png',
            'turret':[[0,0],[1674,0],[1674,440],[1499,441],[1442,446],[843,446],[817,424],[782,417],[530,416],[520,395],[0,396]],
            'gunMask':[[0,300],[831,300],[831,422],[0,422]]},
}
ROOF_BARRELS = {
    'T-62': box(950,65,1205,134),
    'Abrams': box(0,50,992,129),
    'T-90M': box(0,177,1013,263),
    'Leopard 2': box(0,210,1140,267),
    'ZTZ100': Polygon([(935,80),(1011,80),(1106,184),(1080,211),(1046,207),(935,142)]),
    'CV90': box(1233,138,1287,169),
}


def registrations():
    command = """
      import {REFERENCE_GROUND_SPRITES} from './reference-vehicle-layout.js';
      import {PACIFIC_CANNON_SPRITES} from './vehicle-aim.js';
      console.log(JSON.stringify({...REFERENCE_GROUND_SPRITES,...PACIFIC_CANNON_SPRITES}));
    """
    value = json.loads(subprocess.check_output(['node','--input-type=module','-e',command], cwd=PROJECT))
    for name, registration in PACIFIC.items():
        value[name].update(registration)
    return value


def trace_alpha(path):
    alpha = np.asarray(Image.open(path).convert('RGBA'))[:, :, 3] >= 128
    # Join horizontal runs vertically before tracing their actual outer edges.
    active, rectangles = {}, []
    for y, row in enumerate(alpha):
        edges = np.flatnonzero(np.diff(row, prepend=False, append=False))
        runs = {tuple(pair) for pair in edges.reshape((-1, 2))}
        for span in active.keys() - runs:
            rectangles.append(box(span[0], active.pop(span), span[1], y))
        for span in runs - active.keys():
            active[span] = y
    for (left, right), top in active.items():
        rectangles.append(box(left, top, right, len(alpha)))
    return union_all(rectangles)


def polygon_parts(shape):
    if shape.geom_type == 'Polygon':
        return [shape] if not shape.is_empty else []
    if hasattr(shape, 'geoms'):
        return [part for entry in shape.geoms for part in polygon_parts(entry)]
    return []


def shell(shape):
    return Polygon(max(polygon_parts(shape), key=lambda p: p.area).exterior)


def coords(shape, simplify=True, keep_bounds=False):
    concise = shape.simplify(1.5, preserve_topology=True) if simplify else shape
    # A short rear bumper can be discarded by simplification. Preserve the
    # horizontal and lower limits used to calibrate the hull's four-unit inset.
    if keep_bounds and shape.bounds[2:] != concise.bounds[2:]:
        concise = shape.simplify(0, preserve_topology=True)
    return [[round(x, 2), round(y, 2)] for x, y in concise.exterior.coords[:-1]]


def trace_vehicle(name, sprite):
    alpha = trace_alpha(PROJECT / 'assets' / sprite['file'])
    if sprite.get('rightFacingWidth'):
        from shapely.affinity import scale
        alpha = scale(alpha, xfact=-1, origin=(sprite['rightFacingWidth'] / 2, 0))
    split = Polygon(sprite['turret'])
    cut = LOWER_ARMOR[name]
    # Extend both ends of the seam outside the full sprite.
    capped = Polygon([(-1,-1),(2300,-1),(2300,cut[-1][1]),*reversed(cut),(-1,cut[0][1])])
    hull = alpha.difference(split).intersection(capped)
    turret = alpha.intersection(split).difference(Polygon(sprite['gunMask']))
    if name in ROOF_BARRELS:
        turret = turret.difference(ROOF_BARRELS[name])

    # Treat the assembly seam as interior when subtracting the four units.
    # Each surviving component is then restored to its independently facing layer.
    raw = shell(hull.union(turret))
    inset = shell(raw.buffer(-INSET/sprite['scale'], quad_segs=8))
    output = {}
    for kind, partition in [('hull', False), ('turret', True)]:
        mask = lambda shape: shape.intersection(split) if partition else shape.difference(split)
        part = shell(mask(inset))
        output[kind] = {
            'raw': coords(shell(mask(raw)), keep_bounds=name == 'RedTruck' and not partition),
            'inset': coords(part, keep_bounds=name == 'RedTruck' and not partition),
            'penetrator': coords(part.buffer(PENETRATOR_PADDING/sprite['scale'], quad_segs=8)),
        }
    return output


def main():
    contours = {name: trace_vehicle(name, sprite) for name, sprite in registrations().items()}
    path = PROJECT / 'ground-vehicle-contours.js'
    rows = ['// Generated by tools/trace-ground-vehicle-contours.py from the registered PNGs.',
            'export const GROUND_ARMOR_CONTOURS = {']
    for name, parts in contours.items():
        rows.append(' '+json.dumps(name)+': {')
        for kind, rules in parts.items():
            rows.append('  '+kind+': {')
            for key, points in rules.items():
                rows.append('   '+key+': '+json.dumps(points, separators=(',',':'))+',')
            rows.append('  },')
        rows.append(' },')
    rows.extend(['};',''])
    path.write_text('\n'.join(rows), encoding='utf-8', newline='\n')


if __name__ == '__main__':
    main()
