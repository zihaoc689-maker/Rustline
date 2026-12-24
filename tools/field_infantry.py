"""Original field uniforms. Coordinates are local atlas pixels.

The same rig authors visible frames and the weapon-free contact silhouettes.
No source bitmaps are required. Local +x always points towards the face.
"""
from math import cos, sin, pi, tau, hypot
from PIL import Image, ImageDraw
from infantry_gait import GROUND, TRAVEL, leg_pose, hip_bob

# Ink, occlusion, shadow, textile, light, glint, disruptive cloth, webbing,
# hardware, reflected metal, glass edge, glass, glass reflection, sleeve badge.
COLORS = {
    'BrokenBanner': '17151a 2a2527 4a3e3c 66534a 99795e edc898 363237 393134 806146 a69884 9e4818 f4a82c fff1a4 b54130',
    'US':      '12151a 29252a 66513e ab845a e1b77a ffe4ad 856847 514438 907151 a8ac9e 99451e f69936 fff4b3 ebd7ae',
    'Russia':  '10151a 242a27 3e4d32 687846 9cab68 cbd590 4c5937 36402e 858457 9b9d80 713329 e96136 ffe194 d6543c',
    'Europe':  '10151e 232a38 40495c 646f83 97a4ba dce5e6 515665 333e4c 79869a a4afbf 236582 5dd2eb d9ffff e0e7eb',
    'Pacific': '111619 292b22 615c43 a6966f e0ce9f fff1c4 4e5833 484b31 978358 b3b89c 206053 62c7a4 e0ffe5 e2402e',
}
PALETTE = {k: {**dict(zip('#odblhcwsmgvr!', ('#'+c for c in row.split()))),
               'f':'#dc9c6c','F':'#ffcb8b','n':'#9e5d44','u':'#784638','t':'#444949',
               'k':'#222933','a':'#f5bc4c','z':'#6e8290','q':'#8c3d32','x':'#d9d7bf',
               'P':'#fff5dd','G':'#4b5632','K':'#383c26','T':'#b9ab89','U':'#e0cba2'}
           for k,row in COLORS.items()}
INK='#11161c'
# Hand-pixelled silhouettes. The extra space at the front of a helm is
# deliberate: it makes the direction legible even with the rifle lowered.
HEADS={
'US': """
......########
....##hhllllbb##
...#lllhbbbsccbl#
..#lhbbccbbbbowb##
..#lcbblbbbb#hmmm#
.#sbbddccccc#dww##
.#oowwoooooooo#ll##
.#bd##md#kkkkkkk###
.#ds#lsb#zrPPvvgv#
..##sbdb#oggggggo#
...#dwwo#fnnffFF#
....##o#bnffnffFF#
.....##dw#fnunnn#
.....#blbowufffn#
....#slbcdw#nuu#
....#ccdddbo###
""",
'Russia': """
.....##...####
....#lh###lllc###
...#lbbcclcccbbcl#
..#bcclbwwblblbcb#
.##lwblbcblbwcbccd#
.#dlcwwblcwbblccbd#
.#bcccbdccccccddww#
.#wmwoooowwwwwwo###
.#dd#lbc##nooffFn#
.#wc#bdo#nuFF#uu#
.#cwwdo##wbnnffFn#
..#dwo#lbdwcbbwwd#
...##dwbccddwlcd#
....#wdbcdddobwd#
...#ddwwccbbbbd#
..#clbcddddww##
""",
'Europe': """
......#######..##
....##hhlllbl##ms#
...#hlbblccblkom#
..#lbccbbblbb#kw#
.##cbblldcbbb#zz##
.#mlbbccddddd#tml#
.#cdooooowwwwoww###
.#kk##zz#kkkkkkkk#
.#bl#bmw#grPPvvvg#
.#dd#wdw#gggvvggo#
..#okmw#ffnunnFF#
...##o#bnffnuffn#
....#wdobn#nnnn##
....#ccw##ozztto#
....#bdcddkoww##
....#cwwooo###
""",
'Pacific': """
.....########
...##hhllUllc###
..#hUlTGGGcllllb#
..#llTcllUbbUllc#
.#TGGclTbllTKK#mm#
.#blbbdddGGbbl#oo#
.#ooowwwooooooobll##
.#b#ztt#b##k########
.#c#ttt#d#frn##nf#
.#d#bow#o#fnF#uFn#
..##mwo#bwnfFFnff#
....##wGllcdccddo#
....#cbbGdKwbblb#
....#cdddbGcwwdd#
...#llGcbKlbcbd#
...#ccddbGddd##
""",
}
HELMETS={
'US': """
.....##########
...##hllllllbbb##
..#hlbblccblbblbs#
.#llbcblbllbbcwbb#
.#lbbccdddbbb#ttm#
.#blsbbbboooowkkw##
.##owoo##lllhllllb#
#lb##blb###########
#dbc#bsb#grPPPvvvg#
#bdw#bbb#gvvvvavgg#
#dwk#so##oggggggwo#
.##ooblb#owwwwww##
...#wdbbb#mbbdwdw#
...#bdcbdo#kzkzkk#
...#llbwdwo##tto#
..#bccdwwdwbo###
""",
'Russia': """
......#######
....##llllllb###
...#hlbblcccblbb#
..#hlcclbccclbcbd#
..#bbbcbbccblbcdw#
.##lbbddddddddddw##
.#wcwwooooooooowwd#
.#cdw#z#hhlllllllb#
#bbdd#k#bbooooooob#
#ccwd#w#dd#rvvvg#w#
#bbwo#b#cbwooooocc#
#wwk#db#bccbllbdd#
.###wcc#dbbcbbccw#
...#dwb#sdddwdwdw#
..#bcbw#wwwowowo#
..#ccwww########
""",
'Europe': """
......##########
....##hhhlbbbblb#
...#hlbclldccbbbd#
..#lbccbbcllbb#oz##
.##bblbbdwwwww#ztk#
.#mlbb##hhllblbooo#
.#oww#ko###########
#bbod#z#gvvrPPPvvv#
#lldd#k#ggvvvvrvvg#
#cbwo##koogggggggo#
.#dokwlbo##oowwo##
..###wdbbd#zttmtk#
....#blcbwo#kkzkk#
...#dbbbwok#m#k#m#
...#lbccdoow#tzt#
..#cbddwwwdoo###
""",
'Pacific': """
.....###########
...##hlllUGGGlll#
..#hUllGTbblclblb#
..#llbTGlTllbb#zm#
.##cclllbblGcd#tt#
.#bllTGbbddwwo#kw##
.#Gdwooo#hlllTlllb#
.#ob##tb#oo########
#lc#ztko#grPPvvvvg#
#cb#kkbo#gggvvvvg#
#dc#tmbb#oooooggo#
.##okwbG#lbbccccb#
...#dlTGG#wddwdw#
...#llbcbw#tmtmt#
..#bGGdddwo#ttk#
..#ddwwwcld#### 
""",
}
# Charcoal steel with the split red band and amber, recessed eyepieces.
HEADS['BrokenBanner']="""
......#######
....##hllbqq!##
...#lsbbcdq!h!q#
..#lbcccdodq!!q#
..#bcccoodcqq!!q#
.#dooodmcocdqq!q#
.#cc#wcoodcdddqq#
.#od#mdslllllllll##
#dso#o#############
##c#sds##gvPrgvrg#
.#o#dmc#ogvvg#vgg#
..#doooo#########
...#w#dccccdddoo#
....#coowwdccco#
.....#coocccoo#
......#wcwoo##
.......#####
"""
HELMETS['BrokenBanner']="""
.....########
...##llslbqq!##
..#hbdbcdbq!!!q#
.#lbccwccddq!hq#
.#bcccocodcq!!q#
#dcoooodcoccq!q#
#cwo#bmsbbsslllsh#
#oo#od#############
#cs#ms#dddddddsb#
#dc#dm#d#grvvvg##
#co#oo#coo#####d#
.##wwd#ccdbbcdo#
..#coo#d#cc#ddo#
...#cwo#dbdo#md#
....#wco#oooow#
.....#dwo#cco#
......#######
"""
STAMPS={}
for heavy,bank in ((False,HEADS),(True,HELMETS)):
    for faction,art in bank.items():
        p=PALETTE[faction]
        STAMPS[faction,heavy]=[(x-10,y-8,key,p[key]) for y,row in enumerate(art.strip().splitlines())
                                for x,key in enumerate(row) if key not in '. ']


