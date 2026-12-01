#!/usr/bin/env python3
"""Turn the OIC partner-school list + Natural Earth country shapes into a cartoon archipelago.

Run from the islands/ folder:  python3 scripts/build_world.py
Input:  data/oic-115-01-exchange-list.csv, data/countries.geojson (npm run geo)
Output: world.json  (world units ~= 1 degree of latitude, x east, y north)
"""
import json, math, random, collections, sys, colorsys, warnings
warnings.filterwarnings("ignore")
from shapely.geometry import shape, Polygon, MultiPolygon, Point, box
from shapely.ops import transform, nearest_points, polylabel, unary_union
from shapely import affinity
sys.path.insert(0, 'scripts')
from schools_geo import GEO, COUNTRIES, HOME, RANGES

random.seed(20271)

# ------------------------------------------------------------------ schools
import csv
with open('data/oic-115-01-exchange-list.csv', encoding='utf-8') as f:
    rows = list(csv.reader(f))[1:]


def norm(s):
    return ' '.join(s.replace('​', '').split())


LEVEL = {
    '大二以上不含研究所': '大二以上', '大三以上不含研究所': '大三以上', '研究所': '研究所', '碩士班': '碩士班',
    '大二&大三': '大二、大三', '大二、大三': '大二、大三', '碩士班二年級以上 (不含博士班)': '碩二以上',
}
schools = collections.OrderedDict()
for r in rows:
    r = r + [''] * (9 - len(r))
    zh, en, country, term, group, level, lang, toefl, quota = [norm(x) for x in r]
    cancelled = '(取消)' in zh
    key = zh.replace('(取消)', '').strip()
    if key == '亞太大學交流會':      # UMAP is a consortium, not a school
        continue
    s = schools.setdefault(key, dict(zh=key, country=country, rows=collections.OrderedDict(), cancelled=False))
    s['cancelled'] |= cancelled
    lv = LEVEL.get(level, level)
    k = (group, lv)
    s['rows'][k] = s['rows'].get(k, 0) + int(quota or 0)

missing = [k for k in schools if k not in GEO]
assert not missing, missing
print('schools', len(schools))

# ------------------------------------------------------------------ geometry helpers
def merc(lat):
    return math.degrees(math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)))


def polys(g):
    if g.is_empty:
        return []
    if g.geom_type == 'Polygon':
        return [g]
    if g.geom_type in ('MultiPolygon', 'GeometryCollection'):
        out = []
        for p in g.geoms:
            out += polys(p)
        return out
    return []


def as_multi(ps):
    ps = [p for p in ps if p.area > 0]
    return MultiPolygon(ps) if len(ps) != 1 else ps[0]


gj = json.load(open('data/countries.geojson'))
GEOM = {f['properties']['name']: shape(f['geometry']) for f in gj['features']}

RULES = {
    'United States of America': dict(bbox=(-126, 24, -66, 50)),
    'Canada': dict(bbox=(-141, 41, -52, 60.5), keep=0.004),
    'Norway': dict(bbox=(4, 57, 32, 72), keep=0.004),
    'France': dict(bbox=(-6, 41, 10, 52)),
    'Netherlands': dict(bbox=(3, 50, 8, 54)),
    'Spain': dict(bbox=(-10, 35, 5, 44.5)),
    'Chile': dict(bbox=(-76, -47.5, -66, -17), keep=0.01),
    'Indonesia': dict(bbox=(94, -11, 126, 6), keep=0.04),
    'Malaysia': dict(bbox=(99, 0, 105, 7)),
    'Japan': dict(keep=0.015),
    'Philippines': dict(keep=0.025),
    'India': dict(bbox=(67, 6, 98, 37)),
    'Denmark': dict(bbox=(7, 54, 13, 58), keep=0.02),
    'United Kingdom': dict(keep=0.006),
    'Greece': dict(keep=0.02),
    'Taiwan': dict(keep=0.05),
    'Hong Kong': dict(keep=0.02),
    'Turkey': dict(keep=0.02),
    'Italy': dict(keep=0.02),
    'Sweden': dict(keep=0.01),
    'Finland': dict(keep=0.01),
}

