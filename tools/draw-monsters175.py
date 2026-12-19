"""Draw the four monster rigs and their pixel poses into one atlas."""

from math import cos, pi, sin
from pathlib import Path

from PIL import Image, ImageDraw
from pixel_finishes import finish_sprite


TILE = (160, 120)
ORIGIN = (52, 106)
INK = "#161d23"
SEQUENCES = (("idle", 4), ("walk", 12), ("run", 12), ("melee", 10),
             ("wounded", 6), ("death", 12), ("victory", 8))
PALETTES = {
    "walker": ("#33392b", "#566141", "#778257", "#a4a378", "#c69652", "#e3ce88"),
    "runner": ("#462b28", "#844838", "#a66348", "#d29468", "#f3b94f", "#fff0a4"),
    "brute": ("#2f3c41", "#4b656c", "#6b8786", "#9baa9e", "#ce8356", "#ffd099"),
    "titan": ("#372c3d", "#5e4c66", "#76607c", "#aa8b9f", "#c4799d", "#ffe0ec"),
}


class Paint:
    def __init__(self, draw, transform, shade=1):
        self.draw = draw
        self.transform = transform
        self.shade = shade

    def color(self, color):
        if self.shade == 1:
            return color
        return tuple(round(int(color[i:i+2], 16)*self.shade) for i in (1, 3, 5)) + (255,)

    def poly(self, points, fill, border=None):
        coords = [self.transform(x, y) for x, y in points]
        self.draw.polygon(coords, fill=self.color(fill), outline=self.color(border) if border else None)

    def line(self, points, fill, width=1):
        self.draw.line([self.transform(x, y) for x, y in points], fill=self.color(fill), width=width)

    def rect(self, x, y, w, h, fill):
        self.poly([(x, y), (x+w-1, y), (x+w-1, y+h-1), (x, y+h-1)], fill)


def walker(p, c):
    dark, base, lit, hi, amber, eye = c
    p.poly([(-16,-26),(-14,-32),(-9,-36),(0,-37),(11,-30),(14,-22),
            (10,-10),(9,2),(2,7),(-12,3),(-15,-5),(-12,-11)], dark, INK)
    p.poly([(-14,-28),(-8,-34),(2,-34),(9,-28),(10,-18),(6,-8),
            (8,2),(-1,4),(-7,-1),(-11,1),(-10,-13)], base)
    p.poly([(-11,-29),(-5,-32),(1,-32),(6,-27),(4,-21),(-4,-18),
            (-3,-11),(-7,-6),(-9,-14)], lit)
    p.poly([(3,-21),(10,-19),(8,-8),(5,-5),(1,-11)], dark)
    p.rect(3,-17,6,2,hi)
    p.rect(4,-12,4,2,hi)
    p.rect(-10,-3,14,3,dark)
    p.line([(-2,-34),(5,-38),(5,-40)], dark, 3)
    p.poly([(-5,-43),(-2,-49),(3,-51),(10,-49),(14,-44),(13,-41),
            (17,-39),(15,-36),(12,-36),(13,-33),(8,-31),(3,-34),(1,-37),(-5,-38)], lit, INK)
    p.poly([(-3,-47),(1,-51),(10,-51),(13,-48),(13,-45),(5,-46),
            (2,-43),(-3,-44)], dark, INK)
    p.poly([(-1,-48),(2,-50),(9,-49),(11,-47),(3,-47)], base)
    p.poly([(5,-44),(12,-44),(14,-40),(8,-39),(5,-41)], INK)
    p.rect(9,-43,4,2,amber)
    p.rect(11,-43,2,1,eye)
    p.poly([(3,-41),(6,-40),(7,-37),(12,-38),(15,-36),(13,-34),
            (8,-33),(6,-36),(4,-37)], base)
    p.line([(9,-36),(13,-35)], INK)
    # Torn webbing and hard edges on the shoulder guard.
    p.line([(-13,-23),(-9,-21),(-6,-22)], dark, 2)
    p.line([(-12,-23),(-9,-22),(-7,-23)], hi)
    for x, y in [(-7,-29),(-4,-23),(2,-15),(-5,-5)]:
        p.rect(x,y,2,1,hi)
        p.rect(x+1,y+1,2,1,dark)


