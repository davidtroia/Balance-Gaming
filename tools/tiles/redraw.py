"""Redraw the letters whose joints were rough, for the tiles.

    python3 tools/tiles/redraw.py tools/royals/MayhemStreet.ttf tools/tiles/MayhemStreetTile.ttf

Mayhem Street was drawn as overlapping strokes, so where two strokes met
(the points of M, V and W, the legs of K and R, the arms of Y, the corners
of Z, the tail of Q, the slabs on C, G and S) their square ends stuck out. Nobody sees that in small
type. Cut a letter an inch deep in porcelain and it looks careless, so these
are redrawn by hand with every edge carried through to where it should meet.
Needs fontTools and shapely.
"""
import math, sys
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.recordingPen import RecordingPen
from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union

DRAWN = {
    'A': [[(32, 58), (94, 58), (259, 700), (389, 700), (533, 58), (584, 58), (584, 0), (409, 0), (409, 47), (382, 168), (196, 168), (168, 58), (191, 58), (191, 0), (32, 0)],
          [(295, 554), (213, 237), (366, 237)]],
    'K': [[(590, 0), (349, 0), (349, 58), (399, 58), (247, 256), (206, 200), (206, 58), (246, 58), (246, 0), (48, 0), (48, 58), (88, 58), (88, 642), (48, 642), (48, 700), (246, 700), (246, 642),
           (206, 642), (206, 332), (432, 642), (377, 642), (377, 700), (578, 700), (578, 642), (528, 642), (327, 366), (562, 58), (590, 58)]],
    'M': [[(88, 58), (88, 642), (48, 642), (48, 700), (183, 700), (378, 180), (556, 700), (688, 700), (688, 642), (648, 642), (648, 58), (688, 58), (688, 0), (490, 0), (490, 58), (530, 58),
           (530, 403), (392, 0), (320, 0), (150, 453), (150, 58), (190, 58), (190, 0), (48, 0), (48, 58)]],
    'V': [[(48, 700), (246, 700), (246, 642), (224, 642), (326, 205), (446, 642), (426, 642), (426, 700), (568, 700), (568, 642), (517, 642), (341, 0), (247, 0), (97, 642), (48, 642)]],
    'W': [[(389, 642), (452, 642), (560, 202), (650, 642), (626, 642), (626, 700), (768, 700), (768, 642), (720, 642), (589, 0), (489, 0), (395, 380), (302, 0), (203, 0), (97, 642), (48, 642),
           (48, 700), (246, 700), (246, 642), (216, 642), (286, 221)]],
    'Y': [[(249, 300), (104, 642), (48, 642), (48, 700), (246, 700), (246, 642), (239, 642), (327, 434), (430, 642), (426, 642), (426, 700), (568, 700), (568, 642), (506, 642), (367, 362),
           (367, 58), (407, 58), (407, 0), (209, 0), (209, 58), (249, 58)]],
    'Z': [[(498, 0), (48, 0), (48, 115), (362, 614), (120, 614), (120, 530), (58, 530), (58, 700), (498, 700), (498, 585), (184, 86), (436, 86), (436, 170), (498, 170)]],
}


def contours(font, ch):
    p = RecordingPen(); font.getGlyphSet()[font.getBestCmap()[ord(ch)]].draw(p); out = []
    for op, a in p.value:
        if op == 'moveTo': out.append([a[0]])
        elif op == 'lineTo': out[-1].append(a[0])
    return out


def leg_of_r(font):
    outer, inner = contours(font, 'R')
    outer = [(572, 0) if p == (558, 0) else (572, 58) if p == (558, 58) else p for p in outer]
    i = outer.index((514, 96)); outer[i:i + 2] = [(544, 58)]
    inner = [p for p in inner if p not in ((285, 388), (290, 382), (276, 382))]
    return [outer, inner]


def tail_of_q(font):
    outer, inner = contours(font, 'Q')
    i = outer.index((518, -77)); outer[i:i + 2] = [(542, -110)]
    top = [p for p in inner if p[1] >= 350]                      # the bowl is the same above and below the middle
    return [outer, top + [(x, 700 - y) for x, y in reversed(top)]]