IDS = {'台灣': 'tw', '日本': 'jp', '韓國': 'kr', '香港': 'hk', '越南': 'vn', '泰國': 'th', '馬來西亞': 'my', '新加坡': 'sg',
       '印度尼西亞': 'id', '菲律賓': 'ph', '印度': 'in', '土耳其': 'tr', '英國': 'gb', '愛爾蘭': 'ie', '法國': 'fr',
       '西班牙': 'es', '比利時': 'be', '荷蘭': 'nl', '德國': 'de', '丹麥': 'dk', '挪威': 'no', '瑞典': 'se', '芬蘭': 'fi',
       '立陶宛': 'lt', '波蘭': 'pl', '捷克': 'cz', '奧地利': 'at', '匈牙利': 'hu', '瑞士': 'ch', '列支敦士登': 'li',
       '義大利': 'it', '美國': 'us', '加拿大': 'ca', '墨西哥': 'mx', '秘魯': 'pe', '智利': 'cl'}
DISPLAY = {'印度尼西亞': '印尼'}

CLUSTER_OF = {'亞太': 'asia', '亞西': 'europe', '歐洲': 'europe', '北美': 'americas', '拉丁美洲': 'americas'}
CLUSTERS = {
    'asia': dict(lon=121.5, lat=23.7, off=(0.0, 0.0)),
    'europe': dict(lon=12.0, lat=50.0, off=(-84.0, 26.0)),
    'americas': dict(lon=-95.0, lat=28.0, off=(84.0, 6.0)),
}

# landmark clearance radius (world units)
LM_R = dict(windmill=0.85, atomium=0.85, fuji=2.2, matterhorn=1.7, chocolate=1.1, machupicchu=1.6, moai=0.8, taipei101=0.75, liberty=0.9,
            eiffel=1.0, neuschwanstein=1.3, borobudur=0.95, taj=1.3, hagia=1.2, parliament=1.3, schonbrunn=1.3,
            chichen=1.3, sagrada=1.0, nyhavn=1.1, stadshuset=1.0, helsinki=1.1, trakai=1.2,
            vaduz=0.9, mbs=1.1, petronas=0.9, watarun=1.1, onepillar=1.0, boc=0.8, namsan=1.0, bigben=0.8,
            roundtower=0.7, stave=0.9, pkin=1.0, tyn=0.9, pisa=0.8, cntower=0.8)

D = 1.05         # spacing between school buildings
INSET = 0.5      # schools stay this far from the coast
GAP = 1.2        # water channel between neighbouring islands


def scale_floor(zh):
    return {'加拿大': 0.62, '印度': 0.62, '美國': 0.82, '挪威': 0.8, '瑞典': 0.8, '芬蘭': 0.8, '墨西哥': 0.85,
            '秘魯': 0.95, '智利': 0.95, '印度尼西亞': 0.9}.get(zh, 1.0)


EXTRA = {'日本': 1.12, '韓國': 1.15, '法國': 1.15, '德國': 1.08, '英國': 1.05, '泰國': 1.12, '越南': 1.05,
         '捷克': 1.0, '土耳其': 1.2, '西班牙': 1.25, '印度尼西亞': 1.45, '馬來西亞': 1.1, '香港': 0.9, '新加坡': 0.85,
         '荷蘭': 0.82, '比利時': 0.85, '丹麥': 0.85, '立陶宛': 0.85, '瑞士': 0.88, '列支敦士登': 0.72, '義大利': 1.15,
         '奧地利': 0.9, '匈牙利': 0.9}
FIXED = {'台灣': 4.6}


def cartoonize(g, close=0.38, open_=0.14, simp=0.035, min_area=0.12):
    g = g.buffer(close, resolution=8).buffer(-close, resolution=8)
    g = g.buffer(-open_, resolution=8).buffer(open_, resolution=8)
    g = g.simplify(simp, preserve_topology=True)
    out = [Polygon(p.exterior) for p in polys(g) if p.area >= min_area]
    return as_multi(out)


# ------------------------------------------------------------------ build countries
by_country = collections.defaultdict(list)
for key, s in schools.items():
    by_country[s['country']].append(key)

