"""Scissor doors: cuts two leaves and their openings out of a finished body and glass house.

The hinge is the front upper corner of the door, so the window swings over the front wing and the
lower edge folds into the opening. A leaf first swings out a little, then lifts (see pose)."""
import bpy,math
from mathutils import Matrix,Vector
import kit
from kit import mesh,ring,parts,select,volume,subdivide
from cabin import EDGE,HINGE as _H
HINGE=lambda s:Vector(_H(s))
SWING,LIFT=math.radians(11),math.radians(66)
INNER,GAP=.738,.0045
def pose(s,t):
    """World transform of a leaf, t=0 shut to 1 open; the game animates the same way."""
    e=lambda a,b:(lambda u:u*u*(3-2*u))(max(0,min(1,(t-a)/(b-a))))
    h=HINGE(s);return Matrix.Translation(h)@Matrix.Rotation(-s*SWING*e(0,.25),4,'Z')@Matrix.Rotation(LIFT*e(.10,1),4,'X')@Matrix.Translation(-h)
# The leaf: the corner at the hinge is cut back and the rear edge has more air, because both move towards the frame first.
LEAF=[(-.693,.706) if q==(-.700,.750) else q for q in EDGE];LEAF.insert(LEAF.index((-.693,.706))+1,(-.664,.777));LEAF=[(y-.011,z) if y>.37 else (y,z) for y,z in LEAF]
def inset(p,d):
    o=[];n=len(p);area=sum(p[i][0]*p[(i+1)%n][1]-p[(i+1)%n][0]*p[i][1] for i in range(n));k=1 if area>0 else -1
    for i in range(n):
        a,b,c=(Vector(p[j%n]) for j in(i-1,i,i+1));u,v=(b-a).normalized(),(c-b).normalized();m=Vector((-u.y,u.x))*k;w=Vector((-v.y,v.x))*k;q=(m+w).normalized();o.append(tuple(b+q*d/max(.4,q.dot(m))))
    return o
def boolean(target,v,f,mat,op,tries=0):
    o=mesh('cut',v,f,mat);parts.remove(o);v0,vc=volume(target.data),abs(volume(o.data));old=target.data.copy();select(target)
    m=target.modifiers.new('c','BOOLEAN');m.object=o;m.solver='EXACT';m.operation=op;m.material_mode='TRANSFER';bpy.ops.object.modifier_apply(modifier='c');v1=volume(target.data);bpy.data.objects.remove(o,do_unlink=True)
    print('## door',op,round(v0,4),'->',round(v1,4),'tool',round(vc,4),flush=True)
    if not(1e-4<v1<v0-1e-5):
        target.data=old;assert tries<6,'door cut failed';boolean(target,[Vector(p)+Vector((.0003,.0002,-.00025))*(tries+1) for p in v],f,mat,op,tries+1)
def bevelled(s): # the leaf narrows towards the cabin, so it clears the frame as it swings out
    k=[[Vector((s*x,q[0],q[1])) for q in subdivide([(*q,0) for q in inset(LEAF,d)],.04)] for x,d in((INNER,GAP),(.87,GAP),(1.35,GAP))];c=[inset(LEAF,GAP),inset(LEAF,.032)]
    n=[max(1,round((Vector(b)-Vector(a)).length/.04)) for a,b in zip(c[0],c[0][1:]+c[0][:1])];k[0]=[Vector((s*INNER,*Vector(a).lerp(Vector(b),i/m))) for a,b,m in zip(c[1],c[1][1:]+c[1][:1],n) for i in range(m)];return ring(k,True)
def within(poly,y,z):
    r=False
    for (a,b),(c,d) in zip(poly,poly[1:]+poly[:1]):
        if (b>z)!=(d>z) and y<(c-a)*(z-b)/(d-b)+a:r=not r
    return r
def knife(o,poly,keep): # straight cuts through the thin glass house; keep: 'in' the outline or 'out' of it
    import bmesh
    b=bmesh.new();b.from_mesh(o.data)
    for (y0,z0),(y1,z1) in zip(poly,poly[1:]+poly[:1]):
        lo,hi=(min(y0,y1),min(z0,z1)),(max(y0,y1),max(z0,z1));near=[f for f in b.faces if abs(f.calc_center_median().x)>.42 and all(min(v.co[k] for v in f.verts)<=hi[k-1] and max(v.co[k] for v in f.verts)>=lo[k-1] for k in(1,2))]
        if near:bmesh.ops.bisect_plane(b,geom=near+list({e for f in near for e in f.edges})+list({v for f in near for v in f.verts}),dist=1e-5,plane_co=(0,y0,z0),plane_no=(0,z1-z0,y0-y1))
    def gone(f):
        c=f.calc_center_median();i=abs(c.x)>.42 and within(poly,c.y,c.z);return i if keep=='out' else not i
    bmesh.ops.delete(b,geom=[f for f in b.faces if gone(f)],context='FACES');bmesh.ops.remove_doubles(b,verts=b.verts,dist=.0005);b.to_mesh(o.data);b.free()
def half(o,s):
    import bmesh
    b=bmesh.new();b.from_mesh(o.data);bmesh.ops.delete(b,geom=[f for f in b.faces if f.calc_center_median().x*s<0],context='FACES');b.to_mesh(o.data);b.free()
def copy(source,s,name):
    o=source.copy();o.data=source.data.copy();o.name=name;kit.S.collection.objects.link(o);o['g']='DoorL' if s>0 else 'DoorR';parts.append(o);return o
def cut(body,cabin):
    """body: closed solid; cabin: the thin glass house."""
    out=[]
    for s in(1,-1):
        o=copy(body,s,'leaf');boolean(o,*bevelled(s),'Lacquer','INTERSECT');w=copy(cabin,s,'window');half(w,s);knife(w,inset(LEAF,GAP),'in');out+=[o,w]
    knife(cabin,EDGE,'out')
    for s in(1,-1):boolean(body,*ring([[Vector((s*x,q[0],q[1])) for q in subdivide([(*q,0) for q in EDGE],.04)] for x in(INNER-.02,1.35)],True),'Lacquer','DIFFERENCE')
    room=[(-.722,-1.00),(.722,-1.00),(.722,.50),(-.722,.50)];boolean(body,*ring([[Vector((x,y,z)) for x,y in room] for z in(.150,1.3)],True),'Black','DIFFERENCE')
    for o,t in[(cabin,.010)]+[(w,.006) for w in out[1::2]]: # thickness: a dark lining and a visible glass edge
        if 'Black' not in o.data.materials:o.data.materials.append(kit.MAT['Black'])
        select(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent();bpy.ops.object.mode_set(mode='OBJECT')
        m=o.modifiers.new('t','SOLIDIFY');m.thickness=t;m.offset=-1;m.material_offset=m.material_offset_rim=len(o.data.materials)-1 if t>.008 else 0;bpy.ops.object.modifier_apply(modifier='t')
        o.data.set_sharp_from_angle(angle=.6);w=o.modifiers.new('w','WEIGHTED_NORMAL');w.keep_sharp=True;bpy.ops.object.modifier_apply(modifier='w')
    return out