def runner(p, c):
    dark, base, lit, hi, amber, eye = c
    p.poly([(-25,-17),(-19,-23),(-15,-24),(-13,-28),(-9,-27),(-5,-33),
            (-1,-31),(4,-38),(7,-34),(11,-39),(15,-34),(20,-36),
            (25,-30),(23,-23),(16,-17),(9,-10),(-1,-8),(-12,-11),
            (-19,-9),(-24,-11),(-21,-14)], dark, INK)
    p.poly([(-21,-17),(-12,-25),(-5,-27),(4,-32),(14,-32),(20,-30),
            (18,-23),(15,-19),(6,-16),(1,-12),(-10,-15)], base)
    p.poly([(-17,-20),(-9,-25),(6,-32),(12,-31),(10,-26),
            (3,-23),(-6,-22),(-12,-18)], lit)
    p.poly([(-7,-26),(6,-31),(10,-30),(6,-28),(-7,-24)], hi)
    p.poly([(3,-21),(10,-26),(20,-26),(19,-20),(13,-17),(6,-15)], dark)
    p.line([(8,-20),(13,-23),(17,-23)], lit, 2)
    p.poly([(14,-34),(20,-40),(26,-42),(31,-39),(35,-40),(40,-36),
            (39,-33),(45,-31),(41,-29),(37,-28),(34,-24),(26,-24),
            (23,-28),(19,-29)], lit, INK)
    p.poly([(20,-37),(26,-41),(31,-38),(35,-39),(38,-36),(29,-35),
            (26,-33),(22,-33)], hi)
    p.poly([(26,-36),(34,-37),(37,-34),(36,-32),(30,-32),(28,-34)], INK)
    p.rect(31,-35,5,2,amber)
    p.rect(33,-35,3,1,eye)
    p.poly([(28,-31),(37,-32),(44,-31),(40,-27),(36,-27),(34,-23),
            (30,-24),(31,-26),(26,-29)], dark, INK)
    p.poly([(29,-28),(34,-29),(39,-30),(35,-26),(32,-26)], INK)
    p.poly([(34,-29),(38,-30),(36,-27)], hi)
    for x, y in [(-15,-20),(-8,-25),(-1,-28),(8,-29),(14,-26)]:
        p.line([(x,y),(x+2,y-1),(x+3,y)], dark, 2)
        p.rect(x,y-1,2,1,hi)
    p.line([(25,-34),(24,-30),(26,-28)], dark)


def brute(p, c):
    dark, base, lit, hi, amber, eye = c
    p.poly([(-23,-38),(-24,-47),(-19,-52),(-11,-56),(2,-58),(13,-54),(19,-47),
            (25,-40),(26,-32),(20,-20),(14,-12),(12,-2),(6,5),(-10,5),
            (-17,0),(-20,-10),(-18,-23)], dark, INK)
    p.poly([(-20,-44),(-16,-50),(-8,-54),(4,-55),(11,-51),(14,-44),
            (11,-37),(-1,-33),(-13,-36),(-19,-37)], base)
    p.poly([(-16,-46),(-9,-51),(2,-53),(8,-50),(10,-46),(-1,-45),
            (-5,-42),(-15,-43)], lit)
    p.poly([(-13,-47),(-9,-51),(2,-53),(6,-51),(0,-49),(-9,-48)], hi)
    p.poly([(-22,-38),(-17,-43),(-7,-40),(-5,-33),(-11,-27),(-20,-28),
            (-24,-30)], lit)
    p.poly([(-7,-34),(0,-39),(14,-41),(22,-36),(20,-25),(12,-17),
            (-1,-18),(-8,-24)], base, INK)
    p.poly([(0,-35),(10,-38),(17,-37),(20,-33),(15,-28),(2,-27)], lit)
    p.poly([(-17,-23),(-9,-21),(-6,-14),(-11,-8),(-18,-10),(-20,-17)], base)
    p.poly([(-3,-17),(10,-18),(15,-14),(11,-9),(3,-6),(-5,-8),(-8,-13)], lit)
    p.poly([(-13,-7),(-4,-4),(8,-5),(12,-1),(8,4),(-7,6),(-13,2)], base)
    p.poly([(13,-46),(19,-48),(25,-46),(30,-43),(27,-40),
            (31,-35),(28,-30),(23,-29),(19,-33),(15,-33),(13,-39)], dark, INK)
    p.poly([(16,-44),(20,-46),(25,-44),(27,-42),(22,-41),(16,-41)], hi)
    p.rect(22,-41,6,3,INK)
    p.rect(25,-41,4,2,amber)
    p.rect(26,-41,2,1,eye)
    p.poly([(18,-37),(23,-37),(27,-38),(30,-35),(28,-31),
            (23,-31),(21,-34),(18,-34)], base)
    p.line([(23,-35),(26,-34),(29,-35)], INK)
    # Separate ceramic panels and their scratched rebates.
    for x, y in [(-17,-47),(-10,-39),(8,-35),(15,-32),(-3,-14)]:
        p.line([(x,y),(x+5,y-1)], dark, 2)
        p.line([(x,y-1),(x+3,y-2)], hi)
    p.rect(18,-27,2,2,hi)
    p.rect(-16,-30,2,2,hi)


