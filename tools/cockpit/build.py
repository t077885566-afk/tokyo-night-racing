"""Builds the AKARI cockpit: blender -b --factory-startup --python build.py -- <Akari.glb> <out.glb> [preview.png]

Blender space: x = car left, -y = forward, z = up, metres, origin on the road under the car centre.
Original design; the bonnet and door mirror shells are cut from the AKARI body so both views match.
Nodes: Shell (symmetrical), DoorL/DoorR (origin on the scissor hinge), Driver (built at x=0, moved to either seat by the game),
WheelSpin (turns about its local axis), MirrorC/L/R, Cluster and Display (live screens)."""
import bpy,bmesh,os,sys,math
import numpy as np
from mathutils import Vector,Matrix
sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','car'))
from cabin import C as CABIN,EDGE,HINGE as _H
A=sys.argv[sys.argv.index('--')+1:];SRC,OUT=A[0],A[1];PREVIEW=A[2] if len(A)>2 else None
SEAT=.36;EYE=(-SEAT,.15,.935)
LOW=Vector((0,0,-.06));shift=Vector((0,0,0));door='' # the furniture sits lower than it was drawn; door names the leaf being built
HINGE=lambda s:Vector(_H(s))
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
rng=np.random.default_rng(7);parts=[]

# ---- materials -------------------------------------------------------------
def image(name,rgb,data=True):
    h,w,_=rgb.shape;im=bpy.data.images.new(name,w,h);im.colorspace_settings.name='Non-Color' if data else 'sRGB'
    im.pixels.foreach_set(np.dstack([rgb,np.ones((h,w))]).astype(np.float32).ravel());im.pack();return im
def normals(height,k):
    dx=(np.roll(height,-1,1)-np.roll(height,1,1))*k;dy=(np.roll(height,-1,0)-np.roll(height,1,0))*k
    n=np.dstack([-dx,-dy,np.ones_like(dx)]);return n/np.linalg.norm(n,axis=2,keepdims=True)*.5+.5
def cells(n,k): # tiling pebble grain
    p=rng.random((k,2))*n;y,x=np.mgrid[0:n,0:n];d1=np.full((n,n),1e9);d2=d1.copy()
    for a,b in p:
        dx=np.abs(x-a);dy=np.abs(y-b);d=np.hypot(np.minimum(dx,n-dx),np.minimum(dy,n-dy));d2=np.minimum(np.maximum(d1,d),d2);d1=np.minimum(d1,d)
    return np.clip((d2-d1)/5,0,1)
GRAIN=image('grain',normals(cells(256,900),1.1))
_t=np.indices((64,64)).sum(0)%32<16;_u=np.indices((64,64))[1]%16/16;_v=np.indices((64,64))[0]%16/16
_w=np.where(_t,np.sin(_u*np.pi),np.sin(_v*np.pi))*np.where(_t,1,.62);WEAVE=image('weave',np.dstack([.028+.075*_w]*3),False)
MAT={}
def material(name,color,rough=.6,metal=0,emit=None,alpha=1,grain=0,weave=False,coat=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];i=b.inputs
    i['Base Color'].default_value=(*color,1);i['Roughness'].default_value=rough;i['Metallic'].default_value=metal;i['Alpha'].default_value=alpha
    if alpha<1:m.surface_render_method='BLENDED'
    if coat:i['Coat Weight'].default_value=coat;i['Coat Roughness'].default_value=.05
    if emit:i['Emission Color'].default_value=(*emit,1);i['Emission Strength'].default_value=1
    if grain:
        t=n.new('ShaderNodeTexImage');t.image=GRAIN;k=n.new('ShaderNodeNormalMap');k.inputs['Strength'].default_value=grain;l.new(t.outputs[0],k.inputs['Color']);l.new(k.outputs[0],i['Normal'])
    if weave:t=n.new('ShaderNodeTexImage');t.image=WEAVE;l.new(t.outputs[0],i['Base Color'])
    m.diffuse_color=(*color,alpha);MAT[name]=m
material('Leather',(.026,.028,.032),.58,grain=.7);material('Suede',(.020,.021,.024),.95,grain=.35);material('Accent',(.17,.018,.022),.6,grain=.7)
material('Plastic',(.014,.015,.017),.5);material('Gloss',(.006,.006,.008),.12);material('Satin',(.36,.37,.39),.3,1);material('Carbon',(.05,.05,.05),.32,0,weave=True,coat=1)
material('Liner',(.045,.047,.052),1);material('Stitch',(.42,.05,.055),.8);material('Ambient',(0,0,0),1,emit=(.1,.75,.85));material('Amber',(0,0,0),1,emit=(1,.42,.08))
material('Pillar',(.045,.047,.052),1) # as the lining, but left out when the cabin is seen from outside
material('Seam',(.01,.01,.012),.5) # exterior shut lines and mirror stalks
material('Paint',(.45,.012,.018),.28,.35,coat=1);material('Black',(.01,.01,.012),.5);material('Glass',(.02,.03,.035),.05,alpha=.07);material('Band',(.004,.006,.01),.4,alpha=.55)
material('Screen',(0,0,0),.3);material('Mirror',(0,0,0),.1)

# ---- modelling helpers -----------------------------------------------------
def add(name,verts,faces,mat,g='Shell',sub=0,bevel=0,seg=2,angle=40,thick=0,uv=True):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(v) for v in verts],[],faces);me.validate();o=bpy.data.objects.new(name,me);S.collection.objects.link(o)
    return finish(o,mat,g,sub,bevel,seg,angle,thick,uv)
def finish(o,mat,g='Shell',sub=0,bevel=0,seg=2,angle=40,thick=0,uv=True):
    if g not in('WheelSpin','MirrorPivot','MirrorC'):
        d=shift.copy()
        if door and g=='Shell':g=door;d-=HINGE(1 if door=='DoorL' else -1)
        o.data.transform(Matrix.Translation(d))
    bpy.context.view_layer.objects.active=o
    for x in S.objects:x.select_set(x is o)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    if uv!='open':bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    if thick:m=o.modifiers.new('t','SOLIDIFY');m.thickness=thick;m.offset=0
    if bevel:m=o.modifiers.new('b','BEVEL');m.width=bevel;m.segments=seg;m.limit_method='ANGLE';m.angle_limit=.5
    if sub:m=o.modifiers.new('s','SUBSURF');m.levels=sub;m.render_levels=sub
    for m in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle));o.data.materials.clear();o.data.materials.append(MAT[mat]);o['g']=g;o['m']=mat
    if uv:project(o)
    parts.append(o);return o
