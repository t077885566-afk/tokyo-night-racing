"""Shared Blender helpers for the cars: materials, meshes, cutters, wheels, export and studio pictures.

Arguments after "--": <out.glb> <preview prefix> [draft|final] [views, or none]"""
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

SKIN=None # tree of the body surface; the car script sets kit.SKIN
def tree(o):return BVHTree.FromObject(o,bpy.context.evaluated_depsgraph_get())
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
def wheels():
    wheel('FrontL',1,-AX,.245,1);wheel('FrontR',-1,-AX,.245,1);wheel('RearL',1,AX,.262,0);wheel('RearR',-1,AX,.262,0)

def clean(o):
    select(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0004);bpy.ops.mesh.dissolve_degenerate(threshold=.0004);bpy.ops.object.mode_set(mode='OBJECT');bpy.ops.object.shade_smooth_by_angle(angle=math.radians(24))
    m=o.modifiers.new('w','WEIGHTED_NORMAL');m.keep_sharp=True;bpy.ops.object.modifier_apply(modifier='w')
def finish(body,name,plate,pivots={},ready=None):
    """Joins by wheel, builds the node tree, exports, then renders. plate: y and z of its face.
    pivots: extra moving groups and their origin; ready(): called after the export, before the previews."""
    clean(body)
    groups={}
    for o in list(parts):groups.setdefault(o['g'],[]).append(o)
    def empty(n,loc=(0,0,0),p=None):
        e=bpy.data.objects.new(n,None);S.collection.objects.link(e);e.parent=p;e.location=loc;return e
    pos={'FrontL':(TR,-AX,WR),'FrontR':(-TR,-AX,WR),'RearL':(TR,AX,WR),'RearR':(-TR,AX,WR)};node={'Body':empty(name)}
    for k,p in pos.items():node[k]=empty(k,p);node['Spin'+k]=empty('Spin'+k,p=node[k])
    for k,p in pivots.items():
        node[k]=empty(k,p)
        for o in groups[k]:o.data.transform(Matrix.Translation(-Vector(p)))
    tri=0
    for g,os in groups.items():
        for x in S.objects:x.select_set(x in os)
        bpy.context.view_layer.objects.active=os[0]
        if len(os)>1:bpy.ops.object.join()
        o=bpy.context.view_layer.objects.active;o.name=o.data.name='Mesh_'+g;o.parent=node[g];o.matrix_parent_inverse=Matrix();bpy.ops.object.material_slot_remove_unused();o.data.calc_loop_triangles();tri+=len(o.data.loop_triangles)
    b=[o.matrix_world@v.co for o in S.objects if o.type=='MESH' for v in o.data.vertices];bpy.context.view_layer.update();b=[o.matrix_world@v.co for o in S.objects if o.type=='MESH' for v in o.data.vertices]
    print('##',{g+' '+m.name:sum(len(p.vertices)-2 for p in o.data.polygons if p.material_index==i) for o in S.objects if o.type=='MESH' for g in [o.name] for i,m in enumerate(o.data.materials)});print('## triangles',tri,'size',[round(max(p[i] for p in b)-min(p[i] for p in b),3) for i in range(3)])
    bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True)

    if ready:ready(node)
    # ---- studio previews ----------------------------------------------------------------------------------
    if VIEWS==['none']:sys.exit(0)
    S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=64 if FINAL else 20;S.cycles.use_denoising=True;S.cycles.denoiser='OPENIMAGEDENOISE';S.cycles.max_bounces=5
    S.render.resolution_x,S.render.resolution_y=(1600,900) if FINAL else (960,540);S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
    S.world=bpy.data.worlds.new('w');S.world.use_nodes=True;bg=S.world.node_tree.nodes['Background'];bg.inputs[0].default_value=(.045,.05,.06,1);bg.inputs[1].default_value=1
    py,pz=plate;box((0,py,pz),(.33,.006,.150),'Ivory',bevel=.002) # the game draws its own plate here
    _t=bpy.data.curves.new('p','FONT');_t.body='41-95';_t.size=.095;_t.align_x='CENTER';_t.align_y='CENTER';_t.extrude=.001;_o=bpy.data.objects.new('p',_t);S.collection.objects.link(_o);_o.location=(0,py+.0045,pz-.002);_o.rotation_euler=(math.pi/2,0,math.pi);_t.materials.append(MAT['Black'])
    gm=bpy.data.materials.new('floor');gm.use_nodes=True;gi=gm.node_tree.nodes['Principled BSDF'].inputs;gi['Base Color'].default_value=(.10,.105,.115,1);gi['Roughness'].default_value=.42
    _c=[(q*13,0) for q in np.linspace(0,1,8)]+[(13+4*math.sin(t),4-4*math.cos(t)) for t in np.linspace(.1,math.pi/2,14)]+[(17,14)]
    _v=[(math.cos(a)*q,math.sin(a)*q,z) for q,z in _c for a in np.linspace(0,math.tau,72,endpoint=False)];_f=[(i*72+j,i*72+(j+1)%72,(i+1)*72+(j+1)%72,(i+1)*72+j) for i in range(len(_c)-1) for j in range(72)];_m=bpy.data.meshes.new('cyc');_m.from_pydata(_v,[],_f);_m.shade_smooth();_m.materials.append(gm);_c=bpy.data.objects.new('cyc',_m);S.collection.objects.link(_c)
    def area(p,t,sx,sy,e,c=(1,1,1)):
        l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size,l.size_y,l.energy,l.color=sx,sy,e,c;o=bpy.data.objects.new('a',l);S.collection.objects.link(o);o.location=p;o.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    area((0,.6,4.4),(0,.3,0),1.5,6.0,190);bpy.context.view_layer.objects.active=S.objects['a'];S.objects['a'].visible_glossy=False;area((1.9,.2,3.6),(.4,.1,.4),.22,6,60);area((-1.9,.2,3.6),(-.4,.1,.4),.22,6,60);area((5,-3.5,2.2),(0,-.5,.5),1.0,4,170,(1,.97,.93));area((-5,-2.5,2.2),(0,-.5,.5),1.0,4,120,(.9,.95,1));area((3.5,5,2.4),(0,.8,.6),4,1.0,190);area((-4,5,2.0),(0,1,.6),3,1.0,150,(.9,.95,1));area((0,-6.5,1.8),(0,-1,.4),4,.7,90)
    cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);S.collection.objects.link(co);S.camera=co
    V={'front':((0,-8.2,.95),(0,0,.56),58),'side':((8.8,0,.95),(0,0,.52),58),'rear':((0,8.2,1.05),(0,0,.58),58),'front34':((4.1,-5.6,1.35),(.05,-.15,.48),50),'rear34':((-4.2,5.4,1.75),(0,.15,.50),50),'rearlow':((3.3,5.4,.62),(.05,.35,.50),47),'tail':((1.9,4.6,1.25),(.0,1.6,.50),62),'door34':((4.9,-4.6,1.9),(.1,-.25,.80),42),'doorside':((8.8,0,1.1),(0,0,.86),50),'doorfront':((0,-8.2,1.2),(0,0,.86),50),'doorin':((2.75,1.55,1.45),(.10,-.25,.55),40),'top':((0,-.01,9),(0,0,.4),36)}
    for k,(p,t,l) in V.items():
        if VIEWS and k not in VIEWS:continue
        cam.lens=l;co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();S.render.filepath=PRE+k+'.png';bpy.ops.render.render(write_still=True)
    print('## rendered',S.cycles.device)