def titan(p, c):
    dark, base, lit, hi, flare, eye = c
    p.poly([(-26,-44),(-30,-48),(-29,-54),(-24,-57),(-26,-63),(-18,-61),(-14,-69),
            (-9,-62),(-3,-63),(1,-56),(13,-57),(20,-64),(21,-57),(28,-58),
            (30,-50),(27,-45),(31,-41),(27,-32),(21,-29),(18,-18),(15,-15),
            (16,-3),(7,6),(-9,5),(-18,-1),(-16,-15),(-23,-24)], dark, INK)
    p.poly([(-29,-53),(-23,-57),(-16,-56),(-10,-58),(-1,-53),(-1,-43),
            (-6,-37),(-22,-36),(-30,-43)], base)
    p.poly([(-24,-53),(-19,-55),(-14,-51),(-8,-55),(-5,-51),(-6,-47),
            (-14,-45),(-23,-48)], lit)
    p.poly([(16,-52),(24,-56),(28,-54),(30,-49),(26,-46),(18,-44),(13,-47)], base)
    p.poly([(-13,-43),(-5,-48),(9,-48),(18,-47),(23,-42),(20,-33),
            (14,-30),(3,-29),(-10,-31),(-17,-36)], base, INK)
    p.poly([(-13,-41),(-5,-46),(10,-47),(18,-44),(14,-40),(4,-39),(-7,-36)], lit)
    p.line([(-5,-34),(0,-36),(2,-41),(6,-38),(11,-42)], dark,3)
    p.line([(-3,-35),(1,-37),(2,-40),(6,-38)], flare,2)
    p.poly([(-11,-27),(2,-29),(13,-27),(16,-22),(13,-19),(1,-18),(-10,-20)], lit)
    p.poly([(-12,-16),(0,-14),(11,-16),(15,-12),(11,-7),(0,-5),(-13,-8)], base)
    p.line([(1,-25),(3,-22),(0,-19)], flare,2)
    p.poly([(-13,-5),(-4,-3),(7,-5),(14,-3),(14,0),(5,4),(-6,4),(-12,0)], lit)
    p.poly([(-7,-65),(-9,-74),(-14,-81),(-9,-78),(-4,-72),(3,-74),
            (7,-78),(8,-84),(11,-80),(12,-73),(17,-69),(22,-70),
            (20,-65),(25,-60),(25,-55),(20,-51),(15,-50),(9,-55),
            (4,-54),(-3,-58)], base, INK)
    p.line([(-11,-78),(-7,-74),(-3,-69),(-1,-67)], hi,2)
    p.line([(8,-80),(9,-76),(8,-71),(13,-67)], hi,2)
    p.poly([(-3,-67),(2,-70),(9,-71),(16,-67),(19,-64),(18,-60),(7,-60),(0,-62)], lit)
    p.poly([(3,-64),(9,-67),(17,-65),(20,-61),(17,-58),(8,-59)], INK)
    p.line([(9,-64),(14,-64),(18,-62)], flare,2)
    p.rect(13,-64,4,1,eye)
    p.poly([(6,-58),(13,-59),(20,-58),(24,-57),(21,-51),(16,-50),
            (14,-53),(11,-53),(8,-55)], lit)
    p.line([(14,-56),(18,-55),(22,-56)], dark,2)
    for x,y in [(-23,-49),(-15,-41),(6,-43),(13,-38),(-8,-24),(5,-12),(18,-49)]:
        p.line([(x,y),(x+3,y-1),(x+4,y+1)], dark,2)
        p.rect(x+1,y-1,2,1,hi)
    p.line([(17,-55),(20,-54),(22,-54)], hi)
    p.rect(-10,-30,2,1,flare)