def box(d,x,y,w,h,col,edge=None):
    x,y=round(x),round(y)
    d.rectangle((x,y,x+w-1,y+h-1),fill=col,outline=edge)


def path(d,pts,col,width=1):
    d.line([(round(x),round(y)) for x,y in pts],fill=col,width=width,joint='curve')


def shape(d,pts,col,edge=INK):
    d.polygon([(round(x),round(y)) for x,y in pts],fill=col,outline=edge)


def head(d,center,faction,heavy,dim=False,tilt=0):
    # Shear in integral steps preserves the pixel clusters on the face.
    x,y=center
    for dx,dy,k,color in STAMPS[faction,heavy]:
        if dim and k in 'grvP':color='#35424a' if k=='r' else '#1a262b'
        if dim and k=='F' and dy==1:color='#8a5940'
        d.point((round(x)+dx-round(dy*tilt),round(y)+dy+round((dx-round(dy*tilt))*tilt)),fill=color)


def badge(d,x,y,faction,p):
    if faction=='BrokenBanner':
        box(d,x-1,y-1,7,6,'#842f28',INK)
        box(d,x,y,5,4,p['!'])
        path(d,[(x,y+2),(x+2,y)],p['P'])
        path(d,[(x+2,y+3),(x+4,y+1)],p['P'])
    elif faction=='US':
        box(d,x,y,5,4,'#d8bf92',INK);box(d,x+1,y+1,2,1,'#4e5e74')
        box(d,x+1,y+2,3,1,'#9a5041')
    elif faction=='Russia':
        box(d,x,y,5,3,'#d2d4c6');box(d,x,y+1,5,1,'#526d91');box(d,x,y+2,5,1,'#ac4d42')
    elif faction=='Europe':
        box(d,x,y,5,5,p['o']);box(d,x+2,y,1,5,p['h']);box(d,x,y+2,5,1,p['h'])
    else:
        box(d,x,y,6,4,'#922e27');box(d,x,y,5,3,p['!']);box(d,x+1,y+1,2,1,p['a'])


def plate(d,x,y,w,h,p,base='b',light='l',shade='d'):
    x,y=round(x),round(y)
    shape(d,[(x+1,y),(x+w-2,y),(x+w-1,y+1),(x+w-1,y+h-2),(x+w-2,y+h-1),
             (x+1,y+h-1),(x,y+h-2),(x,y+1)],p[base])
    box(d,x+1,y+1,w-2,1,p[light]);box(d,x+w-2,y+2,1,h-3,p[shade]);box(d,x+1,y+h-2,w-2,1,p[shade])


def limb(d,a,b,p,w=5,far=False,hard=False):
    x1,y1=a;x2,y2=b
    dx,dy=x2-x1,y2-y1
    dist=max(1,hypot(dx,dy));nx,ny=dy/dist,-dx/dist
    # Wide cloth tubes are closed at each joint, with light on the leading edge.
    path(d,[a,b],INK,w+2)
    for x,y in (a,b):
        r=w*.5
        d.ellipse((round(x-r),round(y-r),round(x+r),round(y+r)),fill=INK)
    path(d,[a,b],p['d' if far else 'b'],w)
    if dist<2:return
    def point(f,r=0):return x1+f*dx+nx*r,y1+f*dy+ny*r
    path(d,[point(.15,1),point(.79,1)],p['b' if far else 'l'])
    path(d,[point(.26,-1),point(.78,-1)],p['w' if far else 'd'],2)
    path(d,[point(.40),point(.64)],p['o' if far else 'c'],2)
    if hard:
        path(d,[point(.12,2),point(.66,2)],p['b' if far else 'h'])
        path(d,[point(.64,2),point(.64,-2)],p['o'])


def boot(d,ankle,p,pitch=0,sign=1,far=False):
    ax,ay=ankle
    def at(x,y):
        return (ax+sign*(x*cos(pitch)-y*sin(pitch)),min(GROUND,ay+x*sin(pitch)+y*cos(pitch)))
    shape(d,[at(-3,-2),at(1,-2),at(3,0),at(5,0),at(6,1),at(6,3),at(-3,3)],p['o'] if far else '#373737')
    path(d,[at(-2,-1),at(1,-1),at(3,1),at(5,1)],p['d' if far else 's'])
    path(d,[at(-2,2),at(5,2)],'#1b2024')
    if not far: path(d,[at(-1,0),at(1,0)],p['m'])