def project(o,scale=.14):
    me=o.data;l=me.uv_layers.active or me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        n=p.normal;a=max(range(3),key=lambda i:abs(n[i]))
        for i in p.loop_indices:
            c=me.vertices[me.loops[i].vertex_index].co;l.data[i].uv=[(c.y,c.z),(c.x,c.z),(c.x,c.y)][a][0]/scale,[(c.y,c.z),(c.x,c.z),(c.x,c.y)][a][1]/scale
def loft(name,rows,mat,g='Shell',ring=False,cap=False,**k):
    n=len(rows[0]);v=[p for r in rows for p in r];f=[]
    for i in range(len(rows)-1):
        for j in range(n if ring else n-1):q=(j+1)%n;f.append((i*n+j,i*n+q,(i+1)*n+q,(i+1)*n+j))
    if cap:f+= [tuple(range(n)),tuple(range((len(rows)-1)*n,len(rows)*n))]
    return add(name,v,f,mat,g,**k)
def box(c,s,mat,g='Shell',rot=(0,0,0),bevel=.004,seg=2):
    R=Matrix.Rotation(rot[2],3,'Z')@Matrix.Rotation(rot[1],3,'Y')@Matrix.Rotation(rot[0],3,'X');c=Vector(c)
    v=[c+R@Vector((x*s[0]/2,y*s[1]/2,z*s[2]/2)) for x in(-1,1) for y in(-1,1) for z in(-1,1)]
    return add('box',v,[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],mat,g,bevel=bevel,seg=seg)
def tube(pts,r,mat,g='Shell',cyclic=False,smooth=True,res=3,taper=None):
    cu=bpy.data.curves.new('t','CURVE');cu.dimensions='3D';cu.bevel_depth=r;cu.bevel_resolution=res;cu.use_fill_caps=True;cu.resolution_u=5
    s=cu.splines.new('NURBS' if smooth else 'POLY');s.points.add(len(pts)-1)
    for i,p in enumerate(pts):s.points[i].co=(*p,1);s.points[i].radius=taper[i] if taper else 1
    s.use_cyclic_u=cyclic
    if smooth:s.order_u=3;s.use_endpoint_u=not cyclic
    o=bpy.data.objects.new('t',cu);S.collection.objects.link(o);bpy.context.view_layer.objects.active=o
    for x in S.objects:x.select_set(x is o)
    bpy.ops.object.convert(target='MESH');return finish(bpy.context.object,mat,g)
def cyl(c,r,h,axis,mat,g='Shell',n=28,bevel=.0015,r2=None):
    a=Vector(axis).normalized();u=a.orthogonal().normalized();w=a.cross(u);c=Vector(c);r2=r if r2 is None else r2
    ring=lambda R,t:[c+a*t+(u*math.cos(i/n*math.tau)+w*math.sin(i/n*math.tau))*R for i in range(n)]
    return loft('c',[ring(r,-h/2),ring(r2,h/2)],mat,g,ring=True,cap=True,bevel=bevel)
def panel(name,c,w,h,tilt,mat,g,r=.01,yaw=0,own=True):
    """Rounded plate facing the driver; u runs to the driver's right, v up."""
    R=Matrix.Rotation(yaw,3,'Z')@Matrix.Rotation(tilt,3,'X');pts=[]
    for sx,sz,a in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(6):t=math.radians(a+i*18);pts.append((sx*(w/2-r)+r*math.cos(t),sz*(h/2-r)+r*math.sin(t)))
    v=[Vector(c)+R@Vector((x,0,z)) for x,z in pts];o=add(name,v,[tuple(reversed(range(len(v))))],mat,name if own else g,uv='open')
    l=o.data.uv_layers.active
    for i,lp in enumerate(o.data.loops):x,z=pts[lp.vertex_index];l.data[i].uv=(.5-x/w,.5+z/h)
    o['parent']=g;return o
def mirrored(f):
    for s in(1,-1):f(s)

# ---- body parts taken from the AKARI exterior -------------------------------
before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=SRC);src=[o for o in bpy.data.objects if o not in before]
def cut(name,mat,keep,xf=None):
    o=next(x for x in src if x.name.startswith('Mesh_Body'));k=next(i for i,m in enumerate(o.data.materials) if m.name.split('.')[0]==name)
    bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world)
    for x in(1,-1):bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(x*.745,0,0),plane_no=(1,0,0)) # clean edge along the windows
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=k or not keep(f.calc_center_median(),f.normal)],context='FACES')
    for v in bm.verts:
        if xf:v.co=xf(v.co)
    me=bpy.data.meshes.new(name+'cut');bm.to_mesh(me);bm.free();n=bpy.data.objects.new(name+'cut',me);S.collection.objects.link(n)
    for x in S.objects:x.select_set(x is n)
    bpy.context.view_layer.objects.active=n;bpy.ops.object.shade_smooth_by_angle(angle=math.radians(30));n.data.materials.clear();n.data.materials.append(MAT[mat]);n['g']='Shell';n['m']=mat
    n.data.polygons.foreach_set('material_index',[0]*len(n.data.polygons));project(n);parts.append(n);print('## cut',name,len(me.polygons));return n
MIR=lambda c:abs(c.x)>.80 and -.72<c.y<-.49 and .80<c.z<.96 # door mirror and its stalks
top=lambda c,n:not MIR(c) and (n.z>.10 and c.z>.30 and c.y<-1.16-.16*(1-min(1,abs(c.x)/.7)**2) or abs(c.x)>.60 and -1.35<c.y<-.76 and n.z>.10 and c.z>.45 or abs(c.x)>.745 and -1.3<c.y<.75 and c.z>.50 and n.z>-.3)
cut('Lacquer','Paint',top);cut('Black','Seam',lambda c,n:top(c,n) and c.z>.45)
def swell(v): # door mirrors 1.25x about their stalk so they stay readable
    b=Vector((math.copysign(.86,v.x),-.60,.84));return b+(v-b)*1.25
cut('Lacquer','Paint',lambda c,n:MIR(c),swell);cut('Carbon','Seam',lambda c,n:abs(c.x)>.73 and -.72<c.y<-.49 and .76<c.z<.96,swell)
for o in src:bpy.data.objects.remove(o,do_unlink=True)