def bez(p, n=16):
    return [tuple(sum(math.comb(3, i) * (1 - t) ** (3 - i) * t ** i * p[i][k] for i in range(4)) for k in (0, 1)) for t in (j / n for j in range(n + 1))]


def pill(x, y0, y1, r): return LineString([(x, y0), (x, y1)]).buffer(r, 24)


def rounds():
    """The round letters, struck from true arcs, with each slab meeting its curve on the tangent."""
    c = pill(284, 236, 464, 236).difference(pill(284, 204, 496, 118)).difference(box(284, 280, 600, 420)).difference(box(284, 231, 446, 469))
    g = pill(298, 250, 450, 250).difference(pill(298, 218, 482, 132)).difference(box(298, 250, 480, 469)).difference(box(298, 250, 700, 434))
    u = pill(313, 225, 900, 225).difference(pill(341, 221, 990, 135)).intersection(box(0, 0, 700, 700))
    j = Point(228, 180).buffer(180, 24).intersection(box(0, 0, 700, 180)).difference(pill(228, 148, 400, 62))
    head = Point(286, 536).buffer(1, 12)
    loop = affinity.scale(head, 156, 164).difference(affinity.scale(head, 72, 102))
    o = Point(256, 190).buffer(1, 16); i = Point(278, 190).buffer(1, 16)
    bowl = affinity.scale(o, 208, 190).difference(affinity.scale(i, 116, 124))
    bowl = bowl.intersection(unary_union([box(0, 190, 292, 400), box(0, 0, 262, 191)]))
    leg = Polygon([(150, 466), (292, 466), (612, 58), (656, 58), (656, 0), (516, 0)])
    arm = LineString(bez([(256, 33), (430, 24), (474, 170), (546, 360)])).buffer(33, 8, cap_style='flat')
    amp = unary_union([loop, bowl, leg, arm, box(440, 330, 652, 388)]).difference(affinity.scale(head, 72, 102))
    return {'C': c, 'G': unary_union([g, box(308, 225, 568, 294)]), 'U': unary_union([u, box(48, 642, 246, 700), box(436, 642, 578, 700)]),
            'J': unary_union([j, Point(120, 180).buffer(72, 24), box(290, 179, 408, 700), box(250, 642, 448, 700)]), '&': amp}


def bowl_of_d(font):
    return [contours(font, 'D')[0], rings(unary_union([box(206, 86, 319, 614), pill(318, 198, 502, 112)]))[0]]


def rings(shape):
    g = max(shape.geoms, key=lambda p: p.area) if shape.geom_type == 'MultiPolygon' else shape
    return [list(g.exterior.coords)[:-1]] + [list(r.coords)[:-1] for r in g.interiors if Polygon(r).area > 300]


def ends_of_s(font):
    c = contours(font, 'S')[0]
    for gone, put in ([(60, 129), (56, 140), (48, 140), (48, 224), (50, 224), (53, 238)], [(60, 129), (55, 145), (51, 162), (49, 179), (48, 197), (48, 238)]), \
                     ([(496, 571), (500, 560), (508, 560), (508, 476), (506, 476), (503, 462)], [(496, 571), (501, 555), (505, 538), (507, 521), (508, 504), (508, 462)]):
        i = c.index(gone[0]); c = c[i:] + c[:i]; assert c[:len(gone)] == gone; c[:len(gone)] = put
    return [c]


def main(src, dst):
    font = TTFont(src); cmap = font.getBestCmap(); drawn = dict(DRAWN, R=leg_of_r(font), Q=tail_of_q(font), S=ends_of_s(font), D=bowl_of_d(font), **{k: rings(v) for k, v in rounds().items()})
    area = lambda c: sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(c, c[1:] + c[:1]))
    for ch, cs in drawn.items():
        pen = TTGlyphPen(None)
        for i, c in enumerate(cs):
            if (area(c) > 0) == (i == 0): c = c[::-1]             # outside runs clockwise, counters the other way
            pen.moveTo(tuple(map(round, c[0]))); [pen.lineTo(tuple(map(round, p))) for p in c[1:]]; pen.closePath()
        name = cmap[ord(ch)]; font['glyf'][name] = pen.glyph(); xs = [p[0] for p in cs[0]]
        font['hmtx'][name] = (round(max(xs)) + 48, round(min(xs)))
    font.save(dst)


main(*sys.argv[1:3])
