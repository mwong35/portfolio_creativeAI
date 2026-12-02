"""Render The Shape of a Delay using Pillow and FFmpeg."""
from array import array
from functools import lru_cache
from math import cos, exp, pi, sin
from pathlib import Path
import os
import random
import subprocess
import sys
import tempfile
import wave

from PIL import Image, ImageDraw, ImageFont

W, H, FPS, DURATION = 1440, 810, 24, 44
HERE = Path(__file__).resolve().parent
TAU = 2*pi
CAPTIONS = (
    (0, 'THE SHAPE OF A DELAY', 'An instrument measures the time between knocks.'),
    (9, 'CLOCK', 'It draws each interval as an identical fold.'),
    (18, 'INTERRUPTION', 'One knock arrives late. The extra time changes the shape.'),
    (28, 'DUPLICATE', 'A corrected copy keeps the count and flattens the delay.'),
    (37, 'ARCHIVE', 'Keep both copies. Only one holds the hesitation.'),
)
FONT_ROOT = Path('/System/Library/Fonts/Supplemental')
PALE = (238, 229, 204)
COPPER = (220, 147, 111)
MIST = (158, 173, 173)
BG = (20, 28, 33)

@lru_cache
def font(size, role='BOLD'):
    default = {'BOLD':'Arial Bold.ttf','MONO':'Courier New.ttf','REGULAR':'Arial.ttf'}
    return ImageFont.truetype(os.environ.get('FILM_FONT_'+role, str(FONT_ROOT/default[role])),size)

def smooth(t):
    t = min(1,max(0,t))
    return t*t*(3-2*t)

def mix(a, b, t):
    return a+(b-a)*t

def blend(a,b,t):
    return tuple(round(x+(y-x)*t) for x,y in zip(a,b))

def background():
    canvas=Image.new('RGB',(W,H),BG)
    draw=ImageDraw.Draw(canvas)
    for y in range(H):
        draw.line((0,y,W,y),fill=blend((34,46,53),(15,22,27),y/H))
    rng=random.Random(122)
    for _ in range(23000):
        x,y=rng.randrange(W),rng.randrange(H)
        n=rng.randint(-4,5)
        draw.point((x,y),tuple(c+n for c in canvas.getpixel((x,y))))
    return canvas

BASE=background()

def camera(point,yaw,pitch,center,scale):
    x,y,z=point
    a=x*cos(yaw)-z*sin(yaw)
    b=x*sin(yaw)+z*cos(yaw)
    vertical=y*cos(pitch)-b*sin(pitch)
    depth=y*sin(pitch)+b*cos(pitch)
    distance=11-depth
    return (center[0]+a*scale/distance,center[1]-vertical*scale/distance,depth)

def make_ribbon(local, amount):
    rows=[]
    for n in range(161):
        u=n/160
        pause=exp(-((u-.62)/.085)**2)*amount
        phase=TAU*(4.35*u-.105*local-.78*pause)
        x=(u-.5)*9.4
        anchor_y=.72*sin(phase)+.95*pause
        anchor_z=.95*cos(phase*.62)-.75*pause
        across=[]
        for j in range(7):
            v=j/6-.5
            y=anchor_y+v*(1.1+pause*.35)*cos(phase*.43)
            z=anchor_z+v*1.25*sin(phase*.43)
            across.append((x,y,z))
        rows.append(across)
    return rows

def ribbon_faces(rows,yaw,pitch,center,scale,warm=False):
    projected=[[camera(p,yaw,pitch,center,scale) for p in row] for row in rows]
    faces=[]
    for i in range(len(projected)-1):
        pause=exp(-((i/160-.622)/.085)**2)
        for j in range(len(projected[0])-1):
            face=[projected[i][j],projected[i+1][j],projected[i+1][j+1],projected[i][j+1]]
            v1=(face[1][0]-face[0][0],face[1][1]-face[0][1])
            v2=(face[3][0]-face[0][0],face[3][1]-face[0][1])
            light=.46+.24*sin(i*.15+j*.51)+.12*sin(j*.87)
            light+=.08 if v1[0]*v2[1]-v1[1]*v2[0]>0 else -.08
            base=blend((51,89,105),(210,227,210),max(0,min(1,light)))
            if warm:
                base=blend(base,COPPER,pause*.88)
            faces.append((sum(v[2] for v in face)*.25,[(v[0],v[1]) for v in face],base,i,j))
    return faces

