"""AKARI wedge supercar: blender -b --factory-startup --python build.py -- <out.glb> <preview prefix> [draft|final] [views]

Original design, no maker's badge or name. Space: -y = forward, x = car left, z = up, metres.
Fixed by the game's physics: 4.40 x 1.88 m, wheelbase 2.64 m, wheel radius 0.342 m.
Node and material names match what src/c1/look.js looks up (FrontL, SpinFrontL, Lacquer, Led, ...)."""
import bpy,sys,math
import numpy as np
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
A=sys.argv[sys.argv.index('--')+1:];OUT,PRE=A[0],A[1];FINAL=len(A)>2 and A[2]=='final';VIEWS=A[3].split(',') if len(A)>3 else None
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
AX,TR,WR=1.32,.813,.342
MAT={}
def material(name,color,rough,metal=0,emit=None,power=1,coat=0,alpha=1):
    m=bpy.data.materials.new(name);m.use_nodes=True;i=m.node_tree.nodes['Principled BSDF'].inputs
    i['Base Color'].default_value=(*color,1);i['Roughness'].default_value=rough;i['Metallic'].default_value=metal;i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.03;i['Alpha'].default_value=alpha
    if emit:i['Emission Color'].default_value=(*emit,1);i['Emission Strength'].default_value=power
    MAT[name]=m
material('Lacquer',(.56,.012,.018),.26,.25,coat=1);material('Glass',(.006,.008,.011),.04,coat=1);material('Black',(.012,.012,.013),.5);material('Gloss',(.006,.006,.007),.12,coat=.6);material('Carbon',(.022,.023,.025),.33,.2,coat=.5)
material('Rim',(.052,.054,.058),.3,.85);material('Chrome',(.5,.51,.53),.22,1);material('Tire',(.013,.013,.014),.86);material('Brake',(.75,.12,.015),.4);material('Head',(.9,.95,1),.2,emit=(.85,.93,1),power=9);material('Led',(.6,.01,.01),.3,emit=(1,0,.008),power=6);material('Ivory',(.75,.75,.7),.5)
parts=[]
def select(o):
    for x in bpy.context.selected_objects:x.select_set(False)
    o.select_set(True);bpy.context.view_layer.objects.active=o
def mesh(name,v,f,mats,idx=None,angle=30,group='Body',normals=True,bevel=0,seg=2):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(p) for p in v],[],f);me.validate();o=bpy.data.objects.new(name,me);S.collection.objects.link(o);select(o)
    for m in(mats if isinstance(mats,(list,tuple)) else [mats]):me.materials.append(MAT[m])
    if idx is not None and len(idx)==len(me.polygons):me.polygons.foreach_set('material_index',idx)
    if normals:
        bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=1e-5);bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
    if bevel:
        b=o.modifiers.new('b','BEVEL');b.width=bevel;b.segments=seg;b.limit_method='ANGLE';b.angle_limit=.5;bpy.ops.object.modifier_apply(modifier='b')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle));o['g']=group;parts.append(o);return o
def curve(keys,s): # smooth, never overshooting (monotone cubic) through rows of numbers at s=0,1,2..
    k=np.asarray(keys,float);n=len(k);d=np.diff(k,axis=0);m=np.zeros_like(k);m[1:-1]=np.where(d[:-1]*d[1:]>0,2*d[:-1]*d[1:]/np.where(d[:-1]+d[1:]==0,1,d[:-1]+d[1:]),0);m[0]=d[0];m[-1]=d[-1]
    i=min(n-2,int(s));t=s-i;return k[i]*(2*t**3-3*t*t+1)+m[i]*(t**3-2*t*t+t)+k[i+1]*(3*t*t-2*t**3)+m[i+1]*(t**3-t*t)
def ring(rows,cap=False): # list of closed sections -> faces
    n=len(rows[0]);f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(rows)-1) for j in range(n)]
    if cap:f+=[tuple(range(n)),tuple(range((len(rows)-1)*n,len(rows)*n))]
    return [p for r in rows for p in r],f
def both(fn):fn(1);fn(-1)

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
def tree(o):return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
SKIN=tree(body)
SILL=[(q[4].y,q[4].z) for q in rows];WAIST=[(q[8].y,q[8].z) for q in rows]
for q in body.data.polygons: # black below the sill line; the tail closes along the same height
    c=q.center;z=min(SILL,key=lambda k:abs(k[0]-c.y))[1]
    if q.normal.y>.75 and c.y>1.7:z=SILL[-1][1]
    if c.y>1.55 and c.z<min(WAIST,key=lambda k:abs(k[0]-c.y))[1]-.002:q.material_index=1
    if c.z<.150 or (c.y>-.98 and c.z<z-.002):q.material_index=1