countries = []
for zh, meta in COUNTRIES.items():
    g = GEOM[meta['geo']]
    rule = RULES.get(meta['geo'], {})
    if 'bbox' in rule:
        g = g.intersection(box(*rule['bbox']))
    ps = polys(g)
    big = max(p.area for p in ps)
    keep = rule.get('keep', 0.03)
    pts = [Point(GEO[k][3], GEO[k][2]) for k in by_country.get(zh, [])]
    ps = [p for p in ps if p.area >= keep * big or any(p.contains(q) for q in pts)]
    ll = as_multi(ps)
    c = ll.centroid
    lon0, lat0 = c.x, c.y
    cl = math.cos(math.radians(lat0))
    m0 = merc(lat0)

    def proj(lon, lat, lon0=lon0, m0=m0, cl=cl):
        return ((lon - lon0) * cl, (merc(lat) - m0) * cl)

    def tf(xs, ys, proj=proj):
        pts_ = [proj(x, y) for x, y in zip(xs, ys)]
        return [p[0] for p in pts_], [p[1] for p in pts_]

    local = transform(tf, ll)  # noqa
    C = CLUSTERS[CLUSTER_OF[meta['region']]]
    cc = math.cos(math.radians(C['lat']))
    P0 = ((lon0 - C['lon']) * cc + C['off'][0], (lat0 - C['lat']) + C['off'][1])
    lmkey, lmlat, lmlon, lmzh, lmen = meta['lm']
    countries.append(dict(zh=zh, id=IDS[zh], meta=meta, ll=ll, lon0=lon0, lat0=lat0, proj=proj, local=local,
                          P0=P0, schools=by_country.get(zh, []), lm=dict(key=lmkey, zh=lmzh, en=lmen, lat=lmlat, lon=lmlon)))

# ------------------------------------------------------------------ choose scale per country
for c in countries:
    n = len(c['schools']) + (1 if c['zh'] == '台灣' else 0)
    r = LM_R.get(c['lm']['key'], 1.0)
    if c['lm']['key'] == 'moai':
        r = 0.0   # moai live on their own islet
    need = 1.9 * n * D * D + math.pi * (r + 0.5) ** 2 + (2.0 if n > 2 else 0.6)
    if c['zh'] in FIXED:
        s = FIXED[c['zh']]
    else:
        lo, hi = 0.3, 40.0
        for _ in range(40):
            mid = (lo + hi) / 2
            g = affinity.scale(c['local'], mid, mid, origin=(0, 0))
            usable = g.buffer(0.25).buffer(-0.25 - INSET).area
            if usable >= need:
                hi = mid
            else:
                lo = mid
        s = max(hi, scale_floor(c['zh'])) * EXTRA.get(c['zh'], 1.0)
    c['s'] = s
    g = affinity.scale(c['local'], s, s, origin=(0, 0))
    c['island'] = cartoonize(g)
    print(f"{c['zh']:6s} n={n:2d} s={s:5.2f} area={c['island'].area:7.1f}")

# Rapa Nui islet for Chile's moai (a rounded triangle west of the Chilean coast)
for c in countries:
    if c['id'] == 'cl':
        g = c['island']
        y = c['proj'](-70.5, -27.1)[1] * c['s']
        minx = g.bounds[0]
        tri = Polygon([(0, 0), (2.6, 0.5), (0.9, 2.3)]).buffer(0.55, resolution=10)
        tri = affinity.translate(tri, minx - 5.2, y - 1.0)
        c['islet'] = tri
        c['island'] = as_multi(polys(g) + [tri])