# ---- glass house -------------------------------------------------------------
def curve(s): # same smoothing as tools/car/kit.py
    k=np.asarray(CABIN,float);n=len(k);d=np.diff(k,axis=0);m=np.zeros_like(k);m[1:-1]=np.where(d[:-1]*d[1:]>0,2*d[:-1]*d[1:]/np.where(d[:-1]+d[1:]==0,1,d[:-1]+d[1:]),0);m[0]=d[0];m[-1]=d[-1]
    i=min(n-2,int(s));t=s-i;return k[i]*(2*t**3-3*t*t+1)+m[i]*(t**3-2*t*t+t)+k[i+1]*(3*t*t-2*t**3)+m[i+1]*(t**3-t*t)
def cabin(s,u): # point on the car's own glass and roof, u -1..1 across
    q=curve(s);t=1-abs(u);a=math.sin(t*math.pi/2);return Vector((q[3]*u,q[4]+(q[6]-q[4])*a,q[5]+(q[7]-q[5])*t+.048*t*(1-t)))
screen_at=lambda t,u:cabin(.12+2.76*t,u) # t 0 base .. 1 header
U=[-1+i/8 for i in range(17)]
loft('screen',[[screen_at(t/8,u) for u in U] for t in range(9)],'Glass',uv='open')
loft('band',[[screen_at(t,u)+Vector((0,.004,-.004)) for u in U] for t in(.93,.965,1)],'Band',uv='open')
def pillar(s):
    rows=[]
    for i in range(9):
        t=i/8;c=screen_at(t,s);d=(screen_at(min(1,t+.05),s)-screen_at(max(0,t-.05),s)).normalized();o=Vector((s,0,.25)).normalized();o=(o-d*o.dot(d)).normalized();k=d.cross(o)*(1 if s>0 else -1)
        w,h=.038-.008*t,.026;rows.append([c+o*(w*.55+math.cos(a)*w)+k*(math.sin(a)*h) for a in[j/10*math.tau for j in range(10)]])
    loft('pillar',rows,'Pillar',ring=True,cap=True)
    tube([screen_at(t/8,s*.985)+Vector((-s*.004,.012,-.006)) for t in range(9)],.0045,'Black') # seal
    # Rail above the side window, then the upper door edge.
    tube([cabin(q,s)+Vector((s*.012,0,-.012)) for q in np.linspace(2.8,5.2,9)],.022,'Pillar')
mirrored(pillar)
RS=np.linspace(2.84,5.4,14);loft('roof',[[cabin(q,u)+Vector((0,.004,-.020)) for u in np.linspace(-1,1,17)] for q in RS],'Liner',thick=.010)
def roof(x,y): # underside of the headlining
    q=float(np.interp(y,[cabin(k,.5).y for k in RS],RS));return cabin(q,x/curve(q)[3]).z-.026
tube([cabin(2.84,u)+Vector((0,.004,-.024)) for u in np.linspace(-1,1,13)],.010,'Liner')
mirrored(lambda s:box((s*.29,.015,roof(s*.29,.015)-.008),(.34,.12,.012),'Liner',rot=(.05,s*.10,0),bevel=.005,seg=3))
box((0,.10,roof(0,.10)-.008),(.15,.10,.018),'Plastic',bevel=.007,seg=3);mirrored(lambda s:panel('lamp',(s*.036,.152,roof(0,.15)-.010),.05,.012,-1.2,'Gloss','Shell',r=.004,own=False))
OUTW=Vector((0,-.006,.014)) # wipers parked on the glass
for u0,u1 in((-.86,-.06),(.04,.86)):tube([screen_at(.035+.035*k/6,u0+(u1-u0)*k/6)+OUTW for k in range(7)],.005,'Black');tube([screen_at(.012,u0+.55)+OUTW,screen_at(.05,u0+.42)+OUTW],.008,'Plastic')

# ---- dashboard ---------------------------------------------------------------
shift=LOW
P=[(-.94,.742),(-.86,.758),(-.72,.776),(-.56,.786),(-.44,.783),(-.392,.770),(-.374,.750),(-.378,.728),(-.398,.712),(-.402,.690),(-.402,.655),(-.398,.634),(-.378,.622),(-.366,.600),(-.366,.560),(-.385,.505),(-.43,.43),(-.52,.34)]
def dash(x):
    e=abs(x)/.78;curl=.10*max(0,e-.72)**1.4*4;mid=math.exp(-(x/.17)**4)
    return [Vector((x,y+(.045*mid if z<.72 else .018*mid)+(curl if y>-.6 else 0),z-(.02*e**4)+(.006*mid if z>.7 else 0))) for y,z in P]
X=np.linspace(-.785,.785,41);D=[dash(x) for x in X]
loft('cowl',[[screen_at(.0,u)-LOW+Vector((0,.012,-.012)) for u in U],[screen_at(.10,u)*.5+dash(u*.74)[0]*.5-LOW*.5+Vector((0,0,-.035)) for u in U],[dash(u*.785)[0] for u in U]],'Black')
loft('dashtop',[r[:9] for r in D],'Suede',sub=1);loft('dashmid',[r[8:13] for r in D],'Plastic',sub=1);loft('dashlow',[r[12:] for r in D],'Leather',sub=1)
def face(x,z):
    r=dash(x)
    for a,b in zip(r[7:],r[8:]):
        if b.z<=z<=a.z:return a.lerp(b,(a.z-z)/max(1e-6,a.z-b.z))
    return r[9]
off=lambda x,z,d:face(x,z)+Vector((0,d,0))
# Stitched seam on the pad, woven inlay and a thin light line below it.
def seam(pts,g='Shell',mat='Stitch',step=.013,r=.0011):
    v=[];pts=[Vector(p) for p in pts]
    for a,b in zip(pts,pts[1:]):
        n=max(1,round((b-a).length/step));d=(b-a)/n
        for i in range(n):v.append((a+d*(i+.15),a+d*(i+.72)))
    V=[];F=[]
    for a,b in v:
        d=(b-a).normalized();u=d.orthogonal().normalized();w=d.cross(u);k=len(V)
        for p in(a,b):V+=[p+u*r,p+w*r,p-u*r,p-w*r]
        F+=[(k+j,k+(j+1)%4,k+4+(j+1)%4,k+4+j) for j in range(4)]
    add('seam',V,F,mat,g)