def hit(p,d,skin=None):
    r=(skin or SKIN).ray_cast(Vector(p),Vector(d).normalized())
    return r[0] if r[0] else (skin or SKIN).find_nearest(Vector(p)+Vector(d).normalized()*1.0)[0]
def subdivide(poly,k=.05):
    o=[]
    for a,b in zip(poly,poly[1:]+poly[:1]):
        a,b=Vector(a),Vector(b);m=max(1,round((b-a).length/k));o+=[a.lerp(b,i/m) for i in range(m)]
    return o
def cutter(poly,d,depth,skin=None,taper=1.,flat=False):
    """Closed prism whose floor sits `depth` below the skin, cut along direction d."""
    d=Vector(d).normalized();p=subdivide(poly);b=[hit(q,d,skin)+d*depth for q in p]
    if flat:m=max(x.dot(d) for x in b);b=[x+d*(m-x.dot(d)) for x in b]
    c=sum(b,Vector())/len(b);b=[c+(x-c)*taper for x in b]
    return ring([p,b],True)
def volume(me):
    me.calc_loop_triangles();c=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',c);c=c.reshape(-1,3);t=np.empty(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('vertices',t);t=t.reshape(-1,3);return float(np.einsum('ij,ij->i',c[t[:,0]],np.cross(c[t[:,1]],c[t[:,2]])).sum()/6)
def carve(target,v,f,tries=0):
    o=mesh('cut',v,f,'Black');parts.remove(o);v0=volume(target.data);old=target.data.copy()
    select(target);m=target.modifiers.new('c','BOOLEAN');m.object=o;m.solver='EXACT';m.operation='DIFFERENCE';m.material_mode='TRANSFER';bpy.ops.object.modifier_apply(modifier='c');v1=volume(target.data);vc=volume(o.data);bpy.data.objects.remove(o,do_unlink=True)
    print('## cut',round(v0,3),'->',round(v1,3),'tool',round(vc,4),flush=True)
    if v1<v0*.8 or v1>v0+1e-4:target.data=old;print('## retry',tries,flush=True);assert tries<6,'cut failed';carve(target,[Vector(p)+Vector((.0003,.0002,-.00025))*(tries+1) for p in v],f,tries+1)
def hexarch(r,n=48,p=2.7,rot=0):
    o=[]
    for i in range(n):
        t=i/n*math.tau;e=lambda q:math.copysign(abs(q)**(2/p),q);o.append((r*e(math.cos(t)),r*e(math.sin(t))))
    return o
ARCH=[(y*.985,z) for y,z in hexarch(.372)]
for s in(1,-1):
    for y in(-AX,AX):
        prof=[(y+a,WR+b) for a,b in ARCH];carve(body,*ring([[Vector((s*x,q[0],q[1])) for q in prof] for x in(1.3,.725)],True))