# Hips, shoulders, boots and gauntlets are laid out independently for each rig.
BUILDS = {
    "walker": (walker, 25, (-10,-27), (11,-26), (6,4), (5,4), 7, 8, 9),
    "runner": (runner, 19, (-17,-23), (16,-24), (5,3), (4,3), 11, 15, 6),
    "brute": (brute, 27, (-19,-37), (21,-33), (10,8), (11,8), 7, 12, 14),
    "titan": (titan, 33, (-24,-39), (25,-36), (11,8), (12,9), 10, 16, 14),
}


def segment(draw, start, end, width0, width1, c, shade, plated):
    dx, dy = end[0]-start[0], end[1]-start[1]
    size = max(1, (dx*dx+dy*dy)**.5)
    vx, vy = dx/size, dy/size
    p = Paint(draw, lambda x,y: (round(start[0]+vy*x+vx*y), round(start[1]-vx*x+vy*y)), shade)
    dark, base, lit, hi, _, _ = c
    p.poly([(-width0*.65,-2),(-width0,-.2*size),(-width0,.25*size),
            (-width1,.79*size),(-width1*.64,size+2),(width1*.68,size+2),
            (width1,.72*size),(width0,.35*size),(width0*.86,1)], dark, INK)
    p.poly([(-width0*.54,0),(-width0*.72,.27*size),(-width1*.71,.78*size),
            (-width1*.2,size),(width1*.6,.83*size),(width0*.25,.61*size),
            (width0*.73,.23*size),(width0*.56,1)], base)
    if plated:
        p.poly([(-width0*.72,.20*size),(width0*.65,.17*size),
                (width1*.43,.62*size),(-width1*.69,.69*size)], lit, dark)
        p.line([(-width0*.47,.24*size),(width0*.38,.22*size)], hi)
    else:
        p.poly([(-width0*.55,.19*size),(width0*.15,.14*size),(-width1*.16,.63*size),
                (-width1*.51,.78*size)], lit)


def limb_end(draw, point, width, c, shade, hand=False, long_claw=False):
    dark, base, lit, hi, _, _ = c
    p = Paint(draw, lambda x,y: (round(point[0]+x),round(point[1]+y)), shade)
    if not hand:
        p.poly([(-width*.56,-4),(width*.17,-5),(width*.45,-3),(width*.73,-1),
                (width,0),(width,2),(width*.35,3),(-width*.46,3),(-width*.7,1)], dark, INK)
        p.poly([(-width*.39,-2),(width*.25,-3),(width*.72,0),(-width*.33,0)], base)
        p.line([(width*.15,-1),(width*.53,-1)], lit,2)
        return
    p.poly([(-width*.55,-width*.22),(-width*.22,-width*.62),(width*.4,-width*.5),
            (width*.6,-width*.07),(width*.52,width*.33),(width*.16,width*.5),
            (-width*.46,width*.29)], base, INK)
    p.poly([(-width*.31,-width*.23),(width*.01,-width*.40),(width*.31,-width*.31),
            (width*.35,-width*.03),(-width*.23,width*.09)], lit)
    for i in (0,2):
        root_x, root_y = width*(.05+i*.18), width*(.37-i*.22)
        reach = width*(.62 if long_claw else .28)
        p.line([(root_x,root_y),(root_x+reach*.65,root_y+reach*.25),
                (root_x+reach,root_y+reach*.08)], INK,3)
        p.line([(root_x,root_y),(root_x+reach*.65,root_y+reach*.15)], hi if long_claw else lit)