seam([r[5]+Vector((0,-.012,.0045)) for r in D]);seam([r[13]+Vector((0,.003,.004)) for r in D])
def strip(z0,z1,d,mat,xs):loft('strip',[[off(x,z0+(z1-z0)*k/3,d) for k in range(4)] for x in xs],mat,thick=.004)
for s in(1,-1):strip(.658,.692,.004,'Carbon',np.linspace(s*.17,s*.53,16))
for s in(1,-1):tube([off(x,.6465,.004) for x in np.linspace(s*.17,s*.755,24)],.0022,'Ambient',smooth=False,res=1);tube([off(x,.7005,.003) for x in np.linspace(s*.17,s*.53,18)],.0016,'Satin',smooth=False,res=1)
def vent(x,z,w,h):
    c=off(x,z,.006);yaw=.0 if abs(x)<.3 else -math.copysign(.32,x)
    R=Matrix.Rotation(yaw,3,'Z');at=lambda a,b,d:c+R@Vector((a,d,b))
    o=[];i=[];n=32
    for k in range(n): # superellipse surround
        t=k/n*math.tau;f=lambda q:math.copysign(abs(q)**.45,q);o.append((f(math.cos(t))*w/2,f(math.sin(t))*h/2))
    loft('bezel',[[at(a*q,b*q2,d) for a,b in o] for q,q2,d in((1.10,1.16,-.006),(1.10,1.16,.004),(1.0,1.0,.007),(.95,.92,.001),(.94,.90,-.03))],'Satin',ring=True)
    loft('duct',[[at(a*.95,b*.92,-.022) for a,b in o],[at(0,0,-.024) for a,b in o]],'Black',ring=True)
    for k in range(4):box(at(0,(k-1.5)*h*.215,-.008),(w*.93,.016,.0022),'Plastic',rot=(-.3,0,yaw),bevel=.0006,seg=1)
    box(at(0,0,-.012),(.004,.016,h*.88),'Plastic',rot=(0,0,yaw),bevel=.001);box(at(0,0,.0015),(.011,.012,.012),'Satin',rot=(0,0,yaw),bevel=.002)
for x in(.645,-.645):vent(x,.677,.135,.052)
for x in(.075,-.075):vent(x,.690,.118,.040)
# Freestanding centre display with a machined frame.
box((0,-.415,.815),(.262,.012,.112),'Gloss',rot=(.16,0,0),bevel=.006,seg=3);panel('Display',(0,-.4075,.8162),.246,.097,.16,'Screen','Shell',r=.006);box((0,-.43,.765),(.10,.03,.03),'Plastic')
box((0,-.4185,.815),(.268,.009,.118),'Satin',rot=(.16,0,0),bevel=.0045,seg=3)
# Climate row: three knurled dials and a key row.
def dial(x):
    c=off(x,.612,.013);cyl(c,.0195,.020,(0,1,.25),'Satin',n=40);cyl(c+Vector((0,.011,.0027)),.0160,.003,(0,1,.25),'Gloss',n=32)
    for k in range(20):
        t=k/20*math.tau;box(c+Vector((math.cos(t)*.0196,0,math.sin(t)*.0196)),(.0016,.014,.0016),'Plastic',rot=(-.25,0,0),bevel=0)
    box(c+Vector((0,.0128,.0135)),(.0018,.001,.005),'Ambient',bevel=0)
for x in(-.085,0,.085):dial(x)

# ---- centre console ------------------------------------------------------------
C=[(-.40,.575,.115),(-.33,.545,.112),(-.24,.505,.108),(-.12,.478,.106),(.02,.468,.104),(.16,.470,.104),(.26,.492,.100),(.50,.495,.098)]
loft('console',[[(x*w,y,z+dz) for x,dz in((-1.12,-.26),(-1.10,-.05),(-1.0,-.004),(-.86,.004),(0,.004),(.86,.004),(1.0,-.004),(1.10,-.05),(1.12,-.26))] for y,z,w in C],'Leather',sub=1)
top=lambda y:np.interp(y,[c[0] for c in C],[c[1] for c in C])
loft('plate',[[(x*(.082),y,top(y)+.0065) for x in(-1,-.5,0,.5,1)] for y in np.linspace(-.335,.12,14)],'Carbon',thick=.004)
for s in(1,-1):tube([(s*.084,y,top(y)+.0075) for y in np.linspace(-.335,.12,14)],.0022,'Satin');seam([(s*.099,y,top(y)+.0055) for y in np.linspace(-.30,.45,12)])
for i in range(5):box(((i-2)*.03,-.285,top(-.285)+.012),(.024,.030,.008),'Gloss',rot=(-.33,0,0),bevel=.002);box(((i-2)*.03,-.279,top(-.279)+.0165),(.010,.0016,.001),'Ambient',rot=(-.33,0,0),bevel=0)
cyl((.052,-.215,top(-.215)+.012),.0165,.012,(0,.3,1),'Satin');cyl((.052,-.2135,top(-.215)+.0175),.0130,.006,(0,.3,1),'Accent')
g0=Vector((0,-.10,top(-.10)))
loft('boot',[[g0+Vector((math.cos(a)*r,math.sin(a)*r*1.15-.0*z,z)) for a in[k/16*math.tau for k in range(16)]] for r,z in((.050,.008),(.046,.016),(.034,.026),(.030,.034),(.020,.046),(.013,.060))],'Suede',ring=True,sub=1)
cyl(g0+Vector((0,0,.009)),.055,.006,(0,0,1),'Satin',n=40);cyl(g0+Vector((0,.004,.085)),.0065,.07,(0,.06,1),'Satin',n=16)
loft('knob',[[g0+Vector((math.cos(a)*r,.006+math.sin(a)*r,z)) for a in[k/20*math.tau for k in range(20)]] for r,z in((.010,.108),(.017,.113),(.0235,.126),(.0245,.139),(.020,.150),(.012,.154),(.0001,.155))],'Leather',ring=True)
cyl(g0+Vector((0,.006,.1555)),.0115,.002,(0,0,1),'Satin')
box((0,.30,.545),(.17,.30,.055),'Leather',bevel=.018,seg=4);seam([(s*.075,.16+.28*k/8,.5735) for s in(1,) for k in range(9)]);seam([(-.075,.16+.28*k/8,.5735) for k in range(9)])