def frame(t):
    idx=max(i for i,(start,_,_) in enumerate(CAPTIONS) if t>=start)
    start,title,caption=CAPTIONS[idx]
    local=t-start
    draw_image=BASE.copy()
    d=ImageDraw.Draw(draw_image)
    d.line((68,63,W-68,63),fill=(91,111,114),width=1)
    d.text((70,35),'STUDY FOR TWO COPIES',font=font(17,'MONO'),fill=MIST)
    d.text((W-70,35),f'{idx+1:02d} / 05',font=font(17,'MONO'),fill=MIST,anchor='ra')
    d.text((68,666),title,font=font(42),fill=PALE)
    d.text((70,730),caption,font=font(25,'REGULAR'),fill=MIST)
    d.line((69,785,W-70,785),fill=(91,111,114))
    d.line((69,785,69+(W-139)*t/DURATION,785),fill=COPPER,width=3)
    yaw=mix(-.29,.27,smooth(t/42))+.09*sin(t*.18)
    pitch=.28+.12*cos(t*.10)
    local_wave=t*.50
    amount=0 if t<18 else smooth((t-18)/4.2)
    display=[]
    if idx<3:
        center=(W*.50,H*.49)
        display+=ribbon_faces(make_ribbon(local_wave,amount),yaw,pitch,center,1330,warm=idx==2)
    else:
        separation=smooth(local/2.7) if idx==3 else 1.0
        for shift,extent in [(.89*separation,amount),(-.89*separation,amount*(1-separation))]:
            center=(W*.50,H*.49-124*shift)
            display+=ribbon_faces(make_ribbon(local_wave,extent),yaw,pitch,center,1200,warm=extent>.5)
        if separation>.70:
            d.text((W-76,229),'ORIGINAL',font=font(16,'MONO'),fill=COPPER,anchor='ra')
            d.text((W-76,511),'CORRECTED',font=font(16,'MONO'),fill=MIST,anchor='ra')
    for _,polygon,paint,i,j in sorted(display,key=lambda face:face[0]):
        d.polygon(polygon,fill=paint)
        if i%10==0 or j==0:
            d.line(polygon[:2],fill=blend(paint,PALE,.33),width=1)
    if idx in (1,2):
        for j in range(5):
            x=222+j*243
            d.line((x,565,x,590),fill=MIST)
            d.text((x,603),str(j+1).zfill(2),font=font(16,'MONO'),fill=MIST,anchor='ma')
    return draw_image

def soundtrack(path):
    rate=48000
    stream=array('h')
    rng=random.Random(86)
    arrivals=[2.1,4.2,6.3,9.2,11.3,13.4,15.5,18.2,20.3,24.0,26.1,28.2,30.3,32.4,34.5,36.6,38.7,40.8]
    for i in range(rate*DURATION):
        t=i/rate
        while len(arrivals)>1 and t>=arrivals[1]:
            arrivals.pop(0)
        since=t-arrivals[0]
        hit=0 if since<0 else exp(-since/.19)*(.18*sin(TAU*152*t)+.052*sin(TAU*317*t))
        envelope=min(1,t/1.2,(DURATION-t)/1.9)
        bed=.049*sin(TAU*53*t+.31*sin(.3*t))+.028*sin(TAU*79.5*t)+.007*rng.uniform(-1,1)
        stream.append(round(32767*envelope*(bed+hit)))
        stream.append(round(32767*envelope*(.87*bed+.89*hit)))
    if sys.byteorder=='big':
        stream.byteswap()
    with wave.open(str(path),'wb') as out:
        out.setparams((2,2,rate,0,'NONE','not compressed'))
        out.writeframes(stream.tobytes())

def main():
    with tempfile.TemporaryDirectory() as tmp:
        sound=Path(tmp)/'track.wav'
        soundtrack(sound)
        output=HERE/'the-shape-of-a-delay.mp4'
        with subprocess.Popen([
            'ffmpeg','-y','-v','error','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}',
            '-framerate',str(FPS),'-i','-','-i',str(sound),'-c:v','libx264','-preset','fast','-crf','19',
            '-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart',str(output)
        ],stdin=subprocess.PIPE) as ffmpeg:
            for i in range(DURATION*FPS):
                ffmpeg.stdin.write(frame(i/FPS).tobytes())
            ffmpeg.stdin.close()
            if ffmpeg.wait():
                raise SystemExit('FFmpeg failed.')
    frame(33.7).save(HERE/'poster.jpg',quality=92)

if __name__=='__main__':
    main()