# ------------------------------------------------------------------ resolve overlaps between islands
P = {c['id']: list(c['P0']) for c in countries}
mass = {c['id']: (1e9 if c['id'] == 'tw' else max(c['island'].area, 2.0)) for c in countries}
coll = {c['id']: c['island'].buffer(GAP / 2, resolution=4).simplify(0.05) for c in countries}
ids = [c['id'] for c in countries]
last_hits = None
for it in range(2400):
    k_spring = 0.012 if it < 700 else (0.005 if it < 1400 else 0.0)
    shapes = {i: affinity.translate(coll[i], *P[i]) for i in ids}
    disp = {i: [0.0, 0.0] for i in ids}
    hits = 0
    pairs = []
    for a in range(len(ids)):
        for b in range(a + 1, len(ids)):
            i, j = ids[a], ids[b]
            A, B = shapes[i], shapes[j]
            ax0, ay0, ax1, ay1 = A.bounds
            bx0, by0, bx1, by1 = B.bounds
            if ax1 < bx0 or bx1 < ax0 or ay1 < by0 or by1 < ay0:
                continue
            inter = A.intersection(B)
            if inter.is_empty or inter.area < 1e-5:
                continue
            hits += 1
            pairs.append((i, j, round(inter.area, 2)))
            ic = inter.centroid
            ca, cb = A.centroid, B.centroid
            mag = 0.3 * math.sqrt(inter.area) + 0.04
            wa = mass[j] / (mass[i] + mass[j])
            wb = 1 - wa
            for k, cc_, w in ((i, ca, wa), (j, cb, wb)):
                dx, dy = cc_.x - ic.x, cc_.y - ic.y
                L = math.hypot(dx, dy) or 1.0
                ox, oy = (ca.x - cb.x, ca.y - cb.y) if k == i else (cb.x - ca.x, cb.y - ca.y)
                L2 = math.hypot(ox, oy) or 1.0
                ux, uy = 0.6 * dx / L + 0.4 * ox / L2, 0.6 * dy / L + 0.4 * oy / L2
                disp[k][0] += ux * mag * w
                disp[k][1] += uy * mag * w
    for c in countries:
        i = c['id']
        if i == 'tw':
            continue
        P[i][0] += disp[i][0] + (c['P0'][0] - P[i][0]) * k_spring
        P[i][1] += disp[i][1] + (c['P0'][1] - P[i][1]) * k_spring
    if it % 200 == 0:
        print('iter', it, 'overlaps', hits, pairs[:6])
    last_hits = pairs
    if hits == 0 and it >= 1400:
        print('resolved at', it)
        break
print('remaining overlaps', last_hits)
for c in countries:
    dx, dy = P[c['id']][0] - c['P0'][0], P[c['id']][1] - c['P0'][1]
    if math.hypot(dx, dy) > 2:
        print(f"  moved {c['zh']} by ({dx:.1f},{dy:.1f})")

for c in countries:
    c['P'] = tuple(P[c['id']])
    c['world'] = affinity.translate(c['island'], *c['P'])

# ------------------------------------------------------------------ landmark + school placement
def inside_point(poly, x, y, margin):
    """Return (x,y) moved inside poly shrunk by margin."""
    area = poly.buffer(-margin)
    if area.is_empty:
        area = poly.buffer(-margin * 0.4)
    if area.is_empty:
        c = poly.representative_point()
        return c.x, c.y
    p = Point(x, y)
    if area.contains(p):
        return x, y
    q = nearest_points(area, p)[0]
    # nudge a little further inside
    cx, cy = area.representative_point().x, area.representative_point().y
    return q.x + (cx - q.x) * 0.02, q.y + (cy - q.y) * 0.02