def pose(variant, sequence, index, count):
    draw_body, hip_y, back_arm, front_arm, leg_width, arm_width, stride_x, length, foot_w = BUILDS[variant]
    c=PALETTES[variant]
    plated = variant in ("brute","titan")
    progress=index/(count if sequence in ("idle","walk","run","victory") else count-1)
    angle=2*pi*progress
    moving=sequence in ("walk","run")
    stride=stride_x*(1.45 if sequence=="run" else 1)
    base=Image.new("RGBA",TILE)
    d=ImageDraw.Draw(base)
    center_x,center_y=ORIGIN
    hit=sin(pi*progress)**1.7 if sequence=="melee" else 0
    backstep=(1-progress/.32)*sin(pi*progress/.32)*3 if sequence=="melee" and 0<progress<.32 else 0
    cheer=(.65+.35*sin(angle)) if sequence=="victory" else 0
    lean=(sin(angle)*1.3 if moving else 0)+hit*(8 if variant=="runner" else 5)-backstep
    bob=(-abs(cos(angle))*2.2 if moving else -sin(angle)*.85)-cheer*2.5
    x,y=center_x+lean, center_y-hip_y+bob

    def draw_leg(far):
        step=sin(angle+(pi if far else 0)) if moving else 0
        lift=max(0,-cos(angle+(pi if far else 0)))*(7 if sequence=="run" else 3) if moving else 0
        root=(x+(-8 if far else 5),y)
        foot=(center_x+(-12 if far else 6)+stride*step,center_y-lift-(2 if far else 0))
        bend=(root[0]+foot[0])*.5+(-4 if variant=="runner" else 4)
        knee=(bend,(root[1]+foot[1])*.47+foot[1]*.06)
        shade=.68 if far else 1
        segment(d,root,knee,*leg_width,c,shade,plated)
        segment(d,knee,foot,leg_width[1]+.4,leg_width[1],c,shade,plated)
        limb_end(d,foot,foot_w,c,shade)

    def draw_arm(far):
        local_x,local_y=back_arm if far else front_arm
        step=sin(angle+(0 if far else pi)) if moving else 0
        shoulder=(x+local_x,y+local_y)
        runner_shift=15 if variant=="runner" else 0
        wrist=(shoulder[0]+(-7 if far else 2)+step*stride*.6+hit*(16 if far else 26)+runner_shift,
               shoulder[1]+length*(1.9 if variant=="runner" else 2.1)-abs(step)*3-hit*(15 if far else 22)-cheer*30)
        elbow=(shoulder[0]+(wrist[0]-shoulder[0])*.49-(7 if far else 4)+hit*3,
               shoulder[1]+(wrist[1]-shoulder[1])*.48+2)
        shade=.73 if far else 1
        segment(d,shoulder,elbow,*arm_width,c,shade,plated)
        segment(d,elbow,wrist,arm_width[1],arm_width[1]-1,c,shade,plated)
        limb_end(d,wrist,arm_width[0]+3,c,shade,True,variant in ("runner","titan"))

    draw_arm(True)
    draw_leg(True)
    draw_leg(False)
    height_scale=.8 if variant=="titan" else 1
    draw_body(Paint(d,lambda px,py:(round(x+px),round(y+py*height_scale))),c)
    draw_arm(False)
    if sequence in ("death","wounded"):
        tilt = 86*(1-(1-progress)**2) if sequence=="death" else 73+sin(angle)*3
        padding=min(TILE)
        padded=Image.new("RGBA",(TILE[0]+padding*2,TILE[1]+padding*2))
        padded.alpha_composite(base,(padding,padding))
        fallen=padded.rotate(-tilt,resample=Image.Resampling.NEAREST,center=(ORIGIN[0]+padding,ORIGIN[1]+padding))
        left,top,right,ground=fallen.getbbox()
        start=ground-ORIGIN[1]-3
        assert padding<left and right<padding+TILE[0] and start<top,(variant,sequence,index,fallen.getbbox())
        base=fallen.crop((padding,start,padding+TILE[0],start+TILE[1]))
    return finish_sprite(base, outline="fine")


def main():
    width,height=TILE
    columns=8
    per_variant=sum(n for _,n in SEQUENCES)
    assert per_variant%columns==0
    out=Image.new("RGBA",(columns*width,len(BUILDS)*per_variant//columns*height))
    slot=0
    for variant in BUILDS:
        for sequence,count in SEQUENCES:
            for i in range(count):
                cell=pose(variant,sequence,i,count)
                x0,y0,x1,y1=cell.getbbox()
                assert 0<x0<x1<width and 0<y0<y1<height,(variant,sequence,i,cell.getbbox())
                out.paste(cell,((slot%columns)*width,(slot//columns)*height))
                slot+=1
    out.save(Path(__file__).resolve().parents[1]/"assets/monster-v175.png",optimize=True)


if __name__=="__main__":
    main()