# ---- doors -----------------------------------------------------------------------
def doors(s):
    global door;door='DoorL' if s>0 else 'DoorR'
    Y=np.linspace(-.90,.62,20);prof=[(.752,.800),(.742,.812),(.722,.812),(.708,.798),(.706,.760),(.716,.715),(.722,.660),(.718,.610),(.690,.590),(.668,.578),(.668,.560),(.690,.545),(.722,.520),(.735,.44),(.735,.30)]
    def row(y):
        arm=max(0,min(1,(y+.42)/.16))*max(0,min(1,(.55-y)/.1));rise=.022*max(0,min(1,(-y-.15)/.7))
        return [Vector((s*(x if x>=.70 else .715+(x-.715)*arm),y,z-(rise if z>.7 else 0)+(.018*max(0,min(1,(y+.35)/.8)) if z>.7 else 0))) for x,z in prof]
    R=[row(y) for y in Y];loft('dooru',[r[:6] for r in R],'Suede',sub=1);loft('doorm',[r[5:9] for r in R],'Accent',sub=1);loft('doorl',[r[8:] for r in R],'Leather',sub=1)
    tube([r[5]+Vector((-s*.004,0,0)) for r in R[4:]],.0022,'Ambient',smooth=False,res=1);seam([r[3]+Vector((-s*.002,0,.004)) for r in R])
    tube([(s*.700,-.36,.690),(s*.672,-.33,.692),(s*.668,-.20,.692),(s*.700,-.17,.690)],.0085,'Satin')
    cyl((s*.731,-.47,.40),.075,.012,(-s,0,0),'Plastic',n=40);cyl((s*.7235,-.47,.40),.066,.004,(-s,0,0),'Black',n=40)
    for k in range(4):box((s*.690,-.10+k*.036,.594),(.026,.028,.008),'Gloss',bevel=.002)
    loft('sill',[[(s*.738,y,.811),(s*.748,y,.818+.062*max(0,min(1,(y+.45)/1.0))),(s*.785,y,.812+.062*max(0,min(1,(y+.45)/1.0))),(s*.80,y,.785)] for y in np.linspace(-.92,.70,12)],'Black',thick=.004)
    # Triangular mirror base inside the pillar foot.
    loft('sail',[[(s*.745,-.80,.79),(s*.742,-.60,.80)],[(s*.722,-.63,.872),(s*.722,-.585,.872)]],'Plastic',thick=.012,bevel=.003);door=''
mirrored(doors);shift=Vector((0,0,0))
def inside(y,z):
    r=False
    for (a,b),(c,d) in zip(EDGE,EDGE[1:]+EDGE[:1]):
        if (b>z)!=(d>z) and y<(c-a)*(z-b)/(d-b)+a:r=not r
    return r
def split(o): # trim beyond the shut line stays on the car
    h=HINGE(1 if o['g']=='DoorL' else -1);b=bmesh.new();b.from_mesh(o.data)
    for (y0,z0),(y1,z1) in zip(EDGE,EDGE[1:]+EDGE[:1]):
        lo=(min(y0,y1),min(z0,z1));hi=(max(y0,y1),max(z0,z1));near=[f for f in b.faces if all(min(v.co[k]+h[k] for v in f.verts)<=hi[k-1] and max(v.co[k]+h[k] for v in f.verts)>=lo[k-1] for k in(1,2))]
        if near:bmesh.ops.bisect_plane(b,geom=near+list({e for f in near for e in f.edges})+list({v for f in near for v in f.verts}),dist=1e-5,plane_co=Vector((0,y0,z0))-h,plane_no=(0,z1-z0,y0-y1))
    out=[f for f in b.faces if not inside(*(f.calc_center_median()+h)[1:])]
    if not out:b.free();return
    if len(out)==len(b.faces):b.free();o.data.transform(Matrix.Translation(h));o['g']='Shell';return
    b.faces.index_update();ids=[f.index for f in out];k=b.copy();k.faces.ensure_lookup_table();gone=[k.faces[i] for i in ids]
    keep=set(gone);bmesh.ops.delete(k,geom=[f for f in k.faces if f not in keep],context='FACES');bmesh.ops.delete(b,geom=out,context='FACES')
    e=o.copy();e.data=o.data.copy();S.collection.objects.link(e);k.to_mesh(e.data);k.free();e.data.transform(Matrix.Translation(h));e['g']='Shell';parts.append(e);b.to_mesh(o.data);b.free()
for o in [o for o in parts if o['g'] in('DoorL','DoorR')]:split(o)
# Side mirrors: the shell comes from the body, the glass is a live screen.
for s,n in((1,'MirrorL'),(-1,'MirrorR')):
    m0=[(.865,.838),(.875,.915),(.925,.940),(1.030,.918),(1.045,.875),(1.010,.835)];q=[swell(Vector((s*(.955+(a-.955)*.90),-.508,.885+(b-.885)*.90)))+Vector((0,.004,0)) for a,b in m0]
    if s<0:q=q[::-1]
    o=add(n,q,[tuple(range(6))],'Mirror',n,uv='open');x0,x1,z0,z1=min(v.x for v in q),max(v.x for v in q),min(v.z for v in q),max(v.z for v in q)
    if o.data.polygons[0].normal.y<0:o.data.flip_normals()
    l=o.data.uv_layers.active or o.data.uv_layers.new(name='UVMap')
    for i,lp in enumerate(o.data.loops):v=o.data.vertices[lp.vertex_index].co;l.data[i].uv=((x1-v.x)/(x1-x0),(v.z-z0)/(z1-z0))
    o['parent']='Shell'
# ---- centre mirror (own node so the game can aim it at either seat) --------------
M=Vector((0,-.185,1.012));box((0,-.215,1.050),(.018,.05,.010),'Plastic',rot=(-.45,0,0));cyl((0,-.212,1.036),.009,.03,(0,.4,1),'Plastic')
def glassbox():
    o=[];w,h=.252,.066
    for k in range(40):
        t=k/40*math.tau;f=lambda q:math.copysign(abs(q)**.42,q);o.append((f(math.cos(t)),f(math.sin(t))))
    loft('housing',[[(a*w/2*q,d,b*h/2*q) for a,b in o] for q,d in((.55,-.030),(.90,-.022),(1.03,-.008),(1.05,.002),(1.03,.005),(.985,.004))],'Gloss','MirrorPivot',ring=True,cap=True)
glassbox();panel('MirrorC',(0,.0045,0),.246,.061,0,'Mirror','MirrorPivot',r=.016)