# ---- glass house ----------------------------------------------------------------------------------
#      base: x,y,z          edge: x,y,z           centre: y,z
C=[(.720,-1.170,.690, .710,-1.180,.698, -1.340,.628),
   (.755,-.780,.735, .680,-.840,.835, -.940,.800),
   (.765,-.360,.752, .600,-.420,.975, -.520,.968),
   (.765,.020,.765, .535,-.030,1.072, -.120,1.098),
   (.760,.420,.800, .510,.400,1.088, .360,1.126),
   (.748,.820,.845, .520,.860,1.048, .840,1.092),
   (.730,1.260,.860, .560,1.300,.956, 1.300,1.000),
   (.690,1.820,.780, .640,1.870,.784, 1.900,.796)]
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
def tube(pts,r,mat='Black',cyclic=False,n=6,group='Body'):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=max(0,n//2-2);cu.use_fill_caps=True;sp=cu.splines.new('POLY');sp.points.add(len(pts)-1);sp.use_cyclic_u=cyclic
    for i,p in enumerate(pts):sp.points[i].co=(*p,1)
    o=bpy.data.objects.new('t',cu);S.collection.objects.link(o);select(o);bpy.ops.object.convert(target='MESH');o=bpy.context.object;o.data.materials.append(MAT[mat]);bpy.ops.object.shade_smooth();o['g']=group;parts.append(o);return o
def line(poly,d,r=.003,mat='Black',skin=None,cyclic=False,lift=0.):
    p=[Vector(a) for a in poly];q=[]
    for a,b in zip(p,p[1:]+(p[:1] if cyclic else [])):
        k=max(1,round((b-a).length/.03));q+=[a.lerp(b,i/k) for i in range(k)]
    if not cyclic:q.append(p[-1])
    return tube([hit(a,d,skin)-Vector(d).normalized()*lift for a in q],r,mat,cyclic)
def slab(poly,d,t,mat,group='Body',bevel=.002): # flat plate from an outline, thickness along d
    d=Vector(d).normalized()*t;return mesh('slab',*ring([[Vector(p) for p in poly],[Vector(p)+d for p in poly]],True),mat,group=group,bevel=bevel,angle=30)
def box(c,s,mat,rot=(0,0,0),bevel=.003,group='Body'):
    R=Matrix.Rotation(rot[2],3,'Z')@Matrix.Rotation(rot[1],3,'Y')@Matrix.Rotation(rot[0],3,'X');v=[Vector(c)+R@Vector((x*s[0]/2,y*s[1]/2,z*s[2]/2)) for x in(-1,1) for y in(-1,1) for z in(-1,1)]
    return mesh('box',v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],mat,group=group,bevel=bevel)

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
    line([X(2,-.735,.745),X(2,-.79,.50),X(2,-.70,.225),X(2,.33,.225),X(2,.37,.48),X(2,.40,.70),X(2,.34,.775)],N,.0030)
    line([X(2,-.735,.745),X(2,-.40,.748),X(2,.34,.775)],N,.0026)
    box(hit(X(2,.20,.665),N),(.010,.13,.018),'Gloss',rot=(.10,0,0),bevel=.004)
    # Sill blade.
    slab([X(.80,-.90,.118),X(.925,-.84,.118),X(.935,.70,.118),X(.925,.88,.118),X(.80,.90,.118)],(0,0,1),.014,'Carbon');slab([X(.80,.20,.109),X(.944,.24,.109),X(.948,.90,.109),X(.80,.90,.109)],(0,0,1),.008,'Lacquer');slab([X(.925,-.20,.125),X(.932,.72,.125),X(.930,.90,.30),X(.926,.80,.24)],N,.012,'Lacquer')
    # Scoop vane and carbon surround.
    for i in range(5): # gills
        z=.425+i*.082;y=.40+(z-.40)*.72;a,b=hit(X(2,y+.03,z+.02),N),hit(X(2,.885,z-.035),N);n=Vector(N);slab([a+n*.012,b+n*.012,b+n*.12,a+n*.03],(0,-.25,1),.013,'Carbon')
    line([X(2,a,b) for a,b in((.36,.42),(.60,.325),(.86,.345),(.885,.60),(.895,.795),(.72,.805),(.56,.70))],N,.0055,'Carbon',cyclic=True)
    # Arch lips.
    for y in(-AX,AX):
        a=[(y+q[0]*1.018,WR+q[1]*1.018) for q in ARCH if WR+q[1]>.16];a.sort(key=lambda q:math.atan2(q[1]-WR+.3,q[0]-y));line([X(2,*q) for q in a],N,.0065,'Carbon')
    # Mirrors on twin stalks.
    for dz in(0,.022):tube([X(.74,-.60,.785+dz*.6),X(.84,-.60,.835+dz),X(.90,-.585,.865+dz)],.0058,'Carbon')
    m0=[(.865,.838),(.875,.915),(.925,.940),(1.030,.918),(1.045,.875),(1.010,.835)];c=Vector((.955,0,.885));shell=[]
    for y,k in((-.690,.45),(-.665,.78),(-.600,1.0),(-.520,1.0),(-.512,.94)):shell.append([X(c.x+(a-c.x)*k,y,c.z+(b-c.z)*k) for a,b in m0])
    mesh('mirror',*ring(shell,True),'Lacquer',bevel=.004,angle=40);slab([X(c.x+(a-c.x)*.88,-.511,c.z+(b-c.z)*.88) for a,b in m0],(0,1,0),.003,'Chrome',bevel=0)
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

