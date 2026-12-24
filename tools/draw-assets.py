"""Original Rustline pixel art. Every frame is drawn from primitive pixel marks.

No input pictures, SWF resources, screenshots, or external asset packs are read.
Run: python tools/draw-assets.py
"""
from pathlib import Path
from PIL import Image, ImageDraw
from pixel_finishes import finish_sprite
from field_infantry import (draw_field, banner_runner, rifle_arms, heavy_arms, HEAVY_WEAPONS, CASUALTY_FRAMES,
                            FIELD_ACTIONS, THROW_RELEASE, THROW_PATH)
from infantry_gait import FRAMES, GROUND, TRAVEL, hip_bob, leg_pose
import json, math, hashlib

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets'
OUT.mkdir(parents=True, exist_ok=True)
CELL = 64
INK = '#121b25'
LIGHT = '#d7d5b7'
ART_REVISION = '3.01-field-infantry'
# The sand, khaki and dark olive swatches come from the ZTZ100 and ZBL hull panels.
PACIFIC_SAND = '#e0d0a9'
PACIFIC_WARM_SAND = '#e0cba2'
PACIFIC_KHAKI = '#b0a586'
PACIFIC_EARTH = '#a89b7a'
PACIFIC_OLIVE = '#494e35'
PACIFIC_DARK_OLIVE = '#434c2d'
PALETTES = {
 'Normal': {'coat':'#627b74','shade':'#394f50','lit':'#93a694','gear':'#394852','helmet':'#728a80','mark':'#b8c4ac','pants':'#3e555b'},
 'Hanza': {'coat':'#9b7745','shade':'#5e4e37','lit':'#c1a16c','gear':'#4d473c','helmet':'#b29b68','mark':'#f0d389','pants':'#514b42'},
 'Stalker': {'coat':'#6f8047','shade':'#3f512d','lit':'#a0ad67','gear':'#414d37','helmet':'#667b45','mark':'#d2dc81','pants':'#424f3b'},
 'Fascist': {'coat':'#677085','shade':'#3c4359','lit':'#8f9cb1','gear':'#303a48','helmet':'#505b70','mark':'#bd8d80','pants':'#343d50'},
 'Communist': {'coat':'#905b4c','shade':'#583d3a','lit':'#b98268','gear':'#514039','helmet':'#887c5e','mark':'#e5b17d','pants':'#4d4441'},
 'Bandit': {'coat':'#736272','shade':'#433d50','lit':'#a18a9a','gear':'#393440','helmet':'#51465c','mark':'#b2a5c4','pants':'#403a49'},
 'US': {'coat':'#8a8663','shade':'#545d47','lit':'#bdb086','gear':'#766344','helmet':'#9c956f','mark':'#d5bf87','pants':'#777b58'},
 'Russia': {'coat':'#737f55','shade':'#414e36','lit':'#a7ad75','gear':'#4e5b3d','helmet':'#65714b','mark':'#b3bd95','pants':'#5c6945'},
 'Europe': {'coat':'#677c70','shade':'#3d5250','lit':'#a4b2a0','gear':'#465a5e','helmet':'#617a71','mark':'#a4c2bf','pants':'#53695f'},
 'Pacific': {'coat':PACIFIC_EARTH,'shade':'#756d56','lit':PACIFIC_SAND,'gear':'#534f3b','helmet':PACIFIC_KHAKI,'mark':'#a94c3b','pants':'#a99b7e'},
}
PALETTES['BrokenBanner']={'coat':'#4a4142','shade':'#332d31','lit':'#98755b','gear':'#574437',
                          'helmet':'#393336','mark':'#b14130','pants':'#856550'}
MODERN_ARMIES = ('US','Russia','Europe','Pacific','BrokenBanner')
PACIFIC_RIFLEMAN = {
    'coat':'#c1b18c','shade':'#8a8066','lit':PACIFIC_SAND,'gear':'#5a5542',
    'helmet':'#c7b793','mark':'#bc493c','pants':PACIFIC_KHAKI,
}
MODERN_CAMO = {
    'BrokenBanner': ('#957760','#7a6450','#332931','#70594c'),
    'US': ('#b9a77c','#77774f','#5c6046','#8b6f51'),
    'Russia': ('#9caa6b','#515d38','#363e2e','#7b7954'),
    'Europe': ('#9aa997','#4e6455','#344743','#81715c'),
    'Pacific': (PACIFIC_SAND,PACIFIC_KHAKI,PACIFIC_DARK_OLIVE,PACIFIC_EARTH),
}
WEAPONS = ['Uboyneg','DoubleBarrel','AK','Abakan','VAL','Toz','Varlet','M7','M240','RiotSMG','USAS12','Blade','PK']
ANIMS = {'idle':8,'walk':FRAMES,'run':FRAMES,'fire':8,'reload':24,'melee':16,'wounded':12,'death':16,'heal':16,'victory':16,'ride':8,'grenade':16,'crouch':8}
ANIMATION_FPS = {'idle':8,'walk':24,'run':30,'fire':48,'reload':24,'melee':24,'wounded':12,'death':24,'heal':18,'victory':18,'ride':8,'grenade':24,'crouch':8}
RELOAD_STYLES = {w:('belt' if w in ('M240','PK') else 'break' if w in ('DoubleBarrel','Toz') else 'single' if w=='Uboyneg' else 'drum' if w=='USAS12' else 'magazine') for w in WEAPONS if w!='Blade'}
entries = []
animations = {}

def rect(d, box, fill, outline=None):
    d.rectangle(tuple(round(x) for x in box), fill=fill, outline=outline)

def line(d, pts, fill, width=1):
    d.line([(round(x),round(y)) for x,y in pts], fill=fill, width=width)

def poly(d, pts, fill, outline=INK):
    d.polygon([(round(x),round(y)) for x,y in pts], fill=fill, outline=outline)

def limb(d, a, b, color, width=5, highlight=None):
    line(d,[a,b],INK,width+2)
    line(d,[a,b],color,width)
    if highlight: line(d,[(a[0]-1,a[1]),(b[0]-1,b[1]-1)],highlight,1)

def ellipse(d,box,fill,outline=None):
    d.ellipse(tuple(round(x) for x in box),fill,outline)

def uniform_detail(d,a,b,faction):
    """Apply the fabric mark in the limb's local direction before overlapping gear."""
    if faction not in MODERN_ARMIES:
        return
    dx=b[0]-a[0];dy=b[1]-a[1]
    length=math.hypot(dx,dy)
    if length<3:
        return
    nx=-dy/length;ny=dx/length
    light,olive,dark,earth=MODERN_CAMO[faction]
    if faction=='US':
        patches=[(.21,-.5,light,2),(.43,.5,earth,2),(.62,-.2,olive,2),(.82,.8,dark,1)]
    elif faction=='Russia':
        patches=[(.19,-.7,light,1),(.31,.7,dark,1),(.49,0,olive,2),(.63,1,earth,1),(.79,-.6,light,1)]
    elif faction=='Pacific':
        patches=[(.21,-.85,light,2),(.31,.6,olive,2),(.46,.7,dark,2),(.61,-.8,earth,2),(.75,0,light,1),(.82,1,dark,1)]
    else:
        patches=[(.20,.5,dark,1),(.33,-.7,light,1),(.48,.7,earth,1),(.61,-.5,olive,2),(.78,.5,dark,1),(.83,-.7,light,1)]
    for t,offset,paint,size in patches:
        x=a[0]+t*dx+nx*offset;y=a[1]+t*dy+ny*offset
        line(d,[(x,y),(x+(size-1)*dx/length,y+(size-1)*dy/length)],paint)

def uniform_limb(d,a,b,color,width,faction,highlight=None):
    limb(d,a,b,color,width,highlight)
    uniform_detail(d,a,b,faction)

