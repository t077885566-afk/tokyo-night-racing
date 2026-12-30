"""AKARI wedge supercar: blender -b --factory-startup --python build.py -- <out.glb> <preview prefix> [draft|final] [views]

Original design, no maker's badge or name. Space: -y = forward, x = car left, z = up, metres.
Fixed by the game's physics: 4.40 x 1.88 m, wheelbase 2.64 m, wheel radius 0.342 m.
Node and material names match what src/c1/look.js looks up (FrontL, SpinFrontL, Lacquer, Led, ...)."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
# ---- lower body: feature lines from nose to tail, creased between, smooth along ------------------
#       y      zb   xb |  sill       waist      shoulder    deck       centre | plan rake
K=[(-2.175,.150,.62, .72,.195, .760,.255, .735,.315, .42,.345, .350,.260),
   (-2.060,.118,.76, .845,.185, .890,.300, .868,.415, .50,.415, .415,.205),
   (-1.800,.115,.80, .912,.185, .938,.380, .897,.620, .55,.545, .518,.120),
   (-1.520,.115,.82, .915,.190, .940,.445, .904,.757, .58,.694, .612,.050),
   (-1.250,.115,.82, .910,.190, .938,.465, .902,.792, .60,.746, .684,.020),
   ( -.930,.115,.82, .908,.180, .902,.445, .875,.772, .66,.752, .738,.000),
   ( -.500,.115,.82, .912,.180, .856,.440, .855,.752, .74,.772, .775,.000),
   (  .050,.115,.82, .918,.185, .832,.480, .862,.765, .75,.800, .805,.000),
   (  .500,.115,.82, .924,.195, .880,.520, .900,.815, .73,.842, .850,.000),
   (  .950,.120,.82, .926,.205, .938,.540, .928,.868, .70,.880, .888,.000),
   ( 1.400,.130,.82, .925,.215, .942,.560, .928,.872, .68,.872, .880,.000),
   ( 1.780,.180,.78, .905,.300, .936,.575, .912,.822, .67,.822, .830,-.030),
   ( 2.060,.250,.72, .860,.380, .912,.585, .885,.758, .66,.765, .774,-.090),
   ( 2.150,.300,.66, .810,.420, .880,.590, .858,.732, .64,.741, .750,-.120)]
def section(s):
    y,zb,xb,xs,zs,xw,zw,xh,zh,xd,zd,zc,rk=curve(K,s);P=[(0,zb),(xb,zb),(xs,zs),(xw,zw),(xh,zh),(xd,zd),(0,zc)];bulge=[0,.002,.005,.007,.003,.009];N=[2,2,4,6,4,5];out=[]
    for (a,b),bu,n in zip(zip(P,P[1:]),bulge,N):
        dx,dz=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dz)
        for i in range(n):t=i/n;h=4*t*(1-t)*bu;out.append((a[0]+dx*t+dz/l*h,a[1]+dz*t-dx/l*h))
    out.append(P[-1]);tuck=.62*max(0,min(1,(y-1.75)/.40));w=lambda x,z:y+rk*(abs(x)/.9)**1.5-tuck*max(0,.66-z)
    r=[Vector((x,w(x,z),z)) for x,z in out];return r+[Vector((-p.x,p.y,p.z)) for p in r[-2:0:-1]]
SM=np.linspace(0,len(K)-1,76);rows=[section(s) for s in SM];v,f=ring(rows);n=len(rows[0]);h=n//2
for base,flip in((0,0),((len(rows)-1)*n,1)): # close nose and tail with rows across the car
    for j in range(h):
        a,b,c,d=base+j,base+j+1,base+(n-j-1)%n,base+(n-j)%n
        q=[i for k,i in enumerate((a,b,c,d)) if i not in(a,b,c,d)[:k]]
        if len(q)>2:f.append(tuple(q))
body=mesh('body',v,f,['Lacquer','Black'],angle=22)
kit.SKIN=tree(body)
SILL=[(q[4].y,q[4].z) for q in rows];WAIST=[(q[8].y,q[8].z) for q in rows]
for q in body.data.polygons: # black below the sill line; the tail closes along the same height
    c=q.center;z=min(SILL,key=lambda k:abs(k[0]-c.y))[1]
    if q.normal.y>.75 and c.y>1.7:z=SILL[-1][1]
    if c.y>1.55 and c.z<min(WAIST,key=lambda k:abs(k[0]-c.y))[1]-.002:q.material_index=1
    if c.z<.150 or (c.y>-.98 and c.z<z-.002):q.material_index=1
for s in(1,-1):
    for y in(-AX,AX):
        prof=[(y+a,WR+b) for a,b in ARCH];carve(body,*ring([[Vector((s*x,q[0],q[1])) for q in prof] for x in(1.3,.725)],True))

# ---- glass house ----------------------------------------------------------------------------------
from cabin import C
CS=np.linspace(0,len(C)-1,57);NS,NT=8,10;gv,gf,gm=[],[],[]
def glassrow(s):
    xb,yb,zb,xe,ye,ze,yc,zc=curve(C,s);b,e,c=Vector((xb,yb,zb-.05)),Vector((xe,ye,ze)),Vector((0,yc,zc));r=[]
    for i in range(NS): # rows lean, so the rear window edge sweeps back with the roof
        t=i/NS;q=curve(C,max(0,s-1.15*(1-t)*math.exp(-((s-4.6)/1.15)**2)));p=Vector((q[0],q[1],q[2]-.05)).lerp(Vector(q[3:6]),t);p.x+=.022*4*t*(1-t)*min(1,(ze-zb)*4);r.append(p)
    for i in range(NT+1):t=i/NT;p=e.lerp(c,t);p.y=ye+(yc-ye)*math.sin(t*math.pi/2);p.z+=.012*4*t*(1-t);r.append(p)
    return r+[Vector((-p.x,p.y,p.z)) for p in r[-2::-1]]
G=[glassrow(s) for s in CS];m=len(G[0])
for i in range(len(G)-1):
    s=(CS[i]+CS[i+1])/2
    for j in range(m-1):
        k=min(j,m-2-j);side=k<NS;gf.append((i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j));a=2
        if side:a=0 if s>4.95 else 2 if k==NS-1 or s>4.7 or s<.25 else 1
        else:
            t=(k-NS+.5)/NT
            if s<3.0:a=1 if t>.12 and s>.12 and s<2.88 else 2
            elif s<4.6:a=0
            else:a=0
        gm.append(a)
gv=[p for r in G for p in r];cabin=mesh('cabin',gv,gf,['Lacquer','Glass','Gloss'],gm,angle=26,normals=False)
CAB=tree(cabin)
# ---- openings and creases ------------------------------------------------------------------------
F,B,D=(0,1,0),(0,-1,0),(0,0,-1)
def openings(s):
    X=lambda p,y=-3:[(s*a,y,b) for a,b in p]
    carve(body,*cutter(X([(-.30,.170),(.68,.158),(.825,.205),(.800,.312),(.40,.285),(0,.262),(-.30,.262)]),F,.20,taper=.80))      # front intake
    carve(body,*cutter([(s*a,b,2) for a,b in((.50,-2.00),(.79,-1.86),(.868,-1.70),(.842,-1.68),(.735,-1.79),(.52,-1.935))],D,.030)) # lamp slash
    side=lambda p,dep,tp:carve(body,*cutter([(s*2,a,b) for a,b in p],(-s,0,0),dep,taper=tp))
    side([(.36,.42),(.60,.325),(.86,.345),(.885,.60),(.895,.795),(.72,.805),(.56,.70)],.17,.78)                      # shoulder scoop
    side([(-.875,.40),(-.80,.36),(-.72,.60),(-.76,.655),(-.84,.63)],.035,.85)                                         # front wing outlet
    carve(body,*cutter([(s*a,b,2) for a,b in((.33,-1.66),(.53,-1.58),(.56,-1.32),(.44,-1.24))],D,.035,taper=.9))       # bonnet vent
openings(-1) # one side only, then mirrored: exact symmetry and half the boolean work
select(body);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.bisect(plane_co=(0,0,0),plane_no=(1,0,0),clear_outer=True);bpy.ops.object.mode_set(mode='OBJECT')
_m=body.modifiers.new('m','MIRROR');_m.use_clip=True;_m.merge_threshold=.0005;bpy.ops.object.modifier_apply(modifier='m')
carve(body,*cutter([(a,3,b) for a,b in((-.70,.40),(-.850,.560),(-.835,.708),(-.40,.732),(.40,.732),(.835,.708),(.850,.560),(.70,.40))],B,.05,taper=.98)) # whole tail recessed
carve(cabin,*[(v,f) for v,f in [ring([[Vector((x,y,2)) for x,y in p],[hit((x,y,2),D,CAB)+Vector((0,0,-.05)) for x,y in p]],True)] for p in [[(-.33,.93),(.33,.93),(.40,1.15),(.36,1.62),(-.36,1.62),(-.40,1.15)]]][0]) if False else None

# doors
DOORS=os.environ.get('AKARI_DOORS','1')!='0' # 0: one-piece body, the source for the cockpit's bonnet and shoulders
import doors
leaves=doors.cut(body,cabin) if DOORS else []
# engine cover: raised hexagonal louvres over the rear deck
HEX=lambda y:.40-.11*max(0,abs(y-1.02)-.16)/.20
_v=[hit((HEX(y)*u,y,2),D,CAB)+Vector((0,0,.005)) for y in np.linspace(.66,1.38,13) for u in np.linspace(-1,1,11)]
mesh('window',_v,[(i*11+j,i*11+j+1,i*11+j+12,i*11+j+11) for i in range(12) for j in range(10)],'Gloss',normals=False)
line([(HEX(y)*u,y,2) for u,ys in((-1,(.66,.86,1.18,1.38)),(1,(1.38,1.18,.86,.66))) for y in ys],D,.008,'Carbon',skin=CAB,cyclic=True)
for i in range(4):
    y=.74+i*.145;w=HEX(y+.04)-.05;c=hit((0,y,2),D,CAB);l=.10
    slab([(-w,y,c.z+.022),(w,y,c.z+.022),(w-.02,y+l,c.z+.004),(-w+.02,y+l,c.z+.004)],(0,.1,1),.008,'Carbon')
def details(s):
    X=lambda a,b,c:(s*a,b,c);N=(-s,0,0)
    # Front: blades in the intake, stepped splitter and corner canards.
    for x in(.10,.30,.50,.68): # slanted blades across the full-width intake
        b,t=hit(X(x,-3,.172),F),hit(X(x+.07,-3,.285),F);slab([b,t,t+Vector((0,.09,0)),b+Vector((0,.09,0))],(s,0,0),.011,'Lacquer')
    slab([X(0,-2.215,.096),X(.36,-2.188,.096),X(.71,-2.092,.096),X(.912,-1.90,.096),X(.912,-1.735,.096),X(0,-1.735,.096)],(0,0,1),.008,'Lacquer')
    slab([X(0,-2.200,.104),X(.36,-2.175,.104),X(.70,-2.08,.104),X(.90,-1.90,.104),X(.90,-1.735,.104),X(0,-1.735,.104)],(0,0,1),.016,'Carbon')
    slab([X(.70,-2.095,.12),X(.90,-1.905,.12),X(.915,-1.80,.225),X(.885,-1.86,.225),X(.72,-2.06,.17)],(-s*.7,.7,0),.012,'Lacquer')
    # Lamps: three stacked strokes, the AKARI signature, repeated at the tail.
    for a,b in(((.54,-1.962),(.765,-1.842)),((.775,-1.83),(.852,-1.70)),((.64,-1.875),(.745,-1.812))):
        p=[hit(X(a[0]+(b[0]-a[0])*i/6,a[1]+(b[1]-a[1])*i/6,2),D)+Vector((0,0,-.010)) for i in range(7)];tube(p,.0062,'Head')
    for q in((.70,-1.868),(.765,-1.79)):box(hit(X(*q,2),D)+Vector((0,0,-.017)),(.034,.045,.016),'Chrome',rot=(.25,0,s*.5),bevel=.004)
    lamp=lambda x,z:Vector((s*x,hit(X(x,3,z),B).y-.012,z))
    for q,w in((((.17,.690),(.40,.686),(.62,.668),(.74,.682),(.862,.690)),.0095),(((.62,.668),(.72,.628),(.862,.592)),.0095),(((.735,.655),(.862,.645)),.0070)):tube([lamp(*k) for k in q],w,'Led')
    # Bonnet and flank creases, shut lines.
    line([X(.16,-2.1,2),X(.26,-1.9,2),X(.60,-1.45,2),X(.70,-1.19,2)],D,.0028);line([X(.70,-1.19,2),X(.40,-1.30,2),X(0,-1.36,2)],D,.0028)
    if not DOORS:
        line([X(2,-.735,.745),X(2,-.79,.50),X(2,-.70,.225),X(2,.33,.225),X(2,.37,.48),X(2,.40,.70),X(2,.34,.775)],N,.0030);line([X(2,-.735,.745),X(2,-.40,.748),X(2,.34,.775)],N,.0026)
    hung=len(parts);box(hit(X(2,.20,.665),N),(.010,.13,.018),'Gloss',rot=(.10,0,0),bevel=.004)
    for o in parts[hung:]:o['g']=('DoorL' if s>0 else 'DoorR') if DOORS else 'Body'
    # Sill blade.
    slab([X(.80,-.90,.118),X(.925,-.84,.118),X(.935,.70,.118),X(.925,.88,.118),X(.80,.90,.118)],(0,0,1),.014,'Carbon');slab([X(.80,.20,.109),X(.944,.24,.109),X(.948,.90,.109),X(.80,.90,.109)],(0,0,1),.008,'Lacquer');slab([X(.925,-.20,.125),X(.932,.72,.125),X(.930,.90,.30),X(.926,.80,.24)],N,.012,'Lacquer')
    # Scoop vane and carbon surround.
    for i in range(5): # gills
        z=.425+i*.082;y=.40+(z-.40)*.72;a,b=hit(X(2,y+.03,z+.02),N),hit(X(2,.885,z-.035),N);n=Vector(N);slab([a+n*.012,b+n*.012,b+n*.12,a+n*.03],(0,-.25,1),.013,'Carbon')
    line([X(2,a,b) for a,b in((.36,.42),(.60,.325),(.86,.345),(.885,.60),(.895,.795),(.72,.805),(.56,.70))],N,.0055,'Carbon',cyclic=True)
    # Arch lips.
    for y in(-AX,AX):
        a=[(y+q[0]*1.018,WR+q[1]*1.018) for q in ARCH if WR+q[1]>.16];a.sort(key=lambda q:math.atan2(q[1]-WR+.3,q[0]-y));line([X(2,*q) for q in a],N,.0065,'Carbon')
    # Mirrors on twin stalks, carried by the doors.
    hung=len(parts)
    for dz in(0,.022):tube([X(.74,-.60,.785+dz*.6),X(.84,-.60,.835+dz),X(.90,-.585,.865+dz)],.0058,'Carbon')
    m0=[(.865,.838),(.875,.915),(.925,.940),(1.030,.918),(1.045,.875),(1.010,.835)];c=Vector((.955,0,.885));shell=[]
    for y,k in((-.690,.45),(-.665,.78),(-.600,1.0),(-.520,1.0),(-.512,.94)):shell.append([X(c.x+(a-c.x)*k,y,c.z+(b-c.z)*k) for a,b in m0])
    mesh('mirror',*ring(shell,True),'Lacquer',bevel=.004,angle=40);slab([X(c.x+(a-c.x)*.88,-.511,c.z+(b-c.z)*.88) for a,b in m0],(0,1,0),.003,'Chrome',bevel=0)
    for o in parts[hung:]:o['g']=('DoorL' if s>0 else 'DoorR') if DOORS else 'Body'
    # Tail: a solid bumper. A long shelf slopes back from under the lamps, folds down at the
    # knee and tucks in below; three ridges a side run over it, edged in body colour.
    R=lambda x:-.36*(x/.88)**3;prof=((1.90,.610),(2.150,.468),(2.118,.225),(1.80,.150),(1.70,.150),(1.70,.60))
    mesh('bumper',*ring([[X(x,y+R(x),z) for y,z in prof] for x in np.linspace(.235,.885,14)],True),'Black',angle=20,bevel=.006)
    for x in(.255,.485,.715):
        P=lambda y,z:X(x+(z-.3)*.10,y+R(x),z);slab([P(1.90,.640),P(2.186,.482),P(2.150,.168),P(1.84,.128),P(1.84,.55)],(s,0,0),.014,'Carbon')
        slab([P(1.90,.644),P(2.193,.484),P(2.157,.163),P(1.84,.122),P(1.84,.158),P(2.128,.204),P(2.177,.474),P(1.90,.628)],(s,0,0),.020,'Lacquer')
both(details)
slab([(-.25,1.93,.455),(.25,1.93,.455),(.25,2.065,.235),(-.25,2.065,.235)],(0,-1,0),.02,'Carbon')
for cx in(-.145,0,.145): # hexagonal exhausts
    hx=lambda r,y:[(cx+math.cos(i/6*math.tau)*r,y,.335+math.sin(i/6*math.tau)*r*.85) for i in range(6)]
    mesh('exhaust',*ring([hx(.060,1.85),hx(.066,2.095),hx(.055,2.100),hx(.050,2.01)]),'Chrome',bevel=.003);mesh('bore',*ring([hx(.052,2.005),hx(.001,2.00)]),'Black')
mesh('diffuser',*ring([[(-.40,y,z),(.40,y,z),(.40,y,z+.02),(-.40,y,z+.02)] for y,z in((1.60,.120),(1.80,.140),(1.98,.185),(2.05,.225))],True),'Carbon')
wing=[] # thin full-width lip that carries the deck past the tail
for x in np.linspace(-.862,.862,33):
    u=abs(x)/.862;y0,z0,c=1.955-.095*u**2.5,.793-.018*u**3,.255-.045*u**3;wing.append([(x,y0+a*c,z0+b) for a,b in((0,-.010),(.12,.000),(.45,-.010),(.85,-.022),(1,-.016),(.995,-.030),(.80,-.048),(.40,-.040),(.10,-.026))])
mesh('wing',*ring(wing,True),'Lacquer',angle=35)
box((0,2.060,.545),(.35,.012,.166),'Gloss',bevel=.004)
# Roof scoop between two spines.
both(lambda s:line([(s*.30,.05,2),(s*.27,.45,2),(s*.31,.86,2)],D,.006,'Gloss',skin=CAB))
slab([(-.18,.14,1.128),(.18,.14,1.128),(.15,.62,1.130),(-.15,.62,1.130)],(0,0,1),.012,'Gloss')

wheels()
for o in leaves[::2]:clean(o)
def ready(node):
    """Previews only: AKARI_COCKPIT=<raw cockpit .glb> fills the cabin, AKARI_OPEN=0..1 opens the doors."""
    t=float(os.environ.get('AKARI_OPEN','0'));src=os.environ.get('AKARI_COCKPIT');bpy.context.view_layer.update()
    from mathutils.bvhtree import BVHTree
    def world(k,m=Matrix()):
        o=next(c for c in node[k].children if c.type=='MESH');q=m@o.matrix_world;return BVHTree.FromPolygons([q@v.co for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons]),o,q
    still=world('Body')
    for i in range(0,21,2):
        u=i/20;l=world('DoorL',doors.pose(1,u));hit_=still[0].overlap(l[0]);c=[l[2]@l[1].data.polygons[b].center for a,b in hit_]
        print('## clearance',u,'touching',len(set(b for a,b in hit_)),[[round(f(q[j] for q in c),2) for f in(min,max)] for j in range(3)] if c else '',flush=True)
    if src:
        old=set(S.objects);bpy.ops.import_scene.gltf(filepath=src);new=[o for o in S.objects if o not in old];bpy.context.view_layer.update()
        for o in new:
            if o.type=='MESH' and (o.name.split('.')[0] in('Shell_Paint','Shell_Glass','Shell_Band','Shell_Pillar','Shell_Seam','MirrorL','MirrorR')):o.hide_render=True
            if o.name in('DoorL.001','DoorR.001','DoorL','DoorR') and o not in node.values():o.matrix_world=doors.pose(1 if 'DoorL' in o.name else -1,t)@o.matrix_world
            if o.name.split('.')[0]=='Driver':o.location.x=-.36
    for k,s in(('DoorL',1),('DoorR',-1)):node[k].matrix_world=doors.pose(s,t)@node[k].matrix_world
finish(body,'Akari',(2.068,.545),{'DoorL':doors.HINGE(1),'DoorR':doors.HINGE(-1)} if DOORS else {},ready if DOORS else None)