# ---- wheels ----------------------------------------------------------------------------------------
def wheel(name,s,y,width,steer):
    g='Spin'+name;x0=0;r=WR
    def lathe(prof,mat,n=72,ang=35):mesh('l',*ring([[Vector((s*x,math.cos(a)*q,math.sin(a)*q)) for a in[i/n*math.tau for i in range(n)]] for x,q in prof]),mat,group=g,angle=ang)
    w=width/2
    lathe([(-w,.262),(-w-.004,.300),(-w+.012,.330),(-w+.035,r),(w-.035,r),(w-.012,.330),(w+.004,.300),(w,.262)],'Tire')
    for q in(-.062,-.02,.02,.062):lathe([(q-.004,r+.0004),(q,r-.004),(q+.004,r+.0004)],'Black',ang=10)
    lathe([(w,.264),(w+.006,.258),(w-.004,.246),(w-.05,.236),(-w,.240)],'Rim');lathe([(w+.0055,.2585),(w+.0085,.2545),(w+.0040,.2505)],'Lacquer')
    for k in range(5): # five forked blades with an open hexagonal window
        t0=k/5*math.tau+.31;P=lambda t,q,x:Vector((s*x,math.cos(t0+t)*q,math.sin(t0+t)*q))
        for e in(1,-1):
            rowsp=[]
            for q,t,h,x in((.040,.16,.020,w-.030),(.085,.17,.0125,w-.022),(.150,.20,.0110,w-.012),(.205,.285,.0115,w-.004),(.250,.345,.0145,w+.001)):
                a=h/q;rowsp.append([P(e*t-a,q,x-.030),P(e*t+a,q,x-.030),P(e*t+a*.55,q,x),P(e*t-a*.55,q,x)])
            mesh('spoke',*ring(rowsp,True),'Rim',group=g,bevel=.0016,angle=35)
    lathe([(w-.045,.062),(w-.018,.056),(w-.012,.040),(w-.012,.001)],'Rim',n=30);lathe([(w-.013,.030),(w-.004,.027),(w-.003,.001)],'Black',n=6,ang=20)
    for k in range(5):a=k/5*math.tau+.31+.628;c=(s*(w-.013),math.cos(a)*.045,math.sin(a)*.045);mesh('nut',*ring([[Vector((c[0]+s*d,c[1]+math.cos(i/6*math.tau)*.0065,c[2]+math.sin(i/6*math.tau)*.0065)) for i in range(6)] for d in(-.004,.008)],True),'Chrome',group=g)
    lathe([(w-.085,.192),(w-.070,.192),(w-.070,.095),(w-.085,.095)],'Chrome',n=48,ang=20);lathe([(w-.075,.095),(w-.055,.085),(w-.050,.05)],'Black',n=30)
    cal=[];a0=math.pi if steer else 0. # caliper stays with the hub, not the spin
    for i in range(7):t=a0-.42+i*.14;cal.append([Vector((s*x,math.cos(t)*q,math.sin(t)*q)) for x,q in((w-.105,.125),(w-.052,.125),(w-.052,.205),(w-.105,.205))])
    mesh('caliper',*ring(cal,True),'Brake',group=name,bevel=.004)
wheel('FrontL',1,-AX,.245,1);wheel('FrontR',-1,-AX,.245,1);wheel('RearL',1,AX,.262,0);wheel('RearR',-1,AX,.262,0)

# ---- tidy, join by material, node tree --------------------------------------------------------------
def clean(o):
    select(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004);bpy.ops.mesh.dissolve_degenerate(threshold=.0004);bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.shade_smooth_by_angle(angle=math.radians(24))
    m=o.modifiers.new('w','WEIGHTED_NORMAL');m.keep_sharp=True;bpy.ops.object.modifier_apply(modifier='w')
clean(body)
groups={}
for o in list(parts):groups.setdefault(o['g'],[]).append(o)
def empty(n,loc=(0,0,0),p=None):
    e=bpy.data.objects.new(n,None);S.collection.objects.link(e);e.parent=p;e.location=loc;return e
pos={'FrontL':(TR,-AX,WR),'FrontR':(-TR,-AX,WR),'RearL':(TR,AX,WR),'RearR':(-TR,AX,WR)};node={'Body':empty('Akari')}
for k,p in pos.items():node[k]=empty(k,p);node['Spin'+k]=empty('Spin'+k,p=node[k])
tri=0
for g,os in groups.items():
    for x in S.objects:x.select_set(x in os)
    bpy.context.view_layer.objects.active=os[0]
    if len(os)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=o.data.name='Mesh_'+g;o.parent=node[g];o.matrix_parent_inverse=Matrix();bpy.ops.object.material_slot_remove_unused();o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