def weapon_image(kind,flash=False,magazine=True,cover_open=0,break_open=0,bolt=0):
    im=Image.new('RGBA',(64,26) if kind=='PK' else (40,22));d=ImageDraw.Draw(im)
    steel='#77868c'; dark='#303c45'; hi='#b3bdba'; wood='#9b6a3b'
    if kind=='Blade':
        poly(d,[(5,15),(24,3),(29,3),(26,8),(9,19)],'#b7c5c1')
        line(d,[(10,15),(25,5)],'#e4e9da',1);line(d,[(3,20),(9,15)],wood,3)
        for x,y in [(9,15),(7,17),(5,19)]:line(d,[(x-1,y),(x+1,y+1)],'#d1b989')
        line(d,[(9,13),(12,17)],'#73817d',2);rect(d,(24,4,26,5),'#778b87')
        rect(d,(19,8,21,9),'#9d7770');rect(d,(25,3,26,3),'#eef1db')
        return im
    if kind=='PK':
        # A longer PKM-family profile, drawn at the same pixel pitch as all
        # other weapons: skeleton wood stock, riveted receiver, long barrel,
        # separate gas tube, conical flash hider and folding bipod.
        poly(d,[(1,7),(11,9),(15,11),(11,15),(1,16)],'#966632')
        poly(d,[(3,9),(10,10),(11,12),(4,13)],INK)
        line(d,[(2,8),(10,10)],'#d0ab65');line(d,[(2,15),(9,14)],'#654627')
        rect(d,(13,5,34,13),'#303e43',INK);rect(d,(15,5,32,6),'#a1ada2')
        rect(d,(15,8,23,10),'#17252b');rect(d,(24+round(bolt*5),8,27+round(bolt*5),9),'#b0bbac')
        for xx,yy in [(15,7),(18,12),(29,11),(32,7)]:rect(d,(xx,yy,xx,yy),'#b4b7a0')
        line(d,[(19,3),(25,1),(31,2),(33,5)],'#17262c',2)
        line(d,[(21,2),(26,1),(30,2)],'#7d9185')
        poly(d,[(16,13),(20,13),(19,20),(16,20)],'#443e32')
        line(d,[(17,15),(18,15)],'#a6905d');line(d,[(17,17),(18,17)],'#89764e')
        rect(d,(33,7,56,9),'#6e827b',INK);line(d,[(34,7),(55,7)],'#b7c1b2')
        rect(d,(33,11,53,12),'#32494c',INK);rect(d,(35,10,39,12),'#859385',INK)
        for xx in (35,38,41):rect(d,(xx,7,xx,8),'#24363d')
        rect(d,(51,3,53,7),'#1b3038');rect(d,(50,3,54,4),'#8c9d90')
        poly(d,[(56,7),(61,6),(63,7),(63,10),(61,11),(56,9)],'#283c42')
        line(d,[(57,7),(61,7)],'#a8b4a5');rect(d,(62,8,63,9),'#0b1b22')
        line(d,[(45,12),(40,24)],'#1c333b',2);line(d,[(46,12),(52,24)],'#2d4650',2)
        line(d,[(44,15),(41,22)],'#8b9d8d');line(d,[(48,15),(51,22)],'#6c877e')
        rect(d,(38,24,43,25),'#263e45');rect(d,(50,24,55,25),'#263e45')
        if magazine:
            poly(d,[(22,14),(31,14),(32,24),(22,24)],'#687143')
            rect(d,(23,15,30,16),'#a3a46a');line(d,[(25,17),(25,23)],'#b7b26d')
            for xx in range(20,32,2):rect(d,(xx,11,xx+1,14),'#bca05d',INK);rect(d,(xx,11,xx+1,11),'#ecd391')
        if cover_open:
            lift=round(cover_open*6)
            poly(d,[(16,5),(30,7-lift),(33,9-lift),(17,7)],'#71877c')
            line(d,[(16,5),(30,7-lift)],'#c5cfbb')
        if flash:poly(d,[(62,5),(63,8),(60,9),(63,12),(62,14),(63,14),(63,4)],'#ffe6a2',None)
        return im
    stock = {'Uboyneg':wood,'DoubleBarrel':wood,'Toz':wood,'AK':wood,'Abakan':'#69807a','VAL':'#485c4b','Varlet':'#6d6e57','M7':'#b8a485','M240':'#7b8061','RiotSMG':'#82939a','USAS12':'#a18e70','PK':wood}.get(kind,wood)
    # Original pixels with identifiable real-world structural references.
    if kind in ('Uboyneg','Toz','DoubleBarrel'):
        poly(d,[(1,9),(10,11),(15,9),(16,13),(8,16),(1,15)],stock)
        rect(d,(13,8,25,12),dark,INK);rect(d,(16,8,25,9),steel)
        end=38 if kind=='Uboyneg' else 35
        rect(d,(24,8,end,10),steel,INK)
        if kind=='DoubleBarrel':rect(d,(24,11,35,13),'#697b83',INK)
        if kind=='Uboyneg':
            rect(d,(20,4,27,6),INK);rect(d,(21,4,25,4),hi)
            poly(d,[(31,12),(38,12),(31,15)],'#c1cac4')
        rect(d,(13,12,16,15),wood,INK)
    elif kind=='AK':
        poly(d,[(0,7),(9,8),(11,10),(8,13),(0,13)],wood)
        line(d,[(1,9),(7,10)],'#c08c50');rect(d,(0,8,1,13),'#252f32')
        rect(d,(9,6,24,11),dark,INK);rect(d,(10,6,22,7),'#96a29d')
        rect(d,(12,8,18,9),'#151f26');rect(d,(20,8,24,9),'#a0a99e')
        poly(d,[(22,6),(30,6),(32,9),(24,10)],wood)
        line(d,[(24,7),(29,7)],'#c18b4b');rect(d,(24,10,31,12),'#8b6038',INK)
        rect(d,(30,8,39,9),steel,INK);rect(d,(36,5,37,8),INK);rect(d,(38,7,39,10),'#38464d')
        rect(d,(30,5,32,6),'#6c7a78');line(d,[(25,5),(31,5)],'#303e45')
        poly(d,[(11,11),(15,11),(14,17),(11,16)],'#694b32')
        if magazine:
            poly(d,[(17,11),(21,11),(22,15),(25,19),(22,21),(19,18)],'#514d3c')
            line(d,[(19,12),(20,16),(23,19)],'#9d9b78');line(d,[(21,12),(22,16),(24,18)],'#252e2c')
        rect(d,(8,7,9,8),'#c1ba94');rect(d,(16+round(bolt*4),7,17+round(bolt*4),8),'#abb7af')
    elif kind=='Abakan':
        poly(d,[(0,6),(8,7),(11,9),(7,12),(0,11)],'#3c4b4d');line(d,[(1,7),(6,8)],'#82938a')
        rect(d,(8,5,29,11),'#334249',INK);rect(d,(10,5,27,6),'#778b88')
        rect(d,(10,8,17,9),'#17232a');rect(d,(19,7,23,8),'#a1b3a5')
        rect(d,(27,8,39,9),'#8b9690',INK);rect(d,(34,4,35,8),INK)
        rect(d,(24,5,29,7),'#4d6058');rect(d,(13,3,21,4),'#2c3a3f')
        for x in (24,26,28):rect(d,(x,9,x,10),'#101b23')
        poly(d,[(10,11),(14,11),(13,17),(10,17)],'#3d4a43')
        if magazine:
            poly(d,[(18,11),(22,11),(25,20),(21,20)],'#4b5b50')
            line(d,[(20,13),(23,19)],'#87977e')
        rect(d,(15+round(bolt*4),7,17+round(bolt*4),7),'#c1c7b7')
    elif kind=='VAL':
        # Tubular folding stock and long integral suppressor, not an AK barrel.
        line(d,[(0,7),(9,7),(11,9)],'#67776c',2);line(d,[(0,7),(0,13),(9,10)],'#536455',2)
        rect(d,(9,6,23,11),'#3d4c42',INK);rect(d,(10,6,22,7),'#8d9c85')
        rect(d,(21,8,28,12),'#4b5441',INK);line(d,[(22,9),(27,9)],'#838f65')
        rect(d,(26,5,39,11),'#39494a',INK);rect(d,(27,6,38,7),'#71817a')
        rect(d,(27,10,38,10),'#202e34');rect(d,(34,3,35,5),'#26373a');rect(d,(37,4,38,5),'#6c7d72')
        poly(d,[(11,11),(15,11),(14,17),(11,16)],'#624f3b')
        if magazine:
            poly(d,[(17,11),(22,11),(23,18),(19,19)],'#4e5039');line(d,[(19,12),(20,17)],'#96946a')
        rect(d,(14+round(bolt*4),8,16+round(bolt*4),8),'#acb5a1')
    elif kind in ('Varlet','RiotSMG'):
        line(d,[(1,9),(10,9)],stock,2);line(d,[(1,9),(1,14)],stock,2)
        rect(d,(9,6,26,11),dark,INK);rect(d,(11,6,24,7),hi)
        rect(d,(25,8,32,10),steel,INK)
        if magazine:poly(d,[(17,11),(21,11),(22,19),(19,21),(17,19)],stock)
        rect(d,(11,11,14,15),dark,INK)
        rect(d,(26,5,28,8),'#25343c');rect(d,(13,5,15,6),'#9baaa3')
        rect(d,(20+round(bolt*3),7,22+round(bolt*3),8),'#a3aea5')
        line(d,[(11,13),(14,13)],'#56685d');rect(d,(23,7,24,7),'#1b272e')
        if kind=='RiotSMG':rect(d,(20,3,24,5),INK);rect(d,(21,3,23,3),'#8ab1b2')
        else:rect(d,(4,9,7,10),'#9b9e7e');rect(d,(29,8,34,10),'#5f7368',INK)
    elif kind in ('M240','PK'):
        poly(d,[(1,8),(10,10),(11,13),(1,15)],stock)
        rect(d,(10,6,28,12),dark,INK);rect(d,(12,6,26,7),hi)
        rect(d,(27,8,39,10),steel,INK);rect(d,(28,6,31,7),INK)
        if magazine:
            rect(d,(18,12,25,20),'#7b7d49' if kind=='M240' else '#697248',INK)
            line(d,[(19,13),(24,13)],'#c5bd79');line(d,[(20,14),(20,19)],'#aeb36b')
            for x in range(17,26,2):rect(d,(x,11,x+1,13),'#ccac54',INK)
        rect(d,(13,12,16,16),dark,INK)
        line(d,[(31,11),(28,17)],dark,1);line(d,[(31,11),(34,17)],dark,1)
        line(d,[(16,4),(23,4),(25,6)],INK,2)
        if kind=='M240':
            rect(d,(0,8,7,13),'#364447',INK);line(d,[(1,9),(6,9)],'#899a8b')
            for x in (27,29,31):rect(d,(x,7,x,7),'#151f25')
            rect(d,(33,10,38,11),'#3b4b51');rect(d,(35,6,36,8),'#2b3c42')
        else:
            rect(d,(2,10,6,12),wood);rect(d,(4,10,6,11),INK)
            line(d,[(2,9),(7,10)],'#c1a464');rect(d,(30,5,31,8),'#263a3d')
        rect(d,(11,8,15,9),'#19282c');rect(d,(16+round(bolt*6),8,18+round(bolt*6),9),'#b4c0ad')
        if cover_open:
            lift=round(cover_open*7)
            poly(d,[(12,5),(24,5-lift),(25,7-lift),(13,7)],'#6f817a')
            line(d,[(12,5),(24,5-lift)],'#c0c8b7')
    else: # M7 / USAS12 have a raised rail and polymer stock.
        poly(d,[(1,7),(10,8),(12,10),(9,14),(2,13)],stock)
        rect(d,(10,6,28,12),stock,INK);rect(d,(13,6,27,7),hi)
        rect(d,(27,8,38,10),dark,INK);rect(d,(15,3,27,4),INK)
        rect(d,(15,11,18,16),dark,INK)
        if kind=='USAS12':
            if magazine:ellipse(d,(20,11,30,21),dark,INK);ellipse(d,(22,13,28,19),'#606b68',INK);rect(d,(24,14,26,18),'#9aa080')
            rect(d,(13,2,26,5),'#26373d',INK);rect(d,(16,3,23,3),'#8b9a8a')
            rect(d,(29,6,34,11),'#574f3f',INK);rect(d,(31,7,33,8),'#a18d6c')
        else:
            if magazine:rect(d,(20,11,24,20),'#59645b',INK);line(d,[(21,13),(23,13)],'#aab39c');line(d,[(21,16),(23,16)],'#aab39c')
            rect(d,(25,5,34,11),'#a7976c',INK)
            for x in (26,29,32):rect(d,(x,8,x+1,9),'#3c473d')
            rect(d,(18,1,26,3),'#3e535a',INK);rect(d,(19,1,20,2),'#8db7b8');rect(d,(25,1,26,2),'#a8c7c2')
            line(d,[(3,9),(8,9)],'#d1c192');rect(d,(10,8,13,9),'#64786b')
        rect(d,(16+round(bolt*5),7,18+round(bolt*5),8),'#d0c8a9')
    if kind in ('Uboyneg','DoubleBarrel','Toz'):
        line(d,[(2,11),(8,12)],'#c19358');rect(d,(15,9,16,10),'#ded3af')
        rect(d,(23,7,24,8),'#c1c9b9');rect(d,(32,7,35,7),'#d5d9ca')
        if kind=='Uboyneg':line(d,[(14,9),(18+round(bolt*5),9)],'#aeb9ae',2);rect(d,(17+round(bolt*5),10,18+round(bolt*5),12),'#c0c8b5')
        else:
            rect(d,(12,7,14,8),'#cabf97');rect(d,(18,12,20,14),'#6d5741',INK)
            if break_open:
                # Hinge animation turns the barrel assembly downward about the breech.
                barrel=im.crop((23,4,40,16));rect(d,(23,4,39,15),(0,0,0,0))
                barrel=barrel.rotate(-round(break_open*27),resample=Image.Resampling.NEAREST,expand=True)
                im.alpha_composite(barrel,(22,7));d=ImageDraw.Draw(im)
        rect(d,(11,12,12,13),'#c4ab77')
    # Surface features are authored per receiver material, rather than a
    # uniform noise overlay: machining edges, controls, screws and wood grain.
    if kind in ('AK','Uboyneg','DoubleBarrel','Toz'):
        line(d,[(2,13),(5,14),(8,13)],'#6b472c');rect(d,(4,10,5,10),'#d0a166')
        rect(d,(10,10,10,10),'#c3b58e');rect(d,(13,7,13,7),'#c4cfbd')
    if kind in ('AK','Abakan','VAL','M7','USAS12'):
        rect(d,(10,10,12,10),'#8c9c89');rect(d,(13,12,14,12),'#101d25')
        rect(d,(16,9,16,9),'#c5cbb8');rect(d,(18,10,20,10),'#172a30')
        line(d,[(11,14),(13,15)],'#927e59')
    if kind=='M240':
        line(d,[(12,9),(18,9)],'#6c807d');rect(d,(25,10,26,11),'#a5b09d')
        for xx in (11,17,26):rect(d,(xx,11,xx,11),'#b6b8a0')
        rect(d,(30,9,31,10),'#b2bbaa');line(d,[(3,12),(6,12)],'#718276')
    if kind in ('Varlet','RiotSMG'):
        for xx in (10,15,23):rect(d,(xx,10,xx,10),'#a4b2a0')
        rect(d,(15,9,18,9),'#0b1f28');line(d,[(2,11),(6,11)],'#707f71')
    if magazine and kind not in ('Uboyneg','DoubleBarrel','Toz','M240'):
        for yy in (14,17):line(d,[(19,yy),(21,yy)],'#74816a')
    if flash:
        poly(d,[(38,6),(39,9),(36,10),(39,12),(37,14),(39,14),(39,4)],'#ffe6a2',None)
    return im