shift=LOW
# ---- seats and floor ----------------------------------------------------------------
def seat(s):
    x0=s*SEAT;n=9;prof=[-1,-.86,-.66,-.4,0,.4,.66,.86,1]
    up=lambda q,b:b*max(0,(abs(q)-.5)/.5)**1.5
    loft('cushion',[[(x0+q*.255,y,z+up(q,.075)-(.10 if abs(q)==1 else 0)) for q in prof] for y,z in((-.20,.27),(-.19,.34),(-.12,.365),(.05,.345),(.22,.325),(.32,.33))],'Leather',sub=1,thick=.01)
    loft('back',[[(x0+q*w,y-up(q,.10)+(.08 if abs(q)==1 else 0),z) for q in prof] for y,z,w in((.30,.34,.25),(.35,.45,.26),(.40,.60,.265),(.45,.76,.25),(.49,.87,.19),(.51,.93,.15),(.53,1.00,.13),(.555,1.035,.115),(.575,1.045,.09))],'Suede',sub=2,thick=.03)
    for q in(-.45,.45):seam([(x0+q*.255,y,z+.008) for y,z in((-.17,.352),(-.12,.366),(.05,.346),(.22,.326))])
mirrored(seat)
loft('floor',[[(x,y,z) for x in(-.74,-.3,0,.3,.74)] for y,z in((-.95,.45),(-.75,.22),(-.55,.17),(.7,.17))],'Liner')
loft('bulkhead',[[(x*w,y,z) for x in np.linspace(-1,1,9)] for y,z,w in((.60,.17,.74),(.66,.50,.76),(.74,.80,.75))]+[[cabin(5.0,u)+Vector((0,.01,-.02))-LOW for u in np.linspace(-1,1,9)]],'Suede',sub=1)
mirrored(lambda s:loft('quarter',[[Vector((s*(.752+(curve(q)[3]-.752)*t),(curve(q)[1]+(curve(q)[4]-curve(q)[1])*t),.74+(curve(q)[5]-.012-.74)*t))-LOW for t in np.linspace(0,1,6)] for q in np.linspace(4.55,5.3,7)],'Suede',thick=.02))

# ---- driver's side: binnacle, column, wheel, pedals (built at x = 0) -----------------------
G='Driver';shift=LOW+Vector((0,.05,.052))
bz=[(-1,-.055),(-1.02,.02),(-.90,.062),(-.55,.080),(0,.085),(.55,.080),(.90,.062),(1.02,.02),(1,-.055)]
hood=lambda w,y,dz,k=1:[(q*w,y+.115,.752+z*k+dz) for q,z in bz]
loft('hood',[hood(.120,-.66,.0,.7),hood(.150,-.60,.004,.92),hood(.163,-.52,.004),hood(.166,-.455,.004),hood(.163,-.448,.003),hood(.156,-.450,-.001,.95),hood(.150,-.50,-.005,.90),hood(.146,-.535,-.007,.86)],'Suede',G,sub=1)
seam([Vector(p)+Vector((0,.004,.003)) for p in hood(.165,-.47,.003)[1:-1]],G)
add('pit',[(-.146,-.418,.682),(.146,-.418,.682),(.128,-.430,.806),(-.128,-.430,.806)],[(0,1,2,3)],'Black',G)
panel('Cluster',(0,-.410,.7485),.272,.112,.22,'Screen',G,r=.02)
box((0,-.395,.674),(.30,.10,.03),'Plastic',G,bevel=.006);shift=LOW
TILT=.36;W=Vector((0,-.235,.705));N=Vector((0,math.cos(TILT),math.sin(TILT))) # wheel centre and axis towards the driver
loft('column',[[W-N*d+Vector((math.cos(a)*r*1.15,0,0))+Vector((0,-math.sin(TILT),math.cos(TILT)))*(math.sin(a)*r-.008) for a in[k/20*math.tau for k in range(20)]] for r,d in((.036,.045),(.050,.052),(.054,.09),(.054,.24))],'Plastic',G,ring=True)
for s,e in((1,.02),(-1,.0)):
    b=W-N*.075;tube([b+Vector((s*.045,0,0)),b+Vector((s*.10,.004,.006)),b+Vector((s*.165,.018,.014+e*.3))],.0055,'Plastic',G,taper=[1.2,1,1.5]);cyl(b+Vector((s*.150,.014,.013+e*.3)),.0088,.026,(s,.2,.1),'Gloss',G,n=16)
for x,w in((-.13,.05),(-.03,.085),(.09,.075)):box((x,-.66,.30),(w,.012,.09),'Satin',G,rot=(-.5,0,0),bevel=.006);box((x,-.72,.40),(.012,.012,.18),'Plastic',G,rot=(-.3,0,0))
# Wheel in its own frame: x across, z up, y towards the driver.
V='WheelSpin';R0=.176
def rimpt(t,d=0):
    r=R0+d;x,z=math.sin(t)*r,math.cos(t)*r
    flat=-.143-d*.8
    if z<flat+.02:z=flat+.02-(.02-.02*math.exp((z-flat-.02)/.02))
    return Vector((x,0,z))
NR=96;rows=[]
for k in range(NR):
    t=k/NR*math.tau;p=rimpt(t);q=rimpt(t+.01)-rimpt(t-.01);q.normalize();o=Vector((0,1,0)).cross(q)
    if o.dot(p)<0:o=-o
    grip=math.exp(-((abs(math.remainder(t,math.tau))-1.18)/.16)**2);a,b=.0148+.0035*grip,.0172+.0015*grip
    rows.append([p+o*(math.cos(j/14*math.tau)*a-.003*grip)+Vector((0,math.sin(j/14*math.tau)*b,0)) for j in range(14)])
def arc(t0,t1,mat,r=1.0):
    ks=[k for k in range(NR+1) if t0<=k/NR*math.tau<=t1+1e-6];loft('rim',[[(Vector(p)-rimpt(k/NR*math.tau))*r+rimpt(k/NR*math.tau) for p in rows[k%NR]] for k in ks],mat,V,ring=True)