b=[o.matrix_world@v.co for o in S.objects if o.type=='MESH' for v in o.data.vertices];bpy.context.view_layer.update();b=[o.matrix_world@v.co for o in S.objects if o.type=='MESH' for v in o.data.vertices]
print('##',{g+' '+m.name:sum(len(p.vertices)-2 for p in o.data.polygons if p.material_index==i) for o in S.objects if o.type=='MESH' for g in [o.name] for i,m in enumerate(o.data.materials)});print('## triangles',tri,'size',[round(max(p[i] for p in b)-min(p[i] for p in b),3) for i in range(3)])
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True)

# ---- studio previews ----------------------------------------------------------------------------------
if VIEWS==['none']:sys.exit(0)
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=64 if FINAL else 20;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=5
S.render.resolution_x,S.render.resolution_y=(1600,900) if FINAL else (960,540);S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;bg=S.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.045,.05,.06,1);bg.inputs[1].default_value=1
box((0,2.068,.545),(.33,.006,.150),'Ivory',bevel=.002) # the game draws its own plate here
_t=bpy.data.curves.new('p','FONT');_t.body='41-95';_t.size=.095;_t.align_x='CENTER';_t.align_y='CENTER';_t.extrude=.001;_o=bpy.data.objects.new('p',_t);S.collection.objects.link(_o);_o.location=(0,2.0725,.543);_o.rotation_euler=(math.pi/2,0,math.pi);_t.materials.append(MAT['Black'])
gm=bpy.data.materials.new('floor');gm.use_nodes=True;gi=gm.node_tree.nodes['Principled BSDF'].inputs;gi['Base Color'].default_value=(.10,.105,.115,1);gi['Roughness'].default_value=.42
_c=[(q*13,0) for q in np.linspace(0,1,8)]+[(13+4*math.sin(t),4-4*math.cos(t)) for t in np.linspace(.1,math.pi/2,14)]+[(17,14)]
_v=[(math.cos(a)*q,math.sin(a)*q,z) for q,z in _c for a in np.linspace(0,math.tau,72,endpoint=False)];_f=[(i*72+j,i*72+(j+1)%72,(i+1)*72+(j+1)%72,(i+1)*72+j) for i in range(len(_c)-1) for j in range(72)];_m=bpy.data.meshes.new('cyc');_m.from_pydata(_v,[],_f);_m.shade_smooth();_m.materials.append(gm);_c=bpy.data.objects.new('cyc',_m);S.collection.objects.link(_c)
def area(p,t,sx,sy,e,c=(1,1,1)):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size,l.size_y,l.energy,l.color=sx,sy,e,c;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
area((0,.6,4.4),(0,.3,0),1.5,6.0,190);bpy.context.view_layer.objects.active=S.objects['a'];S.objects['a'].visible_glossy=False;area((1.9,.2,3.6),(.4,.1,.4),.22,6,60);area((-1.9,.2,3.6),(-.4,.1,.4),.22,6,60);area((5,-3.5,2.2),(0,-.5,.5),1.0,4,170,(1,.97,.93));area((-5,-2.5,2.2),(0,-.5,.5),1.0,4,120,(.9,.95,1));area((3.5,5,2.4),(0,.8,.6),4,1.0,190);area((-4,5,2.0),(0,1,.6),3,1.0,150,(.9,.95,1));area((0,-6.5,1.8),(0,-1,.4),4,.7,90)
cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
V={'front':((0,-8.2,.95),(0,0,.56),58),'side':((8.8,0,.95),(0,0,.52),58),'rear':((0,8.2,1.05),(0,0,.58),58),'front34':((4.1,-5.6,1.35),(.05,-.15,.48),50),'rear34':((-4.2,5.4,1.75),(0,.15,.50),50),'rearlow':((3.3,5.4,.62),(.05,.35,.50),47),'tail':((1.9,4.6,1.25),(.0,1.6,.50),62),'top':((0,-.01,9),(0,0,.4),36)}
for k,(p,t,l) in V.items():
    if VIEWS and k not in VIEWS:continue
    cam.lens=l;co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.render.filepath=PRE+k+'.png';bpy.ops.render.render(write_still=True)
print('## rendered',S.cycles.device)