def draw_planted_legs(d, hip, faction, p, lean, bob, crouch, falling):
    knee1=(24+lean,49+bob+crouch//2+falling)
    foot1=(23+lean,57+falling)
    knee2=(31+lean,48+bob+crouch//2+falling)
    foot2=(31+lean,57+falling)
    uniform_limb(d,hip,knee1,p['shade'],5,faction);uniform_limb(d,knee1,foot1,p['pants'],5,faction)
    rect(d,(foot1[0]-2,foot1[1]-2,foot1[0]+6,foot1[1]+1),'#202b31',INK)
    uniform_limb(d,hip,knee2,p['pants'],6,faction,p['coat']);uniform_limb(d,knee2,foot2,p['pants'],5,faction)
    rect(d,(foot2[0]-2,foot2[1]-2,foot2[0]+7,foot2[1]+1),'#293438',INK)
    line(d,[(foot2[0]-1,foot2[1]),(foot2[0]+5,foot2[1])],'#7f8170')
    for knee in (knee1,knee2):
        rect(d,(knee[0]-2,knee[1]-1,knee[0]+2,knee[1]+2),p['gear'],INK)
        line(d,[(knee[0]-1,knee[1]),(knee[0]+1,knee[1])],p['lit'])
        line(d,[(knee[0]-3,knee[1]+3),(knee[0]+3,knee[1]+3)],'#273a3d')
    # Toe caps, heel counters and crossed boot laces follow the animated feet.
    for foot in (foot1,foot2):
        line(d,[(foot[0]-1,foot[1]-3),(foot[0]+2,foot[1]-2)],'#899281')
        rect(d,(foot[0]+4,foot[1]-1,foot[0]+6,foot[1]-1),'#556b67')
        rect(d,(foot[0]-1,foot[1],foot[0]+2,foot[1]),'#475057')
        rect(d,(foot[0]+3,foot[1],foot[0]+4,foot[1]),'#646964')
    line(d,[(hip[0]+2,hip[1]+2),(knee2[0],knee2[1]-3)],p['lit'])


def draw_moving_leg(d, hip, faction, p, anim, index, far, direction=1):
    joint,knee,ankle,pitch=leg_pose(hip,anim,index,far)
    # The hips turn with the stride even when the shoulders aim over the other side.
    if direction<0:
        joint,knee,ankle=((2*hip[0]-x,y) for x,y in (joint,knee,ankle))
    trousers=p['shade'] if far else p['pants']
    uniform_limb(d,joint,knee,trousers,5 if far else 6,faction,None if far else p['coat'])
    uniform_limb(d,knee,ankle,trousers,4 if far else 5,faction)
    if not far:
        line(d,[(joint[0]+2,joint[1]+1),(knee[0]+1,knee[1]-1)],p['lit'])
    # The pad and strap move with the joint. Finish the entire far leg
    # before the near one so an occluded boot never cuts across the shin.
    x,y=knee
    rect(d,(x-2,y-2,x+2,y+2),p['gear'],INK)
    line(d,[(x-1,y-1),(x+1,y-1)],p['lit'] if not far else p['coat'])
    if far:
        line(d,[(x-2,y+1),(x+1,y+1)],p['shade'])
    # Roll the whole boot around its ankle, limited by the ground plane.
    cs,sn=math.cos(pitch),math.sin(pitch)
    def at(x,y):
        return (ankle[0]+direction*(x*cs-y*sn),min(GROUND,ankle[1]+x*sn+y*cs))
    boot='#21292b' if far else '#303a3d'
    toe={'US':'#897a5d','Russia':'#616b50','Pacific':'#93876a','Europe':'#647977'}.get(faction,'#64706e')
    poly(d,[at(-2,-2),at(2,-2),at(2,0),at(5,.5),at(6,1.5),at(6,3),at(-2,3)],boot)
    line(d,[at(-2,3),at(6,3)],'#101920')
    line(d,[at(3,1),at(5,1)],'#42494a' if far else toe)
    line(d,[at(-1,-1),at(1,0)],'#495452' if far else '#8c9684')
    if not far:
        line(d,[at(-1,2),at(1,2)],'#505854')


def draw_human(faction,weapon,anim,index,count,body_only=False,heavy=False,collision_only=False,turn=False):
    im=Image.new('RGBA',(96 if weapon=='PK' and not body_only else 64,64));d=ImageDraw.Draw(im)
    if faction in MODERN_ARMIES:
        return draw_field(im,faction,weapon,anim,index,count,body_only,heavy,collision_only,turn,
                          weapon_image,draw_aim_arms)
    p=PALETTES[faction]
    phase=index/max(count-1,1);cycle=index/count*math.tau
    bob=hip_bob(anim,index) if anim in TRAVEL else round(math.sin(cycle)*.7) if anim=='idle' else 0
    crouch=7 if anim=='crouch' else 0
    if anim=='wounded':
        # Visible struggle: one elbow props the body while the hand reaches out.
        breath=round(math.sin(cycle)*1.5)
        rect(d,(19,46+breath,42,55),p['shade'],INK);rect(d,(24,45+breath,35,50),p['coat'])
        uniform_limb(d,(38,50),(48+round(math.cos(cycle)*2),54),p['pants'],5,faction)
        uniform_limb(d,(47,54),(57,56),p['shade'],5,faction)
        rect(d,(53,54,61,58),'#252b31',INK);uniform_limb(d,(23,47),(16,55),p['coat'],4,faction)
        uniform_limb(d,(31,46),(36+round(math.sin(cycle)*2),38),p['coat'],4,faction)
        rect(d,(34,36,38,39),'#b7a58b',INK)
        head(d,16,38+breath,p,faction,True)
        line(d,[(24,48+breath),(32,49+breath)],p['lit']);rect(d,(39,52,43,53),'#774d43')
        return im
    if anim=='death' and index>=6:
        t=(index-6)/max(1,count-7)
        rect(d,(19,48,43,56),p['shade'],INK);rect(d,(22,47,34,51),p['coat'])
        uniform_limb(d,(40,52),(52,55),p['pants'],6,faction);rect(d,(51,54,61,58),'#202b30',INK)
        head(d,12,44+round(t*2),p,faction,False)
        uniform_limb(d,(24,50),(28,56),p['coat'],4,faction);rect(d,(27,55,32,58),'#a18f7a',INK)
        if index>=5:rect(d,(11,58,25,59),'#663d3b')
        return im
    falling = index*2 if anim=='death' else 0
    lean = -round(index*1.5) if anim=='death' else (1 if anim=='run' else 0)
    hip=(27+lean,43+bob+crouch+falling)
    shoulder=(28+lean,29+bob+crouch+falling)
    if anim in TRAVEL:
        for far in (True,False):
            draw_moving_leg(d,hip,faction,p,anim,index,far,-1 if turn else 1)
    else:
        draw_planted_legs(d,hip,faction,p,lean,bob,crouch,falling)
    # Field pack and garment silhouette.
    rect(d,(17+lean,30+bob+crouch+falling,23+lean,43+bob+crouch+falling),p['gear'],INK)
    rect(d,(17+lean,31+bob+crouch+falling,19+lean,38+bob+crouch+falling),p['lit'])
    poly(d,[(shoulder[0]-6,shoulder[1]-1),(shoulder[0]+8,shoulder[1]),(hip[0]+7,hip[1]),(hip[0]-7,hip[1])],p['coat'])
    uniform_detail(d,(24+lean,29+bob+crouch+falling),(22+lean,40+bob+crouch+falling),faction)
    uniform_detail(d,(35+lean,30+bob+crouch+falling),(33+lean,42+bob+crouch+falling),faction)
    rect(d,(24+lean,29+bob+crouch+falling,34+lean,40+bob+crouch+falling),p['gear'],INK)
    line(d,[(25+lean,30+bob+crouch+falling),(25+lean,39+bob+crouch+falling)],p['lit'])
    for x in (26,31):rect(d,(x+lean,34+bob+crouch+falling,x+3+lean,38+bob+crouch+falling),p['shade'],INK)
    rect(d,(21+lean,41+bob+crouch+falling,35+lean,43+bob+crouch+falling),'#2b3337',INK)
    rect(d,(28+lean,41+bob+crouch+falling,30+lean,42+bob+crouch+falling),'#a99a65')
    # Webbing, ceramic-plate seams, MOLLE stitching, flask and radio cable.
    yoff=bob+crouch+falling
    line(d,[(23+lean,29+yoff),(25+lean,40+yoff)],'#202e32',2)
    line(d,[(32+lean,29+yoff),(33+lean,40+yoff)],p['lit'])
    for yy in (32,35,38):
        for xx in (25,29,33):rect(d,(xx+lean,yy+yoff,xx+1+lean,yy+yoff),p['lit'])
    rect(d,(18+lean,38+yoff,21+lean,43+yoff),'#51624e',INK)
    rect(d,(18+lean,38+yoff,21+lean,39+yoff),'#a6ad8c')
    rect(d,(35+lean,36+yoff,38+lean,42+yoff),p['shade'],INK)
    rect(d,(36+lean,35+yoff,36+lean,37+yoff),'#b8b08a')
    line(d,[(20+lean,33+yoff),(18+lean,26+yoff),(22+lean,23+yoff)],'#3b4d46')
    # Plate-carrier closure, individual pouch flaps, radio face and cable loop.
    line(d,[(28+lean,30+yoff),(28+lean,39+yoff)],'#182c31')
    for xx in (25,31):
        rect(d,(xx+lean,34+yoff,xx+3+lean,35+yoff),p['lit'])
        rect(d,(xx+1+lean,36+yoff,xx+2+lean,36+yoff),'#253a3a')
    rect(d,(18+lean,31+yoff,21+lean,34+yoff),'#21383e',INK)
    rect(d,(19+lean,32+yoff,20+lean,32+yoff),'#9eb2a5')
    line(d,[(19+lean,28+yoff),(17+lean,28+yoff),(17+lean,31+yoff)],'#9a9b76')
    rect(d,(32+lean,42+yoff,34+lean,44+yoff),'#a5a283',INK)
    rect(d,(33+lean,43+yoff,33+lean,43+yoff),'#20383b')
    if faction in ('Normal','Stalker','Fascist'):
        for xx,yy in [(22,31),(32,40),(20,36),(34,29),(28,45)]:
            rect(d,(xx+lean,yy+yoff,xx+1+lean,yy+1+yoff),p['shade'])
    if faction=='Hanza':
        rect(d,(17+lean,42+yoff,23+lean,46+yoff),'#836039',INK)
        rect(d,(18+lean,43+yoff,22+lean,43+yoff),'#cfb67b')
        line(d,[(22+lean,29+yoff),(20+lean,40+yoff)],'#cfb67b')
    if faction=='Communist':
        rect(d,(35+lean,32+yoff,38+lean,34+yoff),'#d4b487',INK)
        rect(d,(36+lean,32+yoff,37+lean,32+yoff),'#e8d6ac')
        line(d,[(22+lean,36+yoff),(23+lean,40+yoff)],'#b18165')
    if faction=='Bandit':
        line(d,[(21+lean,30+yoff),(34+lean,40+yoff)],'#a9a4a0',2)
        for xx,yy in [(24,33),(27,35),(30,37)]:rect(d,(xx+lean,yy+yoff,xx+lean,yy+2+yoff),'#4d5154')
    # Pack stitching and cinch hardware follow the moving body.
    line(d,[(18+lean,36+yoff),(21+lean,36+yoff)],p['shade'])
    rect(d,(19+lean,36+yoff,19+lean,37+yoff),p['lit'])
    rect(d,(22+lean,43+yoff,23+lean,43+yoff),'#101c22')
    rect(d,(25+lean,42+yoff,25+lean,42+yoff),p['lit'])
    head(d,28+lean,20+yoff,p,faction,True)
    # Distinct medic / faction cloth markers without importing real-world insignia.
    rect(d,(34+lean,30+yoff,36+lean,33+yoff),p['mark'])
    if body_only:
        return im
    upper=(33+lean,31+bob+crouch+falling)
    grip=(39+lean,37+bob+crouch+falling)
    off=(30+lean,37+bob+crouch+falling)
    weapon_kind=weapon
    if anim=='melee':
        angle=(-120+phase*230)*math.pi/180
        grip=(33+round(math.cos(angle)*13),32+round(math.sin(angle)*12))
        uniform_limb(d,upper,grip,p['coat'],4,faction,p['lit'])
        rect(d,(grip[0]-2,grip[1]-1,grip[0]+2,grip[1]+2),'#b4a28b',INK)
        if collision_only:
            return im
        end=(grip[0]+math.cos(angle)*19,grip[1]+math.sin(angle)*19)
        line(d,[grip,end],INK,5);line(d,[grip,end],'#bbc9c7',3)
        line(d,[(end[0],end[1]),(grip[0]+math.cos(angle)*6,grip[1]+math.sin(angle)*6)],'#e9e5c9',1)
        return im
    if anim=='heal':
        uniform_limb(d,upper,(34,41+bob),p['coat'],4,faction,p['lit'])
        if not collision_only:
            rect(d,(32,38,43,45),'#d1cdb4',INK)
            rect(d,(36,40,38,44),'#ac594b');rect(d,(34,41,40,42),'#ac594b')
        hand=round(math.sin(phase*math.tau)*3)
        rect(d,(29+hand,36,34+hand,39),'#baa88d',INK)
        if not collision_only:
            line(d,[(34,39),(40,40)],'#9c5548');rect(d,(36,38,38,39),'#e6dfbb')
        return im
    if anim=='grenade':
        arm_angle=(-70+phase*160)*math.pi/180
        hand=(33+round(math.cos(arm_angle)*12),30-round(math.sin(arm_angle)*13))
        uniform_limb(d,upper,hand,p['coat'],4,faction,p['lit']);ellipse(d,(hand[0]-2,hand[1]-3,hand[0]+2,hand[1]+2),'#b6aa7d',INK)
        if not collision_only and index<count-2:rect(d,(hand[0],hand[1]-4,hand[0]+3,hand[1]),'#749165',INK)
        return im
    if anim=='victory':
        grip=(37,17+round(math.sin(cycle)*2))
        uniform_limb(d,upper,(35,23),p['coat'],4,faction,p['lit']);uniform_limb(d,(35,23),grip,p['coat'],4,faction)
        if collision_only:
            return im
        gun=weapon_image(weapon_kind).rotate(45 if weapon=='PK' else 75,resample=Image.Resampling.NEAREST,expand=True)
        im.alpha_composite(gun,(22 if weapon=='PK' else 29,0));return im
    if anim=='reload':
        off=(32+round(math.sin(phase*math.pi)*5),43-round(math.sin(phase*math.pi)*4))
    if weapon in ('M240','PK'):grip=(39+lean,41+bob+crouch+falling)
    recoil=round(-math.sin(phase*math.pi)*math.exp(-phase*3)*(2 if weapon in ('M240','PK') else 4)) if anim=='fire' else 0
    uniform_limb(d,(23+lean,31+bob+crouch+falling),off,p['shade'],4,faction)
    uniform_limb(d,upper,grip,p['coat'],4,faction,p['lit'])
    if not collision_only:
        gun=weapon_image(weapon_kind,anim=='fire' and index==1,bolt=max(0,math.sin(phase*math.pi)) if anim=='fire' else 0)
        gx=23+lean+recoil;gy=grip[1]-10
        if weapon=='Blade':gx=27+lean;gy=31+bob+crouch+falling
        im.alpha_composite(gun,(round(gx),round(gy)))
        d=ImageDraw.Draw(im)
    rect(d,(grip[0]-2+recoil,grip[1]-1,grip[0]+1+recoil,grip[1]+2),'#b6a58e',INK)
    if anim=='reload':rect(d,(off[0]-1,off[1]-2,off[0]+2,off[1]+3),'#abb0a0',INK)
    if weapon=='RiotSMG' and not collision_only:
        poly(d,[(42,29+bob),(51,30+bob),(53,51+bob),(44,53+bob)],'#405564')
        rect(d,(44,32+bob,49,36+bob),'#8db6b1',INK);line(d,[(45,41+bob),(50,41+bob)],'#c4ccbd')
    if anim=='ride':
        # Bent seated legs, retained upper-body carrying motion.
        rect(d,(16,49,43,62),(0,0,0,0))
        uniform_limb(d,(27,43),(39,48),p['pants'],6,faction);uniform_limb(d,(39,48),(37,56),p['pants'],5,faction)
        rect(d,(34,55,43,58),'#263036',INK)
    return im

def head(d,x,y,p,faction,alive):
    ellipse(d,(x-8,y-8,x+7,y+7),'#b5a78e',INK)
    # Mask and tinted single-pixel glass are hand-authored per faction.
    rect(d,(x-6,y,x+7,y+6),'#3a4c50',INK);rect(d,(x+2,y+5,x+7,y+8),'#6e806b',INK)
    rect(d,(x+5,y+2,x+9,y+5),'#819682',INK)
    if faction=='Bandit':
        poly(d,[(x-9,y-1),(x-7,y-8),(x-2,y-12),(x+5,y-8),(x+8,y-1),(x+4,y+2),(x-6,y+2)],p['helmet'])
        rect(d,(x-4,y-4,x+5,y-2),'#bdcfbf');rect(d,(x+4,y-4,x+6,y-2),'#f0dcab')
        line(d,[(x-8,y),(x-5,y+7)],p['lit'])
    elif faction=='Stalker':
        poly(d,[(x-9,y-2),(x-7,y-9),(x+4,y-11),(x+8,y-6),(x+8,y)],p['helmet'])
        for dx,dy in [(-5,-8),(2,-7),(-7,-3),(4,-4)]:rect(d,(x+dx,y+dy,x+dx+2,y+dy+1),p['shade'])
        rect(d,(x-6,y-3,x+5,y+1),'#b9c4a3',INK);rect(d,(x-5,y-2,x+4,y-1),'#506b64')
    elif faction=='Fascist':
        poly(d,[(x-9,y-1),(x-8,y-8),(x-4,y-11),(x+6,y-9),(x+8,y-3),(x+10,y)],p['helmet'])
        rect(d,(x-5,y-4,x+7,y),'#9cafb6',INK);rect(d,(x-4,y-3,x+5,y-2),'#567887')
        line(d,[(x-6,y-9),(x+4,y-8)],p['lit'])
    elif faction=='Hanza':
        poly(d,[(x-9,y-2),(x-7,y-9),(x+5,y-9),(x+8,y-4),(x+10,y-2)],p['helmet'])
        rect(d,(x-8,y-2,x+9,y),p['shade'],INK);rect(d,(x-4,y-7,x+2,y-6),p['mark'])
        rect(d,(x-3,y+1,x+5,y+2),'#d4c991')
    elif faction=='Communist':
        poly(d,[(x-8,y-2),(x-7,y-9),(x+4,y-10),(x+8,y-5),(x+8,y-1)],p['helmet'])
        rect(d,(x-9,y-2,x+9,y),p['shade'],INK);rect(d,(x+1,y-7,x+3,y-5),p['mark'])
        rect(d,(x-4,y+1,x+5,y+3),'#c1c7af',INK)
    else:
        poly(d,[(x-9,y-2),(x-7,y-9),(x+5,y-10),(x+8,y-4),(x+8,y)],p['helmet'])
        line(d,[(x-5,y-8),(x+4,y-8)],p['lit']);rect(d,(x-4,y-2,x+5,y+1),'#b9d1c9',INK)
        rect(d,(x-3,y-1,x+3,y),'#557880')
    # Helmet edge bead, rail screws, articulated ear seal and chin harness.
    line(d,[(x-7,y-5),(x-5,y-8),(x+2,y-9)],p['lit'])
    rect(d,(x-8,y-1,x-6,y+4),'#34484b',INK);rect(d,(x-7,y,x-6,y+1),'#92a695')
    line(d,[(x-7,y+3),(x-4,y+7),(x+3,y+8)],'#748374')
    rect(d,(x-3,y+6,x-1,y+7),'#202f32');rect(d,(x+6,y+2,x+8,y+3),'#cad2b5')
    rect(d,(x-5,y-6,x-4,y-6),'#a7b29a');rect(d,(x+4,y-6,x+5,y-5),p['shade'])
    # Split optical lens, mask intake slots and mount hardware remain readable
    # at gameplay scale without changing the original head proportions.
    rect(d,(x+1,y,x+1,y+2),'#273d43');rect(d,(x+3,y+1,x+5,y+1),'#b8cbb9')
    line(d,[(x-5,y+4),(x-3,y+5)],'#899a88')
    rect(d,(x+3,y+6,x+3,y+7),'#263b3e');rect(d,(x+5,y+6,x+5,y+7),'#263b3e')
    rect(d,(x-2,y-9,x+2,y-8),'#263c42',INK);rect(d,(x-1,y-9,x+1,y-9),p['lit'])
    if faction=='Fascist':
        line(d,[(x-8,y-5),(x-3,y-6)],'#758e9b');rect(d,(x-8,y-4,x-7,y-2),'#182832')
    if faction=='Stalker':
        rect(d,(x+1,y+3,x+5,y+6),'#5c6a42',INK);rect(d,(x+2,y+4,x+4,y+4),'#adb87a')
        rect(d,(x-6,y-8,x-4,y-7),'#a0aa6c');rect(d,(x+5,y-5,x+6,y-4),'#343e2b')
    if faction=='Bandit':
        line(d,[(x-7,y-4),(x-5,y-6)],'#c3b4a0');rect(d,(x-8,y+1,x-6,y+2),'#958979')
    if faction=='Hanza':rect(d,(x-7,y-5,x-5,y-4),'#d3b87d');rect(d,(x+4,y-8,x+5,y-7),'#5c5239')
    if not alive:line(d,[(x-3,y+1),(x+5,y+3)],'#485956',2)

def draw_monster(anim,i,n):
    im=Image.new('RGBA',(64,64));d=ImageDraw.Draw(im);phase=i/n*math.tau
    bob=round(math.sin(phase)*2);skin='#998c70';light='#c3b493';shade='#655f51'
    if anim=='death' and i<int(n*.5):
        fallen=draw_monster('idle',0,1)
        return fallen.rotate(round(i/max(1,n*.5)*52),resample=Image.Resampling.NEAREST,center=(32,50))
    if anim in ('death','wounded') and i>n*.25:
        ellipse(d,(8,43,47,57),shade,INK);ellipse(d,(6,41,24,54),skin,INK)
        poly(d,[(31,52),(54,54),(58,59),(38,59)],skin);line(d,[(13,48),(21,50)],'#554637',2)
        poly(d,[(42,49),(61,45),(60,49),(44,53)],'#abb9b4');return im
    stride=round(math.sin(phase)*6) if anim in ('walk','run') else 0
    limb(d,(25,44),(21-stride,57),shade,8);limb(d,(36,44),(36+stride,57),skin,8)
    rect(d,(15-stride,56,26-stride,60),'#4d4d43',INK);rect(d,(32+stride,56,44+stride,60),'#5c5b4c',INK)
    ellipse(d,(13,23+bob,47,51+bob),skin,INK);ellipse(d,(22,26+bob,45,46+bob),light)
    poly(d,[(14,28+bob),(21,24+bob),(24,46+bob),(18,48+bob)],shade)
    for j in range(3):line(d,[(27+j*5,37+bob),(30+j*5,39+bob)],'#8c755c',1)
    line(d,[(22,32+bob),(26,34+bob),(29,30+bob)],'#6c6955')
    line(d,[(37,31+bob),(41,34+bob)],'#e0cda0');line(d,[(23,39+bob),(29,42+bob)],'#af9977')
    for xx,yy in [(16,36),(43,39),(29,27),(37,44)]:rect(d,(xx,yy+bob,xx+1,yy+1+bob),'#6f705b')
    line(d,[(22,48+bob),(23-stride,55)],'#b5aa86');line(d,[(34,49+bob),(36+stride,55)],'#e3ce9b')
    for xx in (18-stride,35+stride,40+stride):rect(d,(xx,59,xx+1,60),'#c5bd9f')
    ellipse(d,(21,8+bob,43,28+bob),skin,INK);rect(d,(23,10+bob,36,13+bob),shade)
    rect(d,(34,17+bob,42,19+bob),'#353b35');rect(d,(37,17+bob,39,18+bob),'#e9bd72')
    poly(d,[(30,23+bob),(43,21+bob),(44,25+bob),(35,29+bob)],'#504d42')
    for x in (35,39,42):rect(d,(x,23+bob,x+1,25+bob),'#d8d5b8')
    hand=(48+round(math.cos(phase)*2),37+bob)
    if anim=='melee':
        angle=(-140+i/max(n-1,1)*240)*math.pi/180;hand=(36+round(math.cos(angle)*15),29+round(math.sin(angle)*16))
        tip=(hand[0]+math.cos(angle)*21,hand[1]+math.sin(angle)*21)
        limb(d,(42,29+bob),hand,skin,7,light);line(d,[hand,tip],INK,7);line(d,[hand,tip],'#bdc7b9',5);line(d,[(tip[0],tip[1]),(hand[0]+5,hand[1])],'#e5e1c6',1)
    else:
        limb(d,(42,29+bob),hand,skin,7,light)
        poly(d,[(47,33+bob),(61,28+bob),(62,35+bob),(51,42+bob)],'#b8c1b2');line(d,[(49,34+bob),(61,30+bob)],'#ebe9d3')
    trail=round(math.cos(phase)*2)
    limb(d,(16,29+bob),(12-trail,43+bob),shade,7);rect(d,(8-trail,41+bob,15-trail,48+bob),skin,INK)
    line(d,[(9,42+bob),(14,43+bob)],'#d8c69b');line(d,[(9,45+bob),(14,46+bob)],'#76755e')
    if anim=='victory':line(d,[(45,32),(52,12)],skin,7);poly(d,[(50,10),(61,2),(62,9),(54,17)],'#bac6bc')
    return im

def prop(kind,index=0):
    im=Image.new('RGBA',(96 if kind=='PK' else 64,64));d=ImageDraw.Draw(im)
    if kind=='Sandbag':
        for row in range(3):
            for col in range(3):
                x=5+col*18+(row%2)*-5;y=32+row*8
                poly(d,[(x+2,y),(x+15,y),(x+18,y+3),(x+17,y+7),(x+1,y+8),(x,y+4)],['#867c54','#a18f5f','#7a7251'][(row+col)%3])
                line(d,[(x+3,y+1),(x+14,y+1)],'#c0af7b');line(d,[(x+8,y+3),(x+9,y+6)],'#554f3c')
                line(d,[(x+3,y+6),(x+6,y+6)],'#655e47')
                rect(d,(x+11,y+3,x+12,y+3),'#ac9868')
        rect(d,(4,57,59,58),'#4c4b3d')
    elif kind=='Crate':
        poly(d,[(8,29),(48,25),(58,32),(58,56),(18,60),(8,54)],'#715d40')
        poly(d,[(8,29),(48,25),(58,32),(18,36)],'#a28b5d')
        poly(d,[(18,36),(58,32),(58,56),(18,60)],'#8d754d')
        for y in (38,44,50,56):line(d,[(19,y),(57,y-4)],'#4d4534')
        for x in (21,51):poly(d,[(x,35),(x+4,35),(x+4,57),(x,58)],'#c0a676')
        line(d,[(23,38),(51,53)],'#c1a574',3);line(d,[(24,54),(50,37)],'#c1a574',3)
        for x,y in [(22,37),(51,35),(23,55),(52,53)]:rect(d,(x,y,x+1,y+1),'#303b3c')
        line(d,[(11,30),(46,26)],'#cdb786')
        for x,y in [(13,43),(37,44),(48,50)]:
            line(d,[(x,y),(x+4,y-1)],'#5f533c')
            rect(d,(x+1,y+1,x+2,y+1),'#ae9668')
    elif kind=='Trolley':
        ellipse(d,(7,48,20,61),'#1d2a30',INK);ellipse(d,(43,48,57,61),'#1d2a30',INK)
        ellipse(d,(10,51,17,58),'#7b8a88',INK);ellipse(d,(47,51,54,58),'#7b8a88',INK)
        poly(d,[(3,26),(55,26),(62,34),(60,52),(4,52),(1,46)],'#61746d')
        rect(d,(3,36,59,46),'#89917b',INK);rect(d,(7,28,30,35),'#343f42',INK)
        rect(d,(32,28,53,35),'#344b50',INK);line(d,[(33,29),(49,29)],'#86b5b7')
        rect(d,(6,46,58,49),'#384b4b');rect(d,(7,20,50,25),'#8c9079',INK)
        for x in range(7,58,9):line(d,[(x,38),(x,44)],'#4c5c56')
        rect(d,(55,36,61,39),'#e6c37b');rect(d,(2,36,5,39),'#bd6c4f')
        rect(d,(9,8,12,25),'#444f4d',INK);rect(d,(46,8,49,25),'#444f4d',INK);line(d,[(11,8),(47,8)],'#acaa88',2)
        if index%2:rect(d,(19,14,41,24),'#837052',INK)
    elif kind=='PK':
        gun=weapon_image('PK');im.alpha_composite(gun,(10,19));d=ImageDraw.Draw(im)
        # Reinforced tripod and spare ammunition box. The barrel keeps its
        # full long profile rather than being clipped to a character cell.
        ellipse(d,(30,33,40,39),'#7d9183',INK)
        line(d,[(35,37),(17,58)],'#20373e',4);line(d,[(35,37),(58,58)],'#20373e',4);line(d,[(35,37),(35,60)],'#60766c',3)
        line(d,[(32,40),(20,56)],'#7d9487');line(d,[(40,43),(56,56)],'#69877d')
        rect(d,(12,57,23,60),'#405b54',INK);rect(d,(54,57,64,60),'#405b54',INK)
        rect(d,(25,44,39,55),'#697044',INK);line(d,[(26,45),(38,45)],'#c0b274')
        rect(d,(29,43,35,44),'#9c9f6b');line(d,[(28,48),(28,53)],'#a0a16c')
    elif kind=='Floor':
        rect(d,(0,0,63,63),'#394b4c');line(d,[(0,0),(63,0)],'#60716b');line(d,[(0,0),(0,63)],'#26393e')
        for x,y in [(4,7),(18,43),(40,18),(54,52),(31,29),(10,57)]:line(d,[(x,y),(x+4,y-1)],'#455956')
        line(d,[(43,44),(47,48),(44,52),(48,54)],'#25393e')
        rect(d,(60,3,61,4),'#7b8070')
    elif kind=='Wall':
        rect(d,(0,0,63,63),'#26363d');rect(d,(2,3,61,60),'#35454a',INK)
        for y in range(5,60,12):line(d,[(3,y),(60,y)],'#202e36')
        for y in range(8,60,24):line(d,[(21,y-3),(21,y+8)],'#23323a');line(d,[(43,y+9),(43,y+20)],'#23323a')
        rect(d,(4,4,7,58),'#53615f');line(d,[(8,4),(8,58)],'#1b2a33')
        rect(d,(43,10,56,23),'#172a31',INK);rect(d,(45,12,54,13),'#8c7651')
    elif kind=='Grenade':
        ellipse(d,(25,31,38,51),'#6f8151',INK);rect(d,(28,28,35,33),'#b2ac74',INK);line(d,[(35,28),(39,33)],'#54645a',2)
        for y in (36,41,46):line(d,[(27,y),(36,y)],'#3e543f')
        line(d,[(31,33),(31,49)],'#a0a265')
    elif kind=='Explosion':
        radius=4+index*3;cx=32;cy=36-index
        for angle in range(0,360,30):
            a=math.radians(angle);r=radius*(.75+(angle//30%3)*.12)
            poly(d,[(cx,cy),(cx+math.cos(a)*r,cy+math.sin(a)*r),(cx+math.cos(a+.38)*radius*.63,cy+math.sin(a+.38)*radius*.63)],'#a54f3c',None)
        ellipse(d,(cx-radius*.6,cy-radius*.5,cx+radius*.6,cy+radius*.5),'#e4a65b')
        ellipse(d,(cx-radius*.3,cy-radius*.3,cx+radius*.3,cy+radius*.25),'#f1d58e')
        for j in range(6):rect(d,(cx+((j*13)%41)-20,cy-((j*7+index*3)%31),cx+((j*13)%41)-18,cy-((j*7+index*3)%31)+2),'#bea16a')
    elif kind=='Spark':
        for a in range(0,360,60):
            angle=math.radians(a+index*7);r=4+index*2;line(d,[(32+math.cos(angle)*3,32+math.sin(angle)*3),(32+math.cos(angle)*r,32+math.sin(angle)*r)],'#e9ce85',2)
    elif kind=='Blood':
        for j in range(10):
            x=32+round(math.cos(j*2.4)*(4+index*2));y=45+round(math.sin(j*2.4)*(2+index));rect(d,(x,y,x+2,y+1),'#944b43')
    elif kind=='Heal':
        y=43-index*3;rect(d,(28,y-7,35,y+6),'#afd190',INK);rect(d,(22,y-1,41,y+2),'#afd190',INK);rect(d,(30,y-5,32,y+4),'#e1dfa2')
    elif kind=='Muzzle':
        radius=5+index*2
        poly(d,[(32-radius,32),(29,29),(32,32-radius),(34,29),(32+radius,32),(35,34),(32,32+radius),(29,35)],'#e0a15c',None)
        rect(d,(29,29,34,34),'#f4d993')
    return im

def add(key,anim,frames):
    animations.setdefault(key,{})[anim]=[]
    for i,image in enumerate(frames):
        frame_key=f'{key}/{anim}/{i}'
        animations[key][anim].append(frame_key)
        entries.append((frame_key,image))

def draw_aim_arms(faction,weapon,anim,index,count,collision_only=False):
    """Independent shoulder, hands and gun, rotated by the runtime aim angle."""
    im=Image.new('RGBA',(96 if weapon=='PK' else 64,64));d=ImageDraw.Draw(im)
    p=PACIFIC_RIFLEMAN if faction=='Pacific' else PALETTES[faction]
    phase=index/max(1,count-1)
    recoil=round(-math.sin(phase*math.pi)*math.exp(-phase*4)*(2 if weapon in ('M240','PK') else 4)) if anim=='fire' else 0
    style=RELOAD_STYLES[weapon]
    loading=anim=='reload'
    magazine=not (loading and .18<phase<.69 and style in ('magazine','drum','belt'))
    cover_open=max(0,min(1,phase/.18,(.84-phase)/.18)) if loading and style=='belt' else 0
    break_open=max(0,min(1,phase/.2,(.86-phase)/.22)) if loading and style=='break' else 0
    bolt=max(0,math.sin((phase-.78)/.2*math.pi)) if loading and .78<phase<.98 else max(0,math.sin(phase*math.pi)) if anim=='fire' else 0
    # The pivot is (30,35); the barrel lies on y=35 and ends at x=62.
    uniform_limb(d,(26,30),(35,36),p['shade'],4,faction)
    uniform_limb(d,(30,32),(40+recoil,41),p['coat'],4,faction,p['lit'])
    if not collision_only:
        gun=weapon_image(weapon,magazine=magazine,cover_open=cover_open,break_open=break_open,bolt=bolt)
        im.alpha_composite(gun,(23+recoil,26))
        d=ImageDraw.Draw(im)
    rect(d,(37+recoil,38,40+recoil,41),'#8b8b6d',INK)
    rect(d,(38+recoil,38,40+recoil,39),'#c2c3a0')
    if loading:
        if style in ('magazine','drum'):
            if phase<.18:hand=(43,40+round(phase/.18*5))
            elif phase<.4:hand=(42-round((phase-.18)/.22*7),45+round((phase-.18)/.22*7))
            elif phase<.63:hand=(35+round((phase-.4)/.23*8),52-round((phase-.4)/.23*5))
            elif phase<.78:hand=(43,47-round((phase-.63)/.15*8))
            elif phase<.94:hand=(39+round(bolt*5),33)
            else:hand=(48,38)
            uniform_limb(d,(25,31),(hand[0]-2,hand[1]-1),p['shade'],4,faction)
            if not collision_only and .18<phase<.69:
                if style=='drum':
                    ellipse(d,(hand[0]-3,hand[1]-2,hand[0]+4,hand[1]+5),'#424f4e',INK)
                    ellipse(d,(hand[0]-1,hand[1],hand[0]+2,hand[1]+3),'#86917a')
                else:
                    poly(d,[(hand[0]-2,hand[1]-3),(hand[0]+2,hand[1]-3),(hand[0]+4,hand[1]+5),(hand[0],hand[1]+6)],'#53604f')
                    line(d,[(hand[0],hand[1]-2),(hand[0]+2,hand[1]+4)],'#a7b18d')
        elif style=='belt':
            if phase<.2:hand=(40+round(phase/.2*5),33-round(phase/.2*8))
            elif phase<.4:hand=(45-round((phase-.2)/.2*8),26+round((phase-.2)/.2*21))
            elif phase<.64:hand=(37+round((phase-.4)/.24*10),47-round((phase-.4)/.24*13))
            elif phase<.82:hand=(47-round((phase-.64)/.18*6),34-round((phase-.64)/.18*4))
            else:hand=(39+round(bolt*7),35)
            uniform_limb(d,(25,31),(hand[0]-2,hand[1]-1),p['shade'],4,faction)
            if not collision_only and .35<phase<.68:
                for j in range(5):
                    xx=hand[0]-8+j*2;yy=hand[1]-2+round(math.sin(j*.8+phase*4)*2)
                    rect(d,(xx,yy,xx+1,yy+3),'#d0b253',INK)
                    rect(d,(xx,yy,xx+1,yy),'#f0d57b')
        elif style=='break':
            if phase<.22:hand=(49+round(phase/.22*5),37+round(phase/.22*5))
            elif phase<.4:hand=(49-round((phase-.22)/.18*14),42+round((phase-.22)/.18*8))
            elif phase<.68:hand=(35+round((phase-.4)/.28*14),50-round((phase-.4)/.28*9))
            else:hand=(49,41-round((phase-.68)/.32*3))
            uniform_limb(d,(25,31),(hand[0]-2,hand[1]-1),p['shade'],4,faction)
            if not collision_only and .22<phase<.4:
                t=(phase-.22)/.18
                for j in range(2):
                    xx=46-round(t*13)+j*4;yy=33-round(t*8)+j
                    rect(d,(xx,yy,xx+3,yy+1),'#c49a55');rect(d,(xx,yy,xx,yy+1),'#e6c77f')
            if not collision_only and .4<phase<.7:
                for j in range(2):rect(d,(hand[0]-2+j*3,hand[1]-4,hand[0]-1+j*3,hand[1]+1),'#b26047',INK);rect(d,(hand[0]-2+j*3,hand[1],hand[0]-1+j*3,hand[1]+1),'#dac16e')
        else: # Fictional Uboyneg uses a visibly top-fed heavy-rifle action.
            hand=(40+round(math.sin(phase*math.pi)*5),34-round(math.sin(phase*math.pi)*7))
            uniform_limb(d,(25,31),(hand[0]-2,hand[1]-1),p['shade'],4,faction)
            if not collision_only and .22<phase<.73:
                for j in range(3):rect(d,(hand[0]-3+j*2,hand[1]-2,hand[0]-2+j*2,hand[1]+2),'#cfb572',INK)
        rect(d,(hand[0]-2,hand[1]-1,hand[0]+2,hand[1]+2),'#88916f',INK)
        rect(d,(hand[0],hand[1]-1,hand[0]+2,hand[1]),'#d0c8a0')
    else:
        rect(d,(48+recoil,36,51+recoil,39),'#8b8b6d',INK)
        rect(d,(49+recoil,36,51+recoil,37),'#c4c7a0')
        if not collision_only and anim=='fire' and .13<phase<.7:
            t=(phase-.13)/.57;xx=43+round(t*13);yy=32-round(math.sin(t*math.pi)*7)
            line(d,[(xx,yy),(xx+2,yy+1)],'#d7bd72',2)
    line(d,[(27,30),(30,31)],p['lit']);rect(d,(29,33,30,34),p['mark'])
    # Sleeve cuff stitching and glove knuckles accompany every gun pose.
    line(d,[(32,34),(34,35)],'#263c3e');rect(d,(34,36,35,36),p['lit'])
    rect(d,(38+recoil,40,40+recoil,40),'#4c6256')
    rect(d,(38+recoil,38,38+recoil,39),'#d5c7a2')
    rect(d,(40+recoil,39,41+recoil,39),'#565c56')
    if faction in MODERN_ARMIES:
        rifle_arms(d,faction,hand if loading else None,recoil)
    return im

def add_weapon_poses(faction):
    weapons=['Blade'] if faction=='Bandit' else WEAPONS
    for weapon in weapons:
        for anim,count in ANIMS.items():
            add(f'{faction}/{weapon}',anim,[draw_human(faction,weapon,anim,i,count) for i in range(count)])

def add_layered_poses(faction):
    poses = {**ANIMS, **CASUALTY_FRAMES, **FIELD_ACTIONS} if faction in MODERN_ARMIES else ANIMS
    if faction in MODERN_ARMIES:
        for gait in TRAVEL:
            for direction in ('','Turn'):
                poses['stride'+gait.title()+direction]=FRAMES
    bodies=[('Body','AK',False)]
    if faction in MODERN_ARMIES:bodies.append(('HeavyBody','AK',True))
    if faction=='BrokenBanner':bodies.append(('FlameBody','HeavyFlamethrower',True))
    for anim,count in poses.items():
        for body,gear,heavy in bodies:
            add(f'{faction}/{body}',anim,[draw_human(faction,gear,anim,i,count,body_only=True,heavy=heavy) for i in range(count)])
    for anim in TRAVEL:
        for body,gear,heavy in bodies:
            add(f'{faction}/{body}',anim+'Turn',[
                draw_human(faction,gear,anim,i,FRAMES,body_only=True,heavy=heavy,turn=True)
                for i in range(FRAMES)])
    if faction in MODERN_ARMIES:
        for weapon in HEAVY_WEAPONS:
            for anim,count in [('idle',1),('fire',8),('reload',24)]:
                add(f'{faction}/Arms/{weapon}',anim,[heavy_arms(faction,weapon,anim,i,count) for i in range(count)])
    for weapon in WEAPONS:
        if weapon=='Blade':continue
        for anim,count in [('idle',8),('fire',8),('reload',24)]:
            add(f'{faction}/Arms/{weapon}',anim,[draw_aim_arms(faction,weapon,anim,i,count) for i in range(count)])

def pack_tiles(columns):
    # Share identical visual tiles, not repeated animation timings. Weaponless
    # wounded poses and the separately drawn torso would otherwise duplicate
    # thousands of full RGBA cells while remaining visually identical.
    unique=[];coordinates={};packed={}
    for key,frame in entries:
        family=key.split('/')[0]
        material=family in PALETTES or family in ('Monster','Sandbag','Crate','PK','Trolley','Grenade')
        contour=None
        if material and '/Arms/' not in key:
            contour='fine' if family in PALETTES or family in ('Monster','PK') else 'full'
        digest=(material,contour,hashlib.sha256(frame.tobytes()).digest())
        if digest not in packed:
            packed[digest]=len(unique)
            unique.append(finish_sprite(frame,outline=contour) if material else frame)
        coordinates[key]=packed[digest]
    # Variable-width PK frames occupy two base cells. Every other pose still
    # occupies one 64-pixel cell and keeps its exact former world scale.
    placements=[];slots=0
    for frame in unique:
        span=math.ceil(frame.width/CELL)
        if slots%columns+span>columns:slots+=columns-slots%columns
        placements.append(((slots%columns)*CELL,(slots//columns)*CELL));slots+=span
    rows=math.ceil(slots/columns)
    atlas=Image.new('RGBA',(columns*CELL,rows*CELL))
    for frame,point in zip(unique,placements):
        atlas.alpha_composite(frame,point)
    frames={}
    for key,frame in entries:
        x,y=placements[coordinates[key]]
        arms='/Arms/' in key
        frames[key]={'x':x,'y':y,'w':frame.width,'h':frame.height,'px':30 if arms else 32,'py':35 if arms else 58}
    return atlas,frames,len(unique)

def build_pacific_atlas():
    entries.clear();animations.clear()
    add_weapon_poses('Pacific')
    add_layered_poses('Pacific')
    atlas,frames,tiles=pack_tiles(40)
    image='pacific-infantry.png'
    manifest={'image':image,'artRevision':ART_REVISION,'uniqueTiles':tiles,'frames':frames,'animations':animations}
    atlas.save(OUT/image,optimize=True)
    (OUT/'pacific-infantry.json').write_text(json.dumps(manifest,separators=(',',':')),encoding='utf8')
    print(json.dumps({'image':image,'frames':len(entries),'uniqueTiles':tiles,'width':atlas.width,'height':atlas.height}))

def build_banner_atlas():
    entries.clear();animations.clear()
    add_weapon_poses('BrokenBanner')
    add_layered_poses('BrokenBanner')
    for anim in ('idle','walk','run','death'):
        count=ANIMS[anim]
        add('BrokenBanner/Runner',anim,[banner_runner(anim,i,count) for i in range(count)])
    atlas,frames,tiles=pack_tiles(40)
    image='banner-infantry.png'
    manifest={'image':image,'artRevision':'309','uniqueTiles':tiles,'frames':frames,'animations':animations}
    atlas.save(OUT/image,optimize=True)
    (OUT/'banner-infantry.json').write_text(json.dumps(manifest,separators=(',',':')),encoding='utf8')
    print(json.dumps({'image':image,'frames':len(entries),'uniqueTiles':tiles,'width':atlas.width,'height':atlas.height}))

def build(atlas_only=False):
    ANIMATION_FPS.update(fall=28,rise=40,crawl=16,proneDeath=24,bandage=16,rescue=16,toss=40,tossMove=40)
    for gait in TRAVEL:
        for direction in ('','Turn'):
            ANIMATION_FPS['stride'+gait.title()+direction]=ANIMATION_FPS[gait]
    standard_factions=[faction for faction in PALETTES if faction not in ('Pacific','BrokenBanner')]
    for faction in standard_factions:
        add_weapon_poses(faction)
    for faction in standard_factions:
        if faction!='Bandit':add_layered_poses(faction)
    for anim,count in ANIMS.items():add('Monster',anim,[draw_monster(anim,i,count) for i in range(count)])
    for name in ['Sandbag','Crate','PK','Floor','Wall','Grenade']:add(name,'idle',[prop(name)])
    add('Trolley','idle',[prop('Trolley',i) for i in range(4)])
    for name,count in [('Explosion',8),('Spark',5),('Blood',5),('Heal',5),('Muzzle',4)]:add(name,'idle',[prop(name,i) for i in range(count)])
    # Keep both edges below the 8192px texture limit after adding the new action strips.
    atlas,frames,tiles=pack_tiles(122)
    muzzles={w:{'x':62,'y':35} for w in RELOAD_STYLES}
    for w,x in {'Uboyneg':61,'M7':61,'USAS12':61,'DoubleBarrel':58,'Toz':58,'Varlet':57,'RiotSMG':55}.items():muzzles[w]['x']=x
    muzzles['PK']={'x':85,'y':35}
    reload_phases={
        'magazine':[{'end':.18,'action':'unseat'},{'end':.4,'action':'remove'},{'end':.63,'action':'draw-new'},{'end':.78,'action':'insert'},{'end':1,'action':'charge'}],
        'drum':[{'end':.18,'action':'unlock-drum'},{'end':.4,'action':'remove'},{'end':.63,'action':'draw-new'},{'end':.78,'action':'insert'},{'end':1,'action':'charge'}],
        'belt':[{'end':.2,'action':'open-cover'},{'end':.4,'action':'remove-belt'},{'end':.64,'action':'lay-new-belt'},{'end':.82,'action':'close-cover'},{'end':1,'action':'charge'}],
        'break':[{'end':.22,'action':'break-open'},{'end':.4,'action':'eject-cases'},{'end':.68,'action':'insert-shells'},{'end':1,'action':'close-breech'}],
        'single':[{'end':.22,'action':'open-action'},{'end':.73,'action':'load-cartridges'},{'end':1,'action':'close-action'}],
    }
    manifest={'image':'pixel-atlas.png','cell':CELL,'pixelArt':True,'authoring':'Original pixel primitive source in tools/draw-assets.py and tools/field_infantry.py; no input assets','artRevision':ART_REVISION,'animationFPS':ANIMATION_FPS,'gaitTravel':TRAVEL,'reloadStyles':RELOAD_STYLES,'reloadPhases':reload_phases,'weaponMuzzles':muzzles,'uniqueTiles':tiles,'logicalFrameCount':len(entries),'frames':frames,'animations':animations}
    atlas.save(OUT/'pixel-atlas.png',optimize=True)
    (OUT/'pixel-atlas.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')),encoding='utf8')
    print(json.dumps({'frames':len(entries),'uniqueTiles':tiles,'width':atlas.width,'height':atlas.height,'pngBytes':(OUT/'pixel-atlas.png').stat().st_size,'sha256':hashlib.sha256((OUT/'pixel-atlas.png').read_bytes()).hexdigest()}))
    if atlas_only:return
    # Native contact sheet: original art on a neutral background, no post-editing.
    preview=Image.new('RGB',(960,112*len(PALETTES)+32),'#1d2d36');d=ImageDraw.Draw(preview)
    for row,faction in enumerate(PALETTES):
        d.text((12,row*112+12),faction,fill='#dbc68d')
        for col,anim in enumerate(['idle','walk','run','fire','reload','melee','wounded','death','heal','victory','grenade']):
            weapon='Blade' if faction=='Bandit' else ('M240' if col%3==0 else 'AK')
            frame=draw_human(faction,weapon,anim,ANIMS[anim]//2,ANIMS[anim]).resize((96,96),Image.Resampling.NEAREST)
            preview.paste(frame,(100+col*76,row*112+5),frame)
            if row==0:d.text((102+col*76,99),anim[:6],fill='#8eaeac')
    preview.save(OUT/'contact-sheet.png')
    weapon_sheet=Image.new('RGB',(1024,1184),'#1c2c33');wd=ImageDraw.Draw(weapon_sheet)
    for idx,weapon in enumerate(WEAPONS):
        col=idx%2;row=idx//2;x=col*512+10;y=row*160+12
        wd.text((x,y),weapon,fill='#ddc68e')
        source=weapon_image(weapon);gun=source.resize((source.width*6,source.height*6),Image.Resampling.NEAREST)
        weapon_sheet.paste(gun,(x+16,y+7),gun)
    weapon_sheet.save(OUT/'weapon-detail-sheet.png')
    reload_sheet=Image.new('RGB',(1536,600),'#1a2b34');rd=ImageDraw.Draw(reload_sheet)
    for row,weapon in enumerate(['AK','DoubleBarrel','VAL','M240','PK']):
        rd.text((8,row*120+2),weapon+' / '+RELOAD_STYLES[weapon],fill='#d8c587')
        for col in range(8):
            idx=round(col/7*23)
            pose=Image.new('RGBA',(96 if weapon=='PK' else 64,64))
            pose.alpha_composite(draw_human('Normal',weapon,'idle',0,8,body_only=True))
            arms=draw_aim_arms('Normal',weapon,'reload',idx,24)
            pose.alpha_composite(arms,(2,0))
            pose=pose.resize((round(pose.width*1.75),112),Image.Resampling.NEAREST)
            reload_sheet.paste(pose,(col*192,row*120+8),pose)
    reload_sheet.save(OUT/'reload-contact-sheet.png')
    # Original pixel helmet crest for the desktop window and executable.
    icon=Image.new('RGBA',(64,64));ic=ImageDraw.Draw(icon)
    rect(ic,(4,4,59,59),'#15272d');rect(ic,(7,7,56,56),'#d5ae61');rect(ic,(10,10,53,53),'#263e41')
    poly(ic,[(17,29),(20,18),(27,14),(40,14),(47,20),(49,31),(44,33),(44,45),(39,49),(24,49),(20,43),(20,33)],'#73837a')
    rect(ic,(19,28,48,32),'#101f27');rect(ic,(23,34,41,38),'#142b31');rect(ic,(24,35,30,36),'#81c0c6');rect(ic,(35,35,40,36),'#81c0c6')
    rect(ic,(26,42,38,47),'#394e50');rect(ic,(28,42,36,43),'#a99769');line(ic,[(23,21),(27,18),(39,18)],'#b3bd9f',2)
    rect(ic,(13,50,50,53),'#d5ae61');rect(ic,(13,54,17,56),'#a75c44');rect(ic,(46,54,50,56),'#a75c44')
    icon.resize((256,256),Image.Resampling.NEAREST).save(OUT/'icon.png')
    icon.resize((256,256),Image.Resampling.NEAREST).save(OUT/'icon.ico',format='ICO',sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])

if __name__=='__main__':
    import argparse
    parser=argparse.ArgumentParser(description='Build Rustline original pixel artwork.')
    modes=parser.add_mutually_exclusive_group()
    modes.add_argument('--atlas-only',action='store_true',help='update runtime atlases without preview sheets')
    modes.add_argument('--pacific-only',action='store_true',help='update the Pacific infantry atlas without rebuilding the main atlas')
    modes.add_argument('--banner-only',action='store_true',help='build the Broken Banner animation bank only')
    args=parser.parse_args()
    if not args.pacific_only and not args.banner_only:build(atlas_only=args.atlas_only)
    if not args.banner_only:build_pacific_atlas()
    if not args.pacific_only:build_banner_atlas()