school_out = []
home_out = None
for c in countries:
    g = c['island']   # local coords (scaled), translate at the end
    s = c['s']
    lm = c['lm']
    r_lm = LM_R.get(lm['key'], 1.0)
    if lm['key'] == 'moai':
        islet = c['islet']
        lx, ly = islet.centroid.x, islet.centroid.y
    else:
        lx, ly = c['proj'](lm['lon'], lm['lat'])
        lx, ly = lx * s, ly * s
        part = min(polys(g), key=lambda p_: p_.distance(Point(lx, ly)))
        m = r_lm * 0.75 + 0.3
        while part.buffer(-m).is_empty and m > 0.05:
            m *= 0.75
        lx, ly = inside_point(part, lx, ly, m)
        if c['id'] == 'tw':
            lx, ly = inside_point(part, lx - 0.15, ly + 0.1, m)
    lm['x'], lm['y'], lm['r'] = lx, ly, r_lm
    obstacles = [] if lm['key'] == 'moai' else [(lx, ly, r_lm + 0.55)]

    # schools (+ NCCU home on Taiwan)
    items = []
    for k in c['schools']:
        en, city, lat, lon = GEO[k]
        x, y = c['proj'](lon, lat)
        items.append(dict(key=k, x0=x * s, y0=y * s))
    if c['id'] == 'tw':
        x, y = c['proj'](HOME['lon'], HOME['lat'])
        items.append(dict(key='__home__', x0=x * s - 0.9, y0=y * s - 1.2, big=True))
    usable = g.buffer(-INSET)
    if c['id'] == 'cl':
        usable = as_multi([p for p in polys(usable) if not p.intersects(c['islet'])])
    uparts = [p_ for p_ in polys(usable) if p_.area > 0.25] or polys(usable)
    for it_ in items:
        q = Point(it_['x0'], it_['y0'])
        it_['part'] = min(uparts, key=lambda p_: p_.distance(q))
        it_['x'], it_['y'] = inside_point(it_['part'], it_['x0'], it_['y0'], 0.0)
    for step in range(560):
        k_rep = 0.5
        for a in range(len(items)):
            A = items[a]
            ra = 0.55 if A.get('big') else 0.0
            for b in range(a + 1, len(items)):
                B = items[b]
                rb = 0.55 if B.get('big') else 0.0
                dmin = D + ra + rb
                dx, dy = B['x'] - A['x'], B['y'] - A['y']
                d = math.hypot(dx, dy)
                if d < dmin:
                    if d < 1e-6:
                        ang = random.random() * 6.283
                        dx, dy, d = math.cos(ang), math.sin(ang), 1.0
                    push = (dmin - d) * 0.5 * k_rep
                    A['x'] -= dx / d * push
                    A['y'] -= dy / d * push
                    B['x'] += dx / d * push
                    B['y'] += dy / d * push
            for ox, oy, orr in obstacles:
                rr = orr + (0.45 if A.get('big') else 0.0)
                dx, dy = A['x'] - ox, A['y'] - oy
                d = math.hypot(dx, dy)
                if d < rr:
                    if d < 1e-6:
                        dx, dy, d = 0.0, -1.0, 1.0
                    A['x'] += dx / d * (rr - d) * 0.6
                    A['y'] += dy / d * (rr - d) * 0.6
        ks = 0.012 if step < 330 else 0.0
        for A in items:
            A['x'] += (A['x0'] - A['x']) * ks
            A['y'] += (A['y0'] - A['y']) * ks
            nx, ny = inside_point(A['part'], A['x'], A['y'], 0.0)
            if (nx - A['x']) ** 2 + (ny - A['y']) ** 2 > 1e-8:
                # was outside: slide back in and drift a little toward the interior of its piece
                pass
            A['x'], A['y'] = nx, ny
    # fix-up pass: move any building that still overlaps to the nearest free spot
    def need(A, B):
        return D + (0.55 if A.get('big') else 0) + (0.55 if B.get('big') else 0)

    def ok_at(A, x, y):
        if not A['part'].contains(Point(x, y)):
            return False
        for B in items:
            if B is not A and (B['x'] - x) ** 2 + (B['y'] - y) ** 2 < need(A, B) ** 2:
                return False
        for ox, oy, orr in obstacles:
            if (x - ox) ** 2 + (y - oy) ** 2 < orr ** 2:
                return False
        return True

    for _ in range(4):
        changed = False
        for A in items:
            if ok_at(A, A['x'], A['y']):
                continue
            best = None
            rr = 0.15
            while rr < 8 and best is None:
                for k in range(28):
                    ang = 6.2832 * k / 28
                    x, y = A['x'] + rr * math.cos(ang), A['y'] + rr * math.sin(ang)
                    if ok_at(A, x, y):
                        cost = math.hypot(x - A['x0'], y - A['y0'])
                        if best is None or cost < best[0]:
                            best = (cost, x, y)
                rr += 0.15
            if best:
                A['x'], A['y'] = best[1], best[2]
                changed = True
        if not changed:
            break
    # report crowding
    worst = 9
    for a in range(len(items)):
        for b in range(a + 1, len(items)):
            worst = min(worst, math.hypot(items[a]['x'] - items[b]['x'], items[a]['y'] - items[b]['y']))
    disp_ = max([math.hypot(i['x'] - i['x0'], i['y'] - i['y0']) for i in items] or [0])
    far = max(items, key=lambda i: math.hypot(i['x'] - i['x0'], i['y'] - i['y0'])) if items else None
    print(f"  {c['zh']:6s} min spacing {worst:4.2f}  max shift {disp_:4.2f} {far['key'] if far else ''}")
    c['items'] = items

