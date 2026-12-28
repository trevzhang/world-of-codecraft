"""Render two original village workers from joint positions on a pixel grid.
Run with Pillow via uv run --with pillow tools/panda_workers.py.
"""
from pathlib import Path
from math import sin, cos, pi
import json
from PIL import Image, ImageDraw

MOD = Path(__file__).resolve().parents[1] / "mods/world-of-codecraft"
ACTIONS = dict(idle=(6, 5), work=(8, 8), rest=(6, 4),
               **{"walk_" + d: (8, 10) for d in ("dl", "dr", "ul", "ur")})
INK, FUR, RIM = "170f20", "30293e", "534d65"
GOLD, SUN, HIDE = "e29937", "ffdc77", "753924"


def frame(monk, motion, i, dark):
    walk = motion.startswith("walk")
    back = motion.startswith("walk_u")
    right = walk and motion.endswith("r")
    rest = motion == "rest"
    work = motion == "work"
    phase = 2 * pi * i / ACTIONS[motion][0]
    stride = sin(phase) if walk else 0
    swing = (1 - cos(phase)) / 2 if work else 0
    width, height = 76, 86
    im = Image.new("RGBA", (width, height))
    d = ImageDraw.Draw(im)

    def color(hexcode):
        r, g, b = bytes.fromhex(hexcode)
        if dark:
            return int(.35*r+5), int(.41*g+7), int(.62*b+16)
        return r, g, b

    def xy(x, y):
        return round(width-1-x if right else x), round(y)

    def oval(x,y,w,h,c,edge=INK):
        a,b = xy(x,y)
        d.ellipse((a-w,b-h,a+w,b+h), color(c), color(edge))

    def line(points,c,w=1):
        d.line([xy(x,y) for x,y in points], color(c), width=w, joint="curve")

    def cloth(points,c,edge=INK):
        d.polygon([xy(x,y) for x,y in points], color(c), color(edge))

    deep, mid, light = ("481e44","952f47","ed6740") if monk else ("103448","126162","3ca791")
    x = 38 + round(2*stride - 3*swing)
    y = (54 if rest else 42 if monk else 45) + round(
        -2*abs(stride) if walk else 3*swing if work else sin(phase))
    r = 17 if monk else 14

    # The supporting foot remains grounded during each half stride.
    for s in (-1,1):
        dx = s*stride
        foot = 38+s*8-7*dx-(5 if rest else 0)
        sole = 79+s*2 + (round((3 if not back else -3)*dx-5*max(0,s*cos(phase))) if walk else 0)
        knee = (foot-3,sole-11)
        line([(x+s*7,y+11),knee,(foot,sole-4)],INK,12)
        line([(x+s*7,y+11),knee,(foot,sole-4)],FUR,9)
        oval(foot-2,sole-4,7,4,FUR)
        line([(foot-7,sole-4),(foot-4,sole-6),(foot+2,sole-6)],RIM,2)
        for j in (8,10):
            line([(foot-5,sole-j),(foot+3,sole-j+1)],GOLD if j==8 else HIDE,2)

    # Robe, asymmetrical lapel, woven sash and bronze buckle.
    oval(x,y+7,r,16,deep)
    oval(x-2,y+4,r-2,14,mid,deep)
    cloth([(x-r+2,y+4),(x-1,y+9),(x+12,y-5),(x+8,y-8),
           (x-3,y+3),(x-11,y-5)],light,deep)
    line([(x-11,y-5),(x-3,y+3),(x+8,y-8)],SUN,2)
    cloth([(x-10,y+12),(x+7,y+13),(x+4,y+23),(x-14,y+21)],deep)
    line([(x-13,y+19),(x+3,y+21)],GOLD,2)
    line([(x-r+2,y+8),(x-4,y+11),(x+r-1,y+9)],INK,6)
    line([(x-r+2,y+8),(x-4,y+11),(x+r-1,y+9)],HIDE,4)
    oval(x-5,y+11,4,4,GOLD)
    oval(x-5,y+11,2,2,light)
    if not monk:
        oval(x+11,y+12,6,6,HIDE)
        line([(x+6,y+10),(x+11,y+12),(x+15,y+10)],GOLD,2)

    # Independent shoulders, elbows and paws. The smith's mallet or chime
    # swings about the wrist on the work beat.
    for s in (-1,1):
        arm = s*stride
        hand = x+s*(r+2)+5*arm
        h = y+9-abs(arm)*3
        if work:
            hand -= 6*swing+3
            h += (15*swing-12) if s<0 else -4
        if rest:
            hand, h = x+s*9-3, y+11
        elbow = (x+s*(r+2),y+4)
        line([(x+s*10,y-3),elbow,(hand,h)],INK,12)
        line([(x+s*10,y-3),elbow,(hand,h)],FUR,9)
        oval(x+s*r,y,7,7,mid)
        line([(x+s*r-5,y),(x+s*r-3,y-4),(x+s*r+1,y-5)],light,2)
        line([(x+s*r-5,y+3),(x+s*r,y+5),(x+s*r+5,y+3)],GOLD,2)
        if s<0 and not rest:
            tip = (max(6,hand-5-4*swing), h-20+13*swing)
            line([(hand+1,h+6),tip],INK,5)
            line([(hand+1,h+6),tip],GOLD,2)
            tx,ty = tip
            if monk:
                oval(tx,ty,5,6,GOLD)
                oval(tx,ty,3,4,deep)
                line([(tx-4,ty+4),(tx-2,ty+10)],light,2)
            else:
                cloth([(tx-4,ty-4),(tx+5,ty-5),(tx+6,ty+1),(tx-4,ty+3)],RIM)
                line([(tx-3,ty-3),(tx+4,ty-4)],"ede6c0",2)
        oval(hand,h,5,5,FUR)
        line([(hand-3,h-2),(hand,h-3)],RIM,2)

    # High collar and travel pack on rear-facing steps.
    oval(x,y-6,r,6,deep)
    line([(x-13,y-6),(x-4,y-2),(x+12,y-5)],light,3)
    if back:
        oval(x,y+3,12,11,HIDE)
        line([(x-9,y),(x,y+4),(x+9,y)],GOLD,2)
        oval(x,y+4,2,2,SUN)
    elif monk:
        for j in range(9):
            bx,by=x-13+j*3, y-5+round(8*sin(pi*j/8))
            oval(bx,by,2,2,HIDE)
            oval(bx-1,by-1,0,0,SUN,SUN)

    # Ears, mask, muzzle and eyelids.
    a,b=x-2,y-18+(2 if rest else 0)
    for s in (-1,1):
        oval(a+12*s,b-10,6,7,FUR)
        oval(a+12*s,b-10,4,4,RIM)
        oval(a+12*s,b-10,2,3,INK)
    oval(a,b,16,14,"aea1a0")
    oval(a-1,b-2,14,11,"ece0c7","d0bfb0")
    line([(a-13,b-5),(a-7,b-11),(a,b-12)],"fff8db",2)
    if not back:
        for side in (-1,1):
            ex = a-3+side*7
            oval(ex,b,4 if side<0 else 5,6,FUR)
            if rest or (motion=="idle" and i==4):
                line([(ex-2,b),(ex,b+1),(ex+2,b)],SUN)
            else:
                oval(ex-1,b,2,3,INK)
                line([(ex-2,b-2),(ex-1,b-2)],"fffcec",2)
                line([(ex-1,b+2),(ex,b+2)],GOLD)
        oval(a-4,b+6,7,5,"fff2d8","d8c6aa")
        oval(a-5,b+4,3,2,INK)
        line([(a-5,b+6),(a-5,b+8),(a-2,b+7)],HIDE)
    if monk:
        line([(a-13,b-7),(a-5,b-9),(a+13,b-7)],deep,4)
        line([(a-13,b-8),(a-5,b-10),(a+13,b-8)],light,2)
        oval(a-4,b-9,3,3,GOLD)
        oval(a-4,b-10,1,1,SUN,SUN)
    else:
        # A copper compass and paired leaves pinned above the ear.
        cloth([(a+9,b-10),(a+14,b-20),(a+17,b-17),(a+12,b-9)],light,deep)
        cloth([(a+10,b-8),(a+21,b-14),(a+19,b-9)],"bad54b",deep)
        oval(a+11,b-8,4,4,GOLD)
        oval(a+11,b-8,2,2,mid)
    return im


def build():
    index = {}
    for monk, key in enumerate(("panda-scout", "panda-monk")):
        root = MOD / "art/heros" / key
        stand = dict(w=76, h=86, ax=38, ay=79)
        entry = index[key] = dict(stand=stand, anims={}, speed=46)
        for action, (count, fps) in ACTIONS.items():
            folder = root / action
            folder.mkdir(parents=True, exist_ok=True)
            entry["anims"][action] = dict(**stand, fps=fps, n=count)
            for i in range(count):
                for dark, suffix in enumerate(("", "-n")):
                    image = frame(monk, action, i, dark)
                    image.save(folder / f"{i:02}{suffix}.png")
                    if action == "idle" and not i:
                        image.save(root / f"stand{suffix}.png")
    return index


if __name__ == "__main__":
    path = MOD / "heros-data.js"
    intro, data = path.read_text().split("export const HEROES = ")
    index = json.loads(data.strip().rstrip(";"))
    index.update(build())
    lines = [f"  {json.dumps(k)}: {json.dumps(v)}" for k,v in index.items()]
    path.write_text(intro + "export const HEROES = {\n" + ",\n".join(lines) + "\n};\n")