def legs(d,hip,faction,heavy,anim,index,direction=1):
    p=PALETTE[faction];x,y=hip
    for far in (True,False):
        if anim in TRAVEL:
            root,knee,ankle,pitch=leg_pose(hip,anim,index,far)
            if direction<0:root,knee,ankle=((2*x-a,b) for a,b in (root,knee,ankle))
        else:
            root=(x+(-2 if far else 2),y)
            if anim=='crouch':
                knee,ankle=((x-8,54),(x-14,55)) if far else ((x+10,46),(x+9,55))
            elif anim=='ride':
                knee,ankle=(x+(7 if far else 10),46),(x+(5 if far else 11),55)
            else:
                knee,ankle=((x-3,49),(x-7,55)) if far else ((x+7,48),(x+5,55))
            pitch=0
        limb(d,root,knee,p,7 if heavy else 6,far,heavy)
        limb(d,knee,ankle,p,6 if heavy else 5,far,heavy)
        kx,ky=knee
        if not far:
            if heavy:
                plate(d,(root[0]+kx)/2-4,(y+ky)/2-4,8,7,p,'c')
            else:
                box(d,(root[0]+kx)/2-3,y+1,4,3,p['c'],p['w'])
        w=8 if heavy else 6
        plate(d,kx-w//2,ky-3,w,6,p,'d' if far else 's','b' if far else 'l','w')
        if heavy and not far:box(d,kx-1,ky-1,3,1,p['h'])
        boot(d,ankle,p,pitch,direction,far)

def pack(d,x,y,faction,heavy,p,fuel=False):
    """Radio, rolled shelter, sealed supply case or twin field pouches."""
    x,y=round(x),round(y)
    w=10 if heavy else 8
    h=17 if heavy else 14
    if fuel:
        # Red cylinder with a brass valve, two retaining straps and a dark return hose.
        path(d,[(x+4,y-3),(x-1,y-3),(x-4,y+1),(x-4,y+12),(x+4,y+16)],INK,2)
        box(d,x+2,y-6,4,5,p['m'],INK)
        box(d,x+1,y-6,6,2,'#f0bd71',INK)
        shape(d,[(x-1,y),(x+2,y-3),(x+6,y-3),(x+9,y),(x+9,y+14),
                 (x+7,y+17),(x+1,y+17),(x-1,y+14)],'#792f26')
        box(d,x+1,y-1,4,16,'#b94931');box(d,x+1,y,2,14,'#e07245')
        for yy in (y+1,y+11):
            box(d,x-2,yy,12,4,p['d'],INK);box(d,x,yy+1,6,1,p['m'])
        box(d,x+2,y+6,3,3,'#ffd079');box(d,x+3,y+5,1,2,'#f6e9b1')
        return
    if faction in ('US','Europe'):
        path(d,[(x+2,y+2),(x+1,y-6),(x,y-8)],INK,2)
        box(d,x+1,y-4,1,4,p['m'])
    plate(d,x,y,w,h,p,'d','l','w')
    if faction=='BrokenBanner':
        plate(d,x-1,y-1,w+1,7,p,'s','l','b')
        box(d,x+2,y,2,h-1,p['o']);box(d,x+2,y+2,2,2,p['m'])
        plate(d,x-1,y+7,w+1,7,p,'b','s','w')
        box(d,x+2,y+9,2,2,p['l']);box(d,x+w-3,y+6,2,5,p['o'])
    elif faction=='US':
        plate(d,x-1,y+4,w,8,p,'s')
        box(d,x+1,y+6,w-4,2,p['b']);box(d,x+2,y+5,1,5,p['w'])
        box(d,x+2,y+6,1,1,p['h']);box(d,x+1,y+1,4,2,p['o'])
        box(d,x+2,y+1,2,1,'#90c2be')
    elif faction=='Russia':
        for j in (0,6):
            plate(d,x-1,y+j,w+2,6,p,'c','b','w')
            box(d,x+1,y+j,2,6,p['w']);box(d,x+2,y+j+1,1,2,p['s'])
        box(d,x+5,y+8,2,2,p['l'])
    elif faction=='Europe':
        box(d,x+1,y+2,2,h-5,p['c'])
        box(d,x+2,y+2,1,h-6,p['l'])
        for j in (3,5,7):box(d,x+4,y+j,w-5,1,p['o'])
        box(d,x+4,y+10,2,1,p['v'])
    else:
        box(d,x+1,y+3,3,3,p['G']);box(d,x+3,y+2,3,2,p['G'])
        plate(d,x-1,y+6,w,7,p,'b','h','w')
        box(d,x,y+9,w-2,1,p['c']);box(d,x+1,y+8,2,3,p['w'])
        box(d,x+1,y+8,2,1,p['l'])
    if heavy:
        box(d,x+1,y+13,w-2,2,p['o']);box(d,x+2,y+13,w-5,1,p['m'])
        for i in range(2):
            box(d,x+w-4+i*3,y-3,4,6,p['c'],INK)
            box(d,x+w-3+i*3,y-2,2,1,p['l'])


def mantle(d,x,y,faction,heavy,p,show_patch=True):
    """A close-fitting upper arm with a cloth patch or a separate ballistic plate."""
    w=11 if heavy else 9;h=11 if heavy else 9
    shape(d,[(x+1,y),(x+w-3,y),(x+w-1,y+3),(x+w-2,y+h-1),
             (x+2,y+h-1),(x,y+h-3),(x,y+3)],p['b'])
    path(d,[(x+1,y+3),(x+2,y+1),(x+w-4,y+1),(x+w-2,y+3)],p['l'])
    box(d,x+2,y+1,3,1,p['h']);box(d,x+1,y+4,2,h-6,p['c'])
    box(d,x+w-3,y+4,1,h-5,p['w'])
    if faction=='BrokenBanner':
        path(d,[(x+1,y+4),(x+3,y+1),(x+w-4,y+1),(x+w-2,y+4)],'#be5542',2)
        box(d,x+3,y+1,3,1,'#f1926b')
        if heavy:
            box(d,x+w-3,y+5,1,2,p['m']);box(d,x+1,y+7,1,1,p['h'])
    if show_patch:badge(d,x+2,y+3,faction,p)
    if heavy:
        path(d,[(x+2,y+h-3),(x+w-3,y+h-3)],p['d'])
        box(d,x+2,y+h-2,5,1,p['s'])


# The uniform has a raised shoulder and neck guard. Keep the helmet,
# pack, lower chest, weapon pivot and ground anchors in place.
COLLAR_LIFT=2


def carrier(d,hip,shoulder,faction,heavy,lift=0,fuel=False):
    p=PALETTE[faction]
    x,y=map(round,shoulder);a,b=map(round,hip)
    pack(d,x-(18 if heavy else 15),y-(1 if heavy else 0),faction,heavy,p,fuel)
    half=10 if heavy else 8
    shape(d,[(x-half,y+1),(x-5,y-4),(x+3,y-4),(x+half,y+1),
             (a+half,b),(a+5,b+2),(a-half,b+1)],p['c'])
    # Stand collar and sling run underneath the chin, no open neck seam.
    plate(d,x-6,y-7,12,9,p,'d','b','w')
    path(d,[(x-6,y-4),(x+1,y-2),(x+5,y-4)],p['c'],2)
    path(d,[(x-6,y-2),(x+3,y),(x+5,y-2)],p['l'])
    shape(d,[(x+1,y),(x+half-1,y),(x+half+1,y+6),(a+half,b-1),(a-4,b-1),(x-5,y+4)],p['s'],p['o'])
    path(d,[(x-1,y+1),(x+6,y+1),(x+7,y+4)],p['l'])
    for k in (3,5,7):
        box(d,x-2,y+k,10,1,p['d']);box(d,x,y+k,3,1,p['b'])
    if heavy:
        plate(d,x-3,y,14,11,p,'b','h','w')
        path(d,[(x-1,y+2),(x+2,y+6),(x+8,y+6)],p['c'],2)
        path(d,[(x+1,y+3),(x+7,y+3)],p['o'])
        box(d,x+3,y+4,4,1,p['l']);box(d,x+8,y+2,1,2,p['m'])
    # Webbing, buckled belt, ammunition pouches with individual lid catches.
    path(d,[(x-4,y+1),(a+1,b-3)],p['w'],3)
    path(d,[(x-4,y+1),(a,b-4)],p['l'])
    box(d,a-half,b-2,half*2+2,5,p['o'],INK)
    for i,k in enumerate((-7,-2,3,8) if heavy else (-6,-1,4)):
        base=a+k
        plate(d,base,b-6+(i%2),6,8,p,'d' if i%2 else 's','l','w')
        box(d,base+1,b-4+(i%2),4,1,p['w']);box(d,base+3,b-3+(i%2),1,1,p['h'])
    if heavy:
        plate(d,a-10,b-2,7,6,p,'c','l','w')
        box(d,x+9,y+6,2,3,p['o']);box(d,x+9,y+6,2,1,p['v'])
    if faction=='BrokenBanner':
        path(d,[(x-2,y-2),(x+4,y+2),(x+8,y)],p['o'],3)
        path(d,[(x-1,y-2),(x+5,y+1)],'#695651')
        for i in range(3):
            plate(d,a-2+i*4,b-8,5,6,p,'s','l','w')
            box(d,a+i*4,b-6,1,1,p['h'])
    if faction=='Pacific':
        box(d,a+1,b-1,2,2,p['G']);box(d,a+5,b-3,2,1,p['G'])
    if lift:
        # Taper the padded yoke up under the jaw without widening the vest.
        path(d,[(x-9,y),(x-6,y-2-lift),(x+2,y-1-lift),(x+5,y-2-lift)],p['w'],3)
        path(d,[(x-7,y-1-lift),(x-2,y-2-lift),(x+2,y-1-lift),(x+5,y-2-lift)],p['l'])
    mantle(d,x-(10 if heavy else 8),y-1-lift,faction,heavy,p)


def glove(d,x,y,p,far=False):
    box(d,x-2,y-2,5,5,p['o'],INK)
    box(d,x-1,y-1,3,2,p['w' if far else 's'])
    box(d,x-1,y-1,2,1,p['b' if far else 'l'])
    box(d,x+2,y,1,2,p['w'])


def rifle_arms(d,faction,hand,recoil):
    # (30,35) is the weapon pivot. The shoulder touches the carrier even at
    # elevated aim, the near elbow stays below the rifle and follows recoil.
    p=PALETTE[faction]
    limb(d,(26,32-COLLAR_LIFT),(29+recoil,39),p,5)
    limb(d,(29+recoil,39),(38+recoil,38),p,4)
    mantle(d,21,28-COLLAR_LIFT,faction,False,p)
    plate(d,26+recoil,36,6,6,p,'c','s','w')
    box(d,33+recoil,37,2,5,p['o']);box(d,33+recoil,38,2,1,p['m'])
    glove(d,39+recoil,39,p)
    if hand:glove(d,*hand,p,True)
    else:
        box(d,48+recoil,37,4,3,p['o'],INK)
        box(d,48+recoil,37,3,1,p['b'])


def upper_body(d,faction,heavy,anim,index,fuel=False):
    moving=anim in TRAVEL
    phase=index/8*tau
    bob=hip_bob(anim,index) if moving else round(sin(phase)*.63) if anim=='idle' else 0
    lean=2 if anim=='run' else 1 if anim in ('walk','fire','heal') else 0
    depth=7 if anim=='crouch' else 0
    hip=(28+(1 if anim=='run' else 0),43+bob+depth)
    shoulder=(29+lean,29+bob+depth)
    carrier(d,hip,shoulder,faction,heavy,0 if heavy else COLLAR_LIFT,fuel)
    # Keep the helmet crown on the original standing sight line.
    head(d,(shoulder[0]-1,shoulder[1]-head_rise(faction,heavy)),faction,heavy)
    return shoulder


def head_rise(faction,heavy):
    return 10 if heavy else 12 if faction in ('US','Europe') else 11


def draw_standing(d,faction,heavy,anim,index,turn,fuel=False):
    bob=hip_bob(anim,index) if anim in TRAVEL else round(sin(index/8*tau)*.63) if anim=='idle' else 0
    hip=(28+(1 if anim=='run' else 0),43+bob+(7 if anim=='crouch' else 0))
    legs(d,hip,faction,heavy,anim,index,-1 if turn else 1)
    return upper_body(d,faction,heavy,anim,index,fuel)

# Falling is articulated at the hip, shoulder, neck, elbow and both knees.
# Each key: hip x/y, shoulder x/y, head x/y, lead knee, boot, far knee, boot.
FALL = (
    (28,43,29,29,30,20, 35,48,33,55, 25,49,21,55),
    (26,45,28,30,31,21, 35,49,33,55, 26,50,21,55),
    (25,48,31,34,35,25, 34,51,33,55, 25,53,19,55),
    (25,50,34,38,40,31, 32,54,25,55, 23,55,15,55),
    (25,51,37,42,45,36, 28,55,20,55, 17,54, 9,54),
    (26,52,40,46,49,42, 20,55,11,55, 16,52, 7,52),
    (26,52,40,47,49,43, 17,55, 7,55, 15,52, 6,52),
    (26,52,40,46,49,41, 16,55, 6,55, 15,52, 6,52),
)
# Recovering takes a different path. Plant the near palm, tuck the opposite
# knee, put one boot forward and take the medic's hand before standing.
RISE = (
    (26,52,40,46,49,41, 16,55, 6,55, 15,52, 6,52),
    (26,51,39,44,48,39, 19,54, 9,55, 16,52, 7,53),
    (26,48,38,41,46,35, 27,53,15,55, 18,54, 9,54),
    (25,46,36,38,43,31, 34,49,29,55, 21,54,12,55),
    (25,47,32,35,37,27, 36,46,36,55, 23,55,14,55),
    (27,45,30,32,33,23, 36,46,35,55, 23,53,17,55),
    (28,43,29,29,30,20, 35,48,33,55, 25,49,21,55),
)
CASUALTY_FRAMES={'fall':10,'crawl':16,'proneDeath':10,'rise':14}


def mix_keys(rows,f):
    s=min(1,max(f,0))*(len(rows)-1);i=min(len(rows)-2,int(s));s-=i
    return [round(a+(b-a)*s) for a,b in zip(rows[i],rows[i+1])]


def on_ground(d,faction,heavy,anim,i,count,fuel=False):
    p=PALETTE[faction]
    t=i/max(count-1,1)
    dead=anim in ('proneDeath','death')
    rising=anim=='rise'
    drop=1-t if rising else min(1,i/9) if anim in ('death','fall') else 1
    settle=max(0,(i-9)/6) if anim=='death' else t if anim=='proneDeath' else 0
    crawl=anim=='crawl'
    cycle=tau*i/count
    breath=round(sin(cycle)*1.05) if anim=='wounded' else 0
    sway=round(sin(2*cycle)*.8) if crawl else 0
    if drop==0:
        draw_standing(d,faction,heavy,'idle',0,False,fuel)
        limb(d,(25,32),(27,39),p,6)
        limb(d,(27,39),(35,38),p,4)
        glove(d,36,38,p)
        return
    ax,ay,sx,sy,hx,hy,kx,ky,bx,by,fx,fy,tx,ty=mix_keys(RISE,t) if rising else mix_keys(FALL,drop)
    up=max(0,1-3*drop)
    hx-=round(2*up);hy-=round((head_rise(faction,heavy)-9)*up)
    if crawl:
        # Alternate the leg drawn into the flank with the reaching forearm.
        tuck=round(5*(1+sin(cycle))*.5);other=5-tuck
        kx+=tuck;ky-=round(tuck*.7);bx+=2*tuck;by-=round(tuck*.4)
        fx+=other;fy-=round(other*.7);tx+=2*other;ty-=round(other*.4)
        ax+=sway;hx+=round(cos(cycle));sx+=sway
    sy+=breath+sway+round(4*settle)
    hy+=breath+sway+round(8*settle)
    if settle>.8:hy=49
    hip,shoulder=(ax,ay),(sx,sy)
    # Heel and toe flatten onto the ground as the thighs extend.
    for far,knee,ankle in [(True,(fx,fy),(tx,ty)),(False,(kx,ky),(bx,by))]:
        limb(d,hip,knee,p,7 if heavy else 6,far,heavy)
        limb(d,knee,ankle,p,6 if heavy else 4,far,heavy)
        if drop>.43 and not (rising and not far and t>.35):
            x,y=ankle
            shape(d,[(x-3,y-3),(x+2,y-2),(x+3,y+1),(x+2,y+3),(x-4,y+3),(x-4,y+1),(x-3,y)],p['o'])
            box(d,x-2,y-1,4,2,p['d' if far else 's']);box(d,x-3,y+1,2,1,p['m'])
        else:boot(d,ankle,p,far=far)
        plate(d,knee[0]-3,knee[1]-3,7,6,p,'d' if far else 's','b' if far else 'l','w')
    # Two arms go down before the chest. The grounded forearm stays below
    # the chin, even on the last breath and at maximum extension.
    if rising:
        elbow=tuple(mix_keys([(38,55),(40,49),(38,45),(35,42),(27,39)],t))
        front=tuple(mix_keys([(49,55),(44,55),(44,55),(43,47),(36,38)],t))
        back=tuple(mix_keys([(57,54),(57,47),(54,40),(49,33),(40,38)],t))
    elif crawl:
        reach=(1+cos(cycle))*.5
        front=(round(48+(10 if heavy else 11)*reach),55-round(3*max(0,-sin(cycle))))
        elbow=(round(38+8*reach),55-round(3*max(0,-sin(cycle))))
        back=(round(58-9*reach),54-round(3*max(0,sin(cycle))))
    else:
        elbow=tuple(mix_keys([(24,38),(29,49),(39,55),(38,55)],drop))
        front=tuple(mix_keys([(35,39),(41,48),(51,55),(49,55)],drop))
        back=tuple(mix_keys([(40,38),(46,48),(56,53),(57,54)],drop))
        if dead:
            front=(front[0]-round(settle*6),front[1]+round(settle))
            back=(back[0]+round(settle*2),back[1]+round(settle))
            elbow=(elbow[0]-round(settle*4),elbow[1])
        elif anim=='wounded':
            front=(front[0]+round(cos(cycle)*1.5),55)
    limb(d,(sx+4,sy),(sx+8,min(sy+8,54)),p,5,True)
    limb(d,(sx+8,min(sy+8,54)),back,p,4,True);glove(d,*back,p,True)
    if drop<(.45 if rising else .29):
        carrier(d,hip,shoulder,faction,heavy,fuel=fuel)
    else:
        # Rotate the actual carrier and its webbing with the spine.
        ll=max(1,hypot(sx-ax,sy-ay));u=(sx-ax)/ll;v=(sy-ay)/ll
        def at(x,y):return ax+x*u-y*v,ay+x*v+y*u
        def patch(x,y,w,h,c,e=INK):
            shape(d,[at(x,y),at(x+w,y),at(x+w,y+h),at(x,y+h)],p[c],e)
        patch(-3,-6,ll+5,12,'c');patch(0,-4,ll,9,'b')
        patch(1,-(12 if heavy else 10),ll-1,7,'d')
        if fuel:
            shape(d,[at(-1,-13),at(ll+2,-13),at(ll+2,-6),at(-1,-6)],'#ad412c')
            path(d,[at(0,-12),at(ll,-12)],'#e57a50')
        path(d,[at(2,-(11 if heavy else 9)),at(ll-1,-(11 if heavy else 9))],p['l'])
        for xx in (3,8):
            patch(xx,-9,3,5,'s');path(d,[at(xx+1,-8),at(xx+1,-6)],p['l'])
        if heavy:
            patch(0,-5,9,8,'s');path(d,[at(1,-4),at(7,-4)],p['h'])
            path(d,[at(2,1),at(7,1)],p['c'],2)
        else:
            for xx in (1,5):
                patch(xx,-4,4,6,'s');path(d,[at(xx+1,-3),at(xx+2,-3)],p['l'])
        if faction=='Pacific':patch(6,-6,3,2,'G',None)
        elif faction=='Europe':path(d,[at(5,-7),at(6,-7)],p['v'])
        elif faction=='Russia':path(d,[at(2,-8),at(4,-8)],p['c'],2)
        patch(-3,-6,3,11,'w');patch(-3,-3,3,3,'s')
    limb(d,shoulder,(hx-3,hy+3),p,8,False,heavy)
    head(d,(hx,hy),faction,heavy,settle>.42,round((drop*.16+settle*.13)*10)/10)
    limb(d,(sx-2,sy+1),elbow,p,6 if heavy else 5,False,heavy)
    limb(d,elbow,front,p,5 if heavy else 4)
    plate(d,elbow[0]-3,elbow[1]-2,6,5,p,'c')
    glove(d,*front,p)
    mantle(d,sx-(8 if heavy else 7),sy-(4 if heavy else 3),faction,heavy,p)

def draw_field(im,faction,weapon,anim,index,count,body_only,heavy,collision_only,turn,weapon_image,draw_arms):
    d=ImageDraw.Draw(im)
    fuel=heavy and faction=='BrokenBanner' and weapon=='HeavyFlamethrower'
    if anim in ('wounded','death') or anim in CASUALTY_FRAMES:
        on_ground(d,faction,heavy,anim,index,count,fuel)
        return im
    if anim in ('heal','bandage','rescue'):
        treatment(d,faction,heavy,anim=='rescue',index/(count-1),collision_only,fuel)
        return im
    if anim.startswith('stride'):
        gait='run' if anim.startswith('strideRun') else 'walk'
        legs(d,(28,43+hip_bob(gait,index)),faction,heavy,gait,index,-1 if anim.endswith('Turn') else 1)
        return im
    if anim=='grenade' or anim in TOSS_FRAMES:
        throw_pose(d,faction,heavy,round(index*(len(THROW_PATH)-1)/(count-1)),collision_only,anim=='tossMove',fuel)
        return im
    sx,sy=draw_standing(d,faction,heavy,anim,index,turn,fuel)
    p=PALETTE[faction]
    t=index/max(1,count-1)
    if anim=='melee':
        keys=[(23,37,30,37),(18,30,17,22),(26,25,31,17),(36,27,45,25),(39,34,48,40),(31,38,39,41)]
        ex,ey,gx,gy=mix_keys(keys,t);elbow=(ex,ey);hand=(gx,gy)
        limb(d,(sx+4,sy+2),(sx+10,sy+10),p,5,True)
        glove(d,sx+11,sy+10,p,True)
        if not collision_only:
            angle=(t-.47)*pi*.74
            end=(gx+round(cos(angle)*14),gy+round(sin(angle)*14))
            path(d,[hand,end],INK,5);path(d,[hand,end],'#b5bfc1',2)
    elif anim=='victory':
        elbow=(sx+2,sy-5);hand=(sx+10,sy-10+round(sin(t*tau)*2))
        if not collision_only and not heavy:
            gun=weapon_image(weapon).rotate(45 if weapon=='PK' else 75,resample=Image.Resampling.NEAREST,expand=True)
            im.alpha_composite(gun,(22 if weapon=='PK' else 29,0))
        else:
            limb(d,(sx+5,sy),(sx+12,sy-6),p,6,True)
    elif body_only:
        return im
    elif weapon=='Blade':
        elbow=(sx-3,sy+10);hand=(sx+7,sy+9)
        if not collision_only:im.alpha_composite(weapon_image(weapon),(sx,sy+2))
    else:
        arm_anim=anim if anim in ('reload','fire') else 'idle'
        arm_index=index if arm_anim==anim else 0
        arms=draw_arms(faction,weapon,arm_anim,arm_index,24 if arm_anim=='reload' else 8,collision_only)
        im.alpha_composite(arms,(2,7 if anim=='crouch' else 0))
        return im
    limb(d,(sx-5,sy+1),elbow,p,6,False,heavy)
    limb(d,elbow,hand,p,5,False,heavy)
    glove(d,*hand,p)
    return im


def banner_runner(anim,index,count):
    """Unarmed sprint. Both arms pump opposite the stride, including at low zoom."""
    im=Image.new('RGBA',(64,64))
    d=ImageDraw.Draw(im)
    faction='BrokenBanner'
    p={**PALETTE[faction],'b':'#b49072','d':'#6c5345','l':'#e3b999','s':'#a88060'}
    if anim=='death':
        on_ground(d,faction,False,anim,index,count)
        return im
    run=anim in TRAVEL
    cycle=index/count*tau
    bob=hip_bob(anim,index) if run else round(.7*sin(cycle))
    hip=(28,43+bob)
    sx,sy=(35 if run else 30),28+bob
    legs(d,hip,faction,False,anim,index)
    def arm(far):
        a=cos(cycle)*(1 if far else -1) if run else (.36 if far else -.16)
        shoulder=(sx+(3 if far else -4),sy+1)
        elbow=(shoulder[0]+round(11*a)-2,sy+10-round(4*a*a))
        hand=(elbow[0]+round(6-a*2),elbow[1]-round(7*a)-2)
        limb(d,shoulder,elbow,PALETTE[faction],6,far)
        limb(d,elbow,hand,PALETTE[faction],5,far)
        glove(d,*hand,p,far)
        if not far:badge(d,shoulder[0]-2,shoulder[1]-1,faction,p)
    arm(True)
    shape(d,[(sx-7,sy-5),(sx+6,sy-3),(sx+7,sy+7),(34,45+bob),(20,43+bob),(sx-11,sy+1)],'#a4392a')
    path(d,[(sx-9,sy+1),(sx-7,sy-4),(sx+5,sy-2)],'#f07447',2)
    for x in (23,29,35):
        box(d,x,36+bob,6,6,'#6e2a26',INK);box(d,x+1,37+bob,4,2,p['!'])
    path(d,[(sx-9,sy),(sx-2,sy+8),(sx+4,sy+7)],p['o'],2)
    box(d,sx+2,sy+5,3,2,p['a'])
    shape(d,[(sx-6,sy-6),(sx-2,sy-14),(sx+5,sy-16),(sx+10,sy-13),
             (sx+12,sy-7),(sx+8,sy),(sx+3,sy+1)],'#373137')
    path(d,[(sx-5,sy-6),(sx-1,sy-13),(sx+5,sy-15)],p['l'])
    path(d,[(sx+4,sy-15),(sx+9,sy-12),(sx+11,sy-7)],p['!'],2)
    shape(d,[(sx+3,sy-8),(sx+11,sy-9),(sx+9,sy-3),(sx+1,sy-3)],p['o'])
    box(d,sx+4,sy-7,6,2,p['v']);box(d,sx+5,sy-7,2,1,p['r'])
    path(d,[(sx+1,sy-4),(sx+7,sy-2)],p['b'])
    arm(False)
    return im


HEAVY_WEAPONS=('Gatling','HeavyRPG','HeavyFlamethrower')


def heavy_arms(faction,weapon,anim,index,count):
    """Gloves wrap the individual grips, not the barrel or the muzzle."""
    im=Image.new('RGBA',(64,64))
    d=ImageDraw.Draw(im);p=PALETTE[faction]
    t=index/max(1,count-1)
    recoil=round(sin(t*pi)) if anim=='fire' else 0
    hand={'Gatling':(27,35),'HeavyRPG':(27,43),'HeavyFlamethrower':(29,41)}[weapon]
    other={'Gatling':(38,41),'HeavyRPG':(48,42),'HeavyFlamethrower':(46,41)}[weapon]
    if anim=='reload':
        # Free the support hand while the feeding hand reaches for ammunition.
        hx,hy=other
        other=tuple(mix_keys([other,(hx-5,45),(27,50),(hx-2,44),(hx-4,34),other],t))
    elbow=(18-recoil,41+int(weapon=='HeavyRPG'))
    limb(d,(18,28),elbow,p,7,False,True)
    limb(d,elbow,(hand[0]-recoil,hand[1]),p,6,False,True)
    mantle(d,12,24,faction,True,p)
    plate(d,elbow[0]-4,elbow[1]-4,8,8,p,'s','h','w')
    path(d,[(elbow[0]-2,elbow[1]-1),(elbow[0]+1,elbow[1]-1)],p['w'])
    glove(d,hand[0]-recoil,hand[1],p)
    glove(d,*other,p,True)
    return im


MEDICAL_FRAMES={'bandage':32,'rescue':32}
# Frame 13 is the last frame in the palm, frame 14 is the free grenade.
# Anchor is the centre of the grenade in a 64px cell, not the wrist.
THROW_PATH=[
    (31,39),(29,40),(31,39),(36,36),(39,32),(39,31),(39,30),(36,28),
    (29,26),(20,25),(14,21),(16,14),(24,9),(35,8),(44,13),(49,19),
    (51,25),(50,31),(48,34),(45,36),(42,36),(39,36),(37,35),(36,35),
]
THROW_RELEASE=14
TOSS_FRAMES={'toss':len(THROW_PATH),'tossMove':len(THROW_PATH)}
FIELD_ACTIONS={**MEDICAL_FRAMES,**TOSS_FRAMES}


def aid_bag(d,x,y,opened,p):
    # Fold-out white field dressing kit and a dark canvas clasp.
    x,y=round(x),round(y)
    if opened:
        box(d,x-6,y-10,13,8,'#bcb6a4',INK)
        box(d,x-5,y-9,11,5,'#596366')
        for i in (0,4,7):
            box(d,x-4+i,y-8,2,4,'#eef0db')
            box(d,x-4+i,y-8,2,1,'#af3934' if i==4 else p['m'])
    else:box(d,x-3,y-5,7,4,p['s'],INK)
    shape(d,[(x-6,y-3),(x+6,y-3),(x+7,y-1),(x+7,y+4),
             (x-7,y+4),(x-7,y-1)],'#e7dfc4')
    box(d,x-6,y-2,13,1,'#fff9e2')
    box(d,x-6,y+3,13,1,'#b6aa92')
    box(d,x-1,y-2,3,6,'#b33231');box(d,x-3,y,7,2,'#ce4034')
    for side in (-5,5):
        box(d,x+side,y-1,1,4,'#6f6651')
        box(d,x+side,y,1,1,p['h'])


def treatment(d,faction,heavy,rescue,t,contact,fuel=False):
    p=PALETTE[faction]
    # The rescuer stays low through the patient's final reach, then rises
    # together with the patient. Only the elapsed action fraction is used.
    leave=.83 if rescue else .8
    kneel=max(0,min(1,t/.18,(1-t)/(1-leave)))
    kneel=kneel**2*(3-2*kneel)
    work=max(0,min(1,(t-.23)/.5))
    press=sin(work*tau*2.5)**2
    weight=round(kneel*((6+press*2) if rescue else 2))
    hip=(28-round(2*kneel),43+round(kneel*7))
    sx=29+weight;sy=29+round(kneel*(9+(2*press if rescue else 0)))
    # Plant the front boot, lower the rear knee, and rock onto the shin.
    for far in (True,False):
        kx,ky,ax,ay=mix_keys([(25,49,21,55),(23,55,14,55)] if far else
                              [(35,48,33,55),(36,46,37,55)],kneel)
        limb(d,hip,(kx,ky),p,7 if heavy else 6,far,heavy)
        limb(d,(kx,ky),(ax,ay),p,5,far,heavy)
        plate(d,kx-3,ky-3,7,6,p,'s','l','w')
        boot(d,(ax,ay),p,far=far)
    # At the start, pull the medical kit from the belt. Put it within reach.
    kit_x,kit_y=mix_keys([(30,40),(36,43),(43,50),(46,54)] if rescue else
                         [(30,40),(37,42),(44,47),(50,53)],min(1,t/.23,(1-t)/.16))
    near_hand=(sx+5,sy+10)
    far_hand=(sx+9,sy+7)
    if rescue:
        # Support the casualty, apply two compressions and extend a hand.
        if t<.25:
            near_hand=(kit_x-4,kit_y-2);far_hand=(kit_x+4,kit_y-4)
        elif t<.74:
            near_hand=(50,49+round(press*4))
            far_hand=(55,47+round(press*4))
        else:
            q=(t-.74)/.26
            near_hand=tuple(mix_keys([(51,52),(51,47),(48,39),(40,36),(33,38)],q))
            far_hand=tuple(mix_keys([(54,50),(55,44),(50,38),(43,32),(39,35)],q))
    else:
        # Wind the dressing around the supporting forearm; the white cuff
        # grows over the sleeve. Tighten, tuck the end, then pack up.
        if t<.23 or t>.8:
            near_hand=(kit_x-4,kit_y-1);far_hand=(kit_x+3,kit_y-3)
        else:
            far_hand=(46,39+round(sin(work*pi)))
            near_hand=(40+round(3*cos(work*3*tau)),42+round(4*sin(work*3*tau)))
    far_elbow=(sx+7,sy+9)
    limb(d,(sx+4,sy+1),far_elbow,p,6,True,heavy)
    limb(d,far_elbow,far_hand,p,5,True)
    lift=0 if heavy else round((1-kneel)*COLLAR_LIFT)
    carrier(d,hip,(sx,sy),faction,heavy,lift,fuel)
    head(d,(sx-1+round(kneel*4),sy-round(8*kneel+(1-kneel)*head_rise(faction,heavy))),faction,heavy,False,.22*kneel)
    if not contact and .03<t<.98:
        aid_bag(d,kit_x,kit_y,.23<t<.78,p)
    if rescue and .25<=t<.74 and not contact:
        box(d,47,53,12,4,'#d4c9ac',INK)
        box(d,48,54,10,1,'#fbf2d9')
    limb(d,far_elbow,far_hand,p,5,True)
    glove(d,*far_hand,p,True)
    if not rescue and .23<=t<=.8 and not contact:
        path(d,[(38,46),(45,41)],p['w'],6)
        path(d,[(39,45),(40+4*work,44-3*work)],'#f9efd2',5)
        path(d,[(42,43),near_hand],'#fff5df',2)
    elbow=(round(sx-4+(6 if rescue else 2)*kneel),min(53,sy+12))
    limb(d,(sx-5,sy),elbow,p,6,False,heavy)
    limb(d,elbow,near_hand,p,5)
    plate(d,elbow[0]-3,elbow[1]-3,7,6,p,'d','l','w')
    glove(d,*near_hand,p)
    if not rescue and .23<t<.73 and not contact:
        x,y=near_hand
        box(d,x-1,y-3,5,4,'#fffaea',INK);box(d,x+1,y-2,1,1,p['d'])
    mantle(d,sx-10,sy-1-lift,faction,heavy,p)


def throw_pose(d,faction,heavy,index,contact,moving,fuel=False):
    p=PALETTE[faction];t=index/(len(THROW_PATH)-1)
    lean,drop=mix_keys([(0,0),(0,2),(-4,2),(-2,1),(6,0),(6,3),(1,2),(0,0)],t)
    sx,sy=29+lean,29+drop
    hip=(28,43) if moving else (28+round(lean*.43),43+drop)
    if not moving:
        for far in (True,False):
            ax,ay=((20,55-max(0,lean//2)) if far else (36,55))
            knee=(25+lean//2,49+drop) if far else (36+max(0,lean//2),48+drop)
            limb(d,hip,knee,p,7 if heavy else 6,far,heavy)
            limb(d,knee,(ax,ay),p,5,far,heavy)
            plate(d,knee[0]-3,knee[1]-3,7,6,p,'s','l','w')
            boot(d,(ax,ay),p,.14*max(0,lean)/2 if far else 0,far=far)
    gx,gy=THROW_PATH[index]
    off=mix_keys([(41,36),(43,35),(42,30),(51,25),(47,29),(35,38),(40,37)],t)
    if 4<=index<=7:off=(gx+4+2*(index-4),gy-1)
    mid=(sx+8,sy+5)
    limb(d,(sx+2,sy+1),mid,p,5,True);limb(d,mid,off,p,5,True)
    glove(d,*off,p,True)
    lift=0 if heavy else COLLAR_LIFT
    carrier(d,hip,(sx,sy),faction,heavy,lift,fuel)
    head(d,(sx-1+round(2*sin(pi*t)),sy-head_rise(faction,heavy)),faction,heavy,False,-.12 if 9<=index<=14 else 0)
    # Sling the arm up behind the helmet, then across and down. The time of
    # the last held frame also defines the gameplay renderer's launch socket.
    ex,ey=mix_keys([(23,39),(27,39),(28,38),(17,34),(13,27),(19,18),
                    (32,19),(43,28),(41,36),(34,42),(24,39)],t)
    palm=(gx-(2 if index>=12 else 1),gy+(3 if index<=14 else 0))
    limb(d,(sx-5,sy), (ex,ey),p,6,False,heavy)
    limb(d,(ex,ey),palm,p,5)
    plate(d,ex-3,ey-3,7,6,p,'c')
    mantle(d,sx-10,sy-2-lift,faction,heavy,p)
    glove(d,*palm,p)
    if index<THROW_RELEASE and not contact:
        shape(d,[(gx-2,gy-2),(gx+1,gy-2),(gx+3,gy),(gx+2,gy+3),
                 (gx-2,gy+3),(gx-3,gy)],'#77834a')
        box(d,gx-1,gy-3,3,2,p['m'],INK)
        box(d,gx-1,gy-1,1,4,'#b3c07e');box(d,gx-2,gy+1,5,1,'#39492c')
        if 4<=index<=8:
            x,y=off
            box(d,x-1,y-3,4,4,None,'#e0e2d5')
            path(d,[(x,y),(x-3,y+2)],'#c8c7a9')