# ------------------------------------------------------------------ colours
BIOME = {
    'temperate': (0.27, 0.50, 0.58), 'boreal': (0.33, 0.40, 0.50), 'alpine': (0.29, 0.46, 0.60),
    'medi': (0.20, 0.48, 0.58), 'subtropic': (0.30, 0.52, 0.56), 'tropic': (0.35, 0.55, 0.52),
    'dry': (0.13, 0.46, 0.62), 'andes': (0.18, 0.40, 0.58),
}


def hexcol(h, s, l):
    r, g, b = colorsys.hls_to_rgb(h % 1, l, s)
    return '#%02x%02x%02x' % (int(r * 255), int(g * 255), int(b * 255))


placed = []
for c in countries:
    h, s_, l = BIOME[c['meta']['biome']]
    # pick the candidate most different from nearby islands already coloured
    best_c = None
    bs = -1e9
    for t in range(24):
        cand = (h + random.uniform(-0.04, 0.04), s_ + random.uniform(-0.07, 0.07), l + random.uniform(-0.07, 0.05))
        diff = 0
        for (oc, ow) in placed:
            if ow.distance(c['world']) < 3.0:
                diff += abs(cand[0] - oc[0]) * 3 + abs(cand[2] - oc[2]) * 2
        if diff > bs:
            bs, best_c = diff, cand
    c['color'] = hexcol(*best_c)
    placed.append((best_c, c['world']))

# ------------------------------------------------------------------ mountains + trees
def owner(lon, lat):
    p = Point(lon, lat)
    for c in countries:
        if c['ll'].contains(p):
            return c
    return None


def to_world(c, x, y):
    return x + c['P'][0], y + c['P'][1]


mounts = []
blocked = collections.defaultdict(list)   # per country: (x,y,r) in local coords
for c in countries:
    lm = c['lm']
    blocked[c['id']].append((lm['x'], lm['y'], lm['r'] + 0.25))
    for it_ in c['items']:
        blocked[c['id']].append((it_['x'], it_['y'], 2.0 if it_.get('big') else 0.78))


def free(cid, x, y, r):
    for bx, by, br in blocked[cid]:
        if (x - bx) ** 2 + (y - by) ** 2 < (r + br) ** 2:
            return False
    return True


for name, snow, line in RANGES:
    for (a, b) in zip(line[:-1], line[1:]):
        for t in [i / 9 for i in range(10)]:
            lon = a[0] + (b[0] - a[0]) * t + random.uniform(-0.35, 0.35)
            lat = a[1] + (b[1] - a[1]) * t + random.uniform(-0.3, 0.3)
            c = owner(lon, lat)
            if not c:
                continue
            x, y = c['proj'](lon, lat)
            x, y = x * c['s'], y * c['s']
            r = random.uniform(0.55, 0.95) * min(1.6, max(0.75, c['s'] ** 0.35))
            if not c['island'].buffer(-r * 0.7).contains(Point(x, y)):
                continue
            if not free(c['id'], x, y, r * 0.9):
                continue
            h = r * random.uniform(1.25, 1.75)
            blocked[c['id']].append((x, y, r * 0.85))
            wx, wy = to_world(c, x, y)
            mounts.append([round(wx, 3), round(wy, 3), round(r, 3), round(h, 3), 1 if snow else 0])
print('mountains', len(mounts))