Q=math.tau/NR
arc(0,14*Q,'Suede');arc(14*Q,28*Q,'Leather');arc(28*Q,68*Q,'Suede');arc(68*Q,82*Q,'Leather');arc(82*Q,95*Q,'Suede');arc(95*Q,96*Q,'Accent',1.03);arc(0,Q,'Accent',1.03)
for k in(14,28,68,82):arc((k-.01)*Q,(k+.99)*Q,'Plastic',1.012)
seam([rimpt(k/NR*math.tau,-.0152)+Vector((0,.002,0)) for k in range(NR+1)],V,step=.0075,r=.0009)
def spoke(s):
    A=[(.030,.024,.016,.030),(.060,.022,.018,.026),(.100,.020,.014,.018),(.140,.016,.008,.012),(.165,.010,.004,.010)]
    loft('spoke',[[(s*x,y+(-.006 if e else .004)*1,z0+q*h) for q,e in((1,0),(-1,0),(-1,1),(1,1))] for x,h,y,h2 in A for z0 in[.006-.05*x]],'Satin',V,ring=True,cap=True,bevel=.002)
    box((s*.082,.0225,.003),(.050,.010,.034),'Gloss',V,rot=(0,s*.05,s*-.14),bevel=.004,seg=3)
    for i in range(2):
        for j in range(2):box((s*(.070+i*.022),.0285-(i*.003),.011-j*.016),(.015,.004,.010),'Plastic',V,rot=(0,0,s*-.14),bevel=.0018)
    box((s*.082,.0295,.0205),(.03,.0012,.0014),'Ambient',V,rot=(0,0,s*-.14),bevel=0)
    loft('paddle',[[(s*x,-.030,z-h),(s*x,-.030,z+h)] for x,z,h in((.060,.012,.014),(.10,.022,.030),(.135,.034,.036),(.155,.040,.026))],'Carbon',V,thick=.004,bevel=.001)
mirrored(spoke)
for s in(1,-1):loft('lower',[[(s*x-w,y+.004,z),(s*x+w,y+.004,z),(s*x+w,y-.008,z),(s*x-w,y-.008,z)] for x,z,y,w in((.014,-.035,.018,.009),(.018,-.08,.014,.008),(.026,-.125,.004,.009),(.030,-.146,.0,.010))],'Satin',V,ring=True,cap=True,bevel=.002)
hubshape=[(-.045,.030),(-.030,.042),(.030,.042),(.045,.030),(.047,.0),(.036,-.030),(.020,-.043),(-.020,-.043),(-.036,-.030),(-.047,0)]
loft('hub',[[(x*k,y,z*k) for x,z in hubshape] for k,y in((1.04,-.03),(1.08,.012),(1.0,.030),(.80,.037),(.0,.038))],'Leather',V,ring=True,sub=1)
# Original emblem: a lantern outline, no real maker's mark.
tube([(.0,.0385,.0135),(.0085,.0385,.006),(.0085,.0385,-.006),(0,.0385,-.0135),(-.0085,.0385,-.006),(-.0085,.0385,.006)],.0013,'Satin',V,cyclic=True,smooth=False,res=1);tube([(0,.0385,.008),(0,.0385,-.008)],.0014,'Amber',V,smooth=False,res=1)
cyl((0,-.03,0),.036,.03,(0,1,0),'Plastic',V)

# ---- light occlusion baked into vertex colours --------------------------------------
wheel=Matrix.Translation(W+LOW)@Matrix.Rotation(TILT,4,'X');place={'DoorL':Matrix.Translation(HINGE(1)),'DoorR':Matrix.Translation(HINGE(-1)),'Driver':Matrix.Translation((-SEAT,0,0)),'Cluster':Matrix.Translation((-SEAT,0,0)),V:Matrix.Translation((-SEAT,0,0))@wheel,'MirrorPivot':Matrix.Translation(M),'MirrorC':Matrix.Translation(M)}
groups={}
for o in parts:groups.setdefault((o['g'],o['m']),[]).append(o)
joined={}
for (g,m),os in groups.items():
    for x in S.objects:x.select_set(x in os)
    bpy.context.view_layer.objects.active=os[0]
    for o in os:
        for e in ('parent',):
            if e in o and g==o.name.split('.')[0]:joined.setdefault('parent',{})[g]=o['parent']
    if len(os)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;o.name=g+'_'+m;o.data.name=o.name;joined[(g,m)]=o
par=joined.pop('parent',{})
SKIP={'Glass','Band','Screen','Mirror','Ambient','Amber'}
S.render.engine='CYCLES';S.cycles.samples=48;S.cycles.device='CPU';S.world=bpy.data.worlds.new('w');S.world.light_settings.distance=.55
for (g,m),o in joined.items():
    o.matrix_world=place.get(g,Matrix());o.hide_render=m in SKIP
solid=[(k,o) for k,o in joined.items() if k[1] not in SKIP]
def bake(targets,hide):
    for (g,m),o in joined.items():o.hide_render=m in SKIP or g in hide
    for x in S.objects:x.select_set(x in targets)
    for o in targets:
        a=o.data.color_attributes.new('Col','BYTE_COLOR','CORNER') if not o.data.color_attributes else o.data.color_attributes[0];o.data.color_attributes.active_color=a
    bpy.context.view_layer.objects.active=targets[0];bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')
moving={'Driver','WheelSpin','MirrorPivot'}
bake([o for (g,m),o in solid if g not in moving],moving) # the shell must look right with either seat
bake([o for (g,m),o in solid if g in moving],set())
for (g,m),o in solid: # average per vertex, keep a floor so nothing turns black
    me=o.data;c=np.empty(len(me.loops)*4,np.float32);a=me.color_attributes[0];a.data.foreach_get('color',c);c=c.reshape(-1,4)[:,0];vi=np.empty(len(me.loops),np.int32);me.loops.foreach_get('vertex_index',vi)
    s=np.bincount(vi,c,len(me.vertices))/np.maximum(1,np.bincount(vi,minlength=len(me.vertices)));f=(.22+.78*np.clip(s,0,1)**.8)[vi];a.data.foreach_set('color',np.column_stack([f,f,f,np.ones_like(f)]).astype(np.float32).ravel())

# ---- node tree and export ----------------------------------------------------------------
def node(n,m,p=None):
    e=bpy.data.objects.new(n,None);S.collection.objects.link(e);e.parent=p;e.matrix_local=m;return e
shell=node('Shell',Matrix());driver=node('Driver',Matrix());tilt=node('Wheel',wheel,driver);spin=node('WheelSpin',Matrix(),tilt);pivot=node('MirrorPivot',Matrix.Translation(M))
root={'DoorL':node('DoorL',place['DoorL']),'DoorR':node('DoorR',place['DoorR']),'Shell':shell,'Driver':driver,'WheelSpin':spin,'MirrorPivot':pivot}
for (g,m),o in joined.items():
    o.parent=root.get(g) or root[par[g]];o.matrix_parent_inverse=Matrix();o.matrix_local=Matrix()
    if g not in root:o.name=g