TREES = {
    'temperate': [('round', 0.7), ('pine', 0.3)], 'boreal': [('pine', 0.85), ('round', 0.15)],
    'alpine': [('pine', 0.65), ('round', 0.35)], 'medi': [('round', 0.6), ('cypress', 0.4)],
    'subtropic': [('round', 0.6), ('palm', 0.4)], 'tropic': [('palm', 0.6), ('round', 0.4)],
    'dry': [('round', 0.45), ('cactus', 0.35), ('palm', 0.2)], 'andes': [('round', 0.5), ('pine', 0.3), ('cactus', 0.2)],
}
TT = {'round': 0, 'pine': 1, 'palm': 2, 'cactus': 3, 'cypress': 4}
trees = []
for c in countries:
    g = c['island'].buffer(-0.32)
    if g.is_empty:
        continue
    area = g.area
    target = int(min(area * 1.25, 1100))
    minx, miny, maxx, maxy = g.bounds
    spacing = 0.5
    pts = []
    tries = 0
    mix = TREES[c['meta']['biome']]
    # clumpy forests: pick a few forest centres, sample around them
    centres = [(random.uniform(minx, maxx), random.uniform(miny, maxy)) for _ in range(max(3, int(area / 9)))]
    while len(pts) < target and tries < target * 80:
        tries += 1
        if random.random() < 0.7 and centres:
            cx, cy = random.choice(centres)
            rr = random.uniform(0, 2.6)
            ang = random.uniform(0, 6.283)
            x, y = cx + math.cos(ang) * rr, cy + math.sin(ang) * rr
        else:
            x, y = random.uniform(minx, maxx), random.uniform(miny, maxy)
        if not g.contains(Point(x, y)):
            continue
        if not free(c['id'], x, y, 0.25):
            continue
        ok = True
        for px, py in pts:
            if (px - x) ** 2 + (py - y) ** 2 < spacing ** 2:
                ok = False
                break
        if not ok:
            continue
        pts.append((x, y))
    for x, y in pts:
        u = random.random()
        acc = 0
        kind = mix[-1][0]
        for k, w in mix:
            acc += w
            if u <= acc:
                kind = k
                break
        wx, wy = to_world(c, x, y)
        trees.append([round(wx, 2), round(wy, 2), TT[kind], round(random.uniform(0.75, 1.25), 2), countries.index(c)])
print('trees', len(trees))

# ------------------------------------------------------------------ write
def rings(geom):
    out = []
    for p in polys(geom):
        xs, ys = p.exterior.coords.xy
        flat = []
        for x, y in list(zip(xs, ys))[:-1]:
            flat += [round(x, 3), round(y, 3)]
        out.append(flat)
    return out


out_c = []
out_s = []
sid = 0
for c in countries:
    w = c['world']
    big = max(polys(w), key=lambda p: p.area)
    lab = polylabel(big, tolerance=0.05)
    nq = 0
    for it_ in c['items']:
        x, y = to_world(c, it_['x'], it_['y'])
        if it_['key'] == '__home__':
            home_out = dict(zh=HOME['zh'], en=HOME['en'], city=HOME['city'], x=round(x, 3), y=round(y, 3),
                            lat=HOME['lat'], lon=HOME['lon'])
            continue
        s = schools[it_['key']]
        en, city, lat, lon = GEO[it_['key']]
        rws = [[g_, lv, q] for (g_, lv), q in s['rows'].items() if q > 0]
        q = sum(r[2] for r in rws)
        nq += q
        out_s.append(dict(id=sid, c=c['id'], zh=s['zh'], en=en, city=city, lat=lat, lon=lon,
                          x=round(x, 3), y=round(y, 3), q=q, rows=rws, cancel=s['cancelled'],
                          seed=random.randint(0, 99999)))
        sid += 1
    lm = c['lm']
    lx, ly = to_world(c, lm['x'], lm['y'])
    out_c.append(dict(id=c['id'], zh=DISPLAY.get(c['zh'], c['zh']), en=c['meta']['en'], region=c['meta']['region'],
                      biome=c['meta']['biome'], color=c['color'], rings=rings(w),
                      beach=rings(w.buffer(0.3, resolution=6).simplify(0.04)),
                      label=[round(lab.x, 2), round(lab.y, 2)], n=len(c['schools']), quota=nq,
                      lm=dict(key=lm['key'], zh=lm['zh'], en=lm['en'], x=round(lx, 3), y=round(ly, 3), r=lm['r']),
                      bbox=[round(v, 2) for v in w.bounds]))

allw = unary_union([c['world'] for c in countries])
world = dict(
    meta=dict(source='國立政治大學國際合作事務處「115.01 學校清單（總）」校級交換學校一覽表',
              sheet='https://docs.google.com/spreadsheets/d/1upruwzQJC3IyeDdnk1HW0D_iEtbnuS4Se8bSTICwcyc/edit',
              updated='2026-12-01', bounds=[round(v, 2) for v in allw.bounds]),
    home=home_out, countries=out_c, schools=out_s, trees=trees, mounts=mounts)
import os
with open('world.json', 'w') as f:
    json.dump(world, f, ensure_ascii=False, separators=(',', ':'))
print('bounds', world['meta']['bounds'], 'schools', len(out_s), 'countries', len(out_c),
      'size', os.path.getsize('world.json') // 1024, 'KB')