for o in S.objects:o.hide_render=False;o.select_set(True)
tri=sum(len(p.vertices)-2 for o in S.objects if o.type=='MESH' for p in o.data.polygons);print('## triangles',tri,'meshes',len(joined))
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True,export_apply=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_image_format='WEBP')
if PREVIEW:
    driver.location.x=-SEAT;c=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;c.sensor_fit='VERTICAL';c.angle=math.radians(68);c.clip_start=.02
    # A blue-hour street stands in for the game world; screens show sample values.
    fin=len(A)>3 and A[3]=='final';S.render.engine='CYCLES';S.cycles.samples=72 if fin else 16;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=5
    S.render.resolution_x,S.render.resolution_y=(1600,900) if fin else (960,540);S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=1.0
    S.world.use_nodes=True;nt=S.world.node_tree;bg=nt.nodes['Background'];co_=nt.nodes.new('ShaderNodeTexCoord');se=nt.nodes.new('ShaderNodeSeparateXYZ');ra=nt.nodes.new('ShaderNodeValToRGB');nt.links.new(co_.outputs['Generated'],se.inputs[0]);nt.links.new(se.outputs['Z'],ra.inputs[0]);nt.links.new(ra.outputs[0],bg.inputs[0])
    e=ra.color_ramp.elements;e[0].position=0;e[0].color=(.75,.50,.34,1);e[1].position=.55;e[1].color=(.06,.13,.34,1);k=e.new(.16);k.color=(.30,.40,.60,1);bg.inputs[1].default_value=2.6
    def lit(n,col,rough=.8,em=None,p=1,metal=0):
        m=bpy.data.materials.new(n);m.use_nodes=True;i=m.node_tree.nodes['Principled BSDF'].inputs;i['Base Color'].default_value=(*col,1);i['Roughness'].default_value=rough;i['Metallic'].default_value=metal
        if em:i['Emission Color'].default_value=(*em,1);i['Emission Strength'].default_value=p
        return m
    def stage(v,f,m):me=bpy.data.meshes.new('stage');me.from_pydata(v,[],f);me.materials.append(m);S.collection.objects.link(bpy.data.objects.new('stage',me))
    def cube(x0,x1,y0,y1,z0,z1,m):stage([(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m)
    cube(-60,60,-900,300,-1,0,lit('road',(.045,.047,.052),.75));line=lit('paint',(.7,.7,.68));wall=lit('wall',(.30,.30,.30));win=lit('win',(.1,.1,.1),em=(1,.72,.42),p=.9);blocks=[lit('b%d'%q,c_) for q,c_ in enumerate(((.16,.10,.075),(.17,.18,.20),(.24,.23,.21),(.10,.12,.15)))];q=np.random.default_rng(3)
    for y in range(-400,100,10):cube(-.08,.08,y,y+5,.001,.004,line)
    for s_ in(1,-1):
        cube(s_*4.2,s_*4.35,-900,300,.001,.004,line);cube(s_*5.0,s_*5.3,-900,300,0,.95,wall);y=60
        while y>-420:
            w=q.uniform(9,20);h=q.uniform(12,42);x=s_*q.uniform(9,13);cube(x,x+s_*14,y-w,y-1,0,h,blocks[q.integers(4)])
            for z in np.arange(2.5,h-2,3.2):
                for yy in np.arange(y-w+1,y-3,2.6):
                    if q.random()<.33:cube(x-s_*.05,x,yy,yy+1.6,z,z+1.5,win)
            y-=w
    i=MAT['Mirror'].node_tree.nodes['Principled BSDF'].inputs;i['Base Color'].default_value=(.8,.82,.85,1);i['Metallic'].default_value=1;i['Roughness'].default_value=.02
    i=MAT['Screen'].node_tree.nodes['Principled BSDF'].inputs;i['Emission Color'].default_value=(.004,.010,.016,1);i['Emission Strength'].default_value=1
    ink=[lit('ink',(0,0,0),em=(.75,.95,1),p=1.6),lit('ink2',(0,0,0),em=(.1,.75,.85),p=1.8),lit('ink3',(0,0,0),em=(1,.12,.08),p=2)]
    def text(t,c_,size,tilt,m=0):
        x=bpy.data.curves.new('t','FONT');x.body=t;x.size=size;x.align_x='CENTER';x.align_y='CENTER';x.materials.append(ink[m]);o=bpy.data.objects.new('t',x);S.collection.objects.link(o);o.location=Vector(c_)+Vector((0,.0025,0));o.rotation_euler=(math.pi/2-tilt,0,math.pi)
    K=Vector((-SEAT,-.360,.7405));text('128',K+Vector((0,0,.006)),.046,.22);text('km/h',K+Vector((0,.006,-.024)),.011,.22,1);text('D',K+Vector((-.076,.004,-.012)),.028,.22,1);text('1/3',K+Vector((.076,.004,-.012)),.020,.22)
    for k in range(24):a=-1+2*k/23;cube(*sorted((K.x+a*.118-.0035,K.x+a*.118+.0035)),K.y-.0065,K.y-.0055,K.z+.036,K.z+.046,ink[2 if k<4 else 1])
    text('TOKYO C1',(.05,-.4055,.790),.016,.16,1);text('LAP 1:42.318',(.05,-.4085,.765),.016,.16);text('P2',(-.075,-.4075,.775),.040,.16)
    sun=bpy.data.lights.new('s','SUN');sun.energy=4;sun.angle=.12;sun.color=(1,.72,.48);so=bpy.data.objects.new('s',sun);so.rotation_euler=(1.15,.0,2.55);S.collection.objects.link(so)
    dome=bpy.data.lights.new('d','AREA');dome.size=.6;dome.energy=7;dome.color=(.75,.85,1);do=bpy.data.objects.new('d',dome);do.location=(0,.25,1.04);S.collection.objects.link(do)
    def shot(n,p,t,a=64):
        if len(A)>4 and n not in A[4].split(','):return
        c.angle=math.radians(a);co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.render.filepath=PREVIEW+n+'.png';bpy.ops.render.render(write_still=True)
    shot('eye',EYE,(EYE[0],EYE[1]-28,EYE[2]-.65));shot('over',(.02,.60,.985),(-.12,-.6,.60),66);shot('seat',(.56,-.02,.93),(-.36,-.42,.60),70);shot('mirror',EYE,(-1.0,-.5,.84),45)
