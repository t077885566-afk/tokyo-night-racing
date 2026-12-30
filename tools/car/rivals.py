"""Three original rival cars: blender -b --factory-startup --python rivals.py -- <out.glb> <preview prefix> [draft|final] [views] <gt|flat|drop>

gt    broad two-tone grand tourer with a sweeping side arc and one long tail lamp
flat  rear-engined coupe: round lamps, fenders above the bonnet, one unbroken roof line
drop  mid-engined car: black teardrop cabin, high front fenders, open tail
Proportions are inspired by real classes of car; shapes and details are our own and carry no badge.
Same coordinates, wheels, size limits and node names as build.py."""
import os,sys
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import kit
from kit import *
CAR=sys.argv[-1];PAINT={'gt':(.10,.22,.42),'flat':(.80,.50,.02),'drop':(.62,.008,.012)}[CAR]
MAT['Lacquer'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*PAINT,1)
#        y     zb   xb |  sill       waist      shoulder    deck       centre | plan rake
BODY={
'gt':[(-2.170,.150,.62, .73,.210, .785,.330, .750,.450, .42,.520, .525,.200),
 (-2.030,.118,.76, .850,.200, .890,.370, .862,.540, .50,.585, .590,.150),
 (-1.740,.115,.80, .910,.200, .935,.430, .895,.690, .55,.655, .650,.070),
 (-1.400,.115,.82, .915,.200, .940,.470, .900,.790, .60,.722, .705,.020),
 (-1.050,.115,.82, .910,.195, .925,.470, .885,.800, .65,.768, .755,.000),
 ( -.550,.115,.82, .900,.190, .880,.460, .862,.785, .73,.800, .805,.000),
 ( -.000,.115,.82, .905,.190, .862,.480, .868,.800, .74,.825, .830,.000),
 (  .500,.115,.82, .920,.200, .895,.530, .900,.845, .73,.860, .868,.000),
 (  .950,.120,.82, .928,.210, .938,.560, .928,.890, .70,.892, .902,.000),
 ( 1.350,.130,.82, .925,.220, .942,.580, .928,.902, .68,.895, .908,.000),
 ( 1.750,.180,.78, .905,.300, .932,.600, .905,.862, .66,.865, .880,-.030),
 ( 2.040,.250,.72, .860,.380, .900,.610, .868,.785, .63,.796, .812,-.100),
 ( 2.150,.300,.66, .810,.420, .865,.610, .835,.735, .60,.748, .765,-.150)],
'flat':[(-2.140,.190,.62, .72,.240, .780,.360, .745,.470, .45,.515, .530,.230),
 (-2.010,.130,.74, .830,.220, .870,.400, .845,.580, .52,.598, .602,.170),
 (-1.750,.120,.80, .900,.210, .915,.460, .882,.722, .56,.655, .655,.080),
 (-1.400,.120,.82, .905,.220, .925,.500, .885,.795, .58,.715, .712,.020),
 (-1.050,.120,.82, .895,.220, .905,.500, .862,.800, .62,.765, .765,.000),
 ( -.600,.120,.82, .885,.210, .885,.500, .838,.808, .66,.815, .820,.000),
 (  .000,.120,.82, .885,.210, .880,.500, .832,.822, .68,.850, .860,.000),
 (  .500,.120,.82, .895,.210, .900,.530, .860,.845, .70,.875, .885,.000),
 ( 1.000,.125,.82, .915,.220, .935,.560, .905,.872, .70,.900, .912,.000),
 ( 1.400,.135,.82, .920,.230, .942,.570, .915,.868, .68,.900, .915,.000),
 ( 1.750,.160,.80, .905,.270, .925,.560, .890,.800, .66,.845, .862,-.030),
 ( 2.020,.210,.74, .860,.330, .885,.550, .845,.715, .62,.755, .775,-.090),
 ( 2.150,.280,.66, .790,.380, .825,.530, .790,.640, .58,.680, .700,-.150)],
'drop':[(-2.170,.150,.60, .70,.200, .745,.265, .710,.325, .36,.360, .358,.330),
 (-2.020,.118,.76, .850,.190, .892,.330, .862,.475, .48,.445, .430,.230),
 (-1.720,.115,.80, .912,.190, .940,.430, .898,.715, .54,.575, .535,.100),
 (-1.400,.115,.82, .915,.190, .942,.470, .902,.822, .58,.680, .622,.030),
 (-1.050,.115,.82, .910,.185, .920,.460, .876,.802, .62,.728, .692,.000),
 ( -.600,.115,.82, .900,.180, .850,.420, .845,.745, .72,.760, .755,.000),
 ( -.000,.115,.82, .905,.180, .795,.450, .845,.755, .74,.790, .800,.000),
 (  .500,.115,.82, .920,.190, .850,.520, .892,.818, .72,.835, .845,.000),
 (  .950,.120,.82, .928,.200, .935,.550, .924,.884, .70,.870, .875,.000),
 ( 1.350,.130,.82, .925,.210, .942,.570, .926,.898, .68,.870, .875,.000),
 ( 1.750,.180,.78, .905,.290, .935,.590, .910,.862, .66,.836, .840,-.030),
 ( 2.040,.250,.72, .860,.370, .905,.600, .876,.806, .64,.798, .802,-.080),
 ( 2.150,.300,.66, .810,.420, .872,.610, .846,.790, .62,.790, .795,-.110)]}
#          base x,y,z        edge x,y,z         centre y,z
CABIN={
'gt':[(.710,-1.120,.725, .700,-1.130,.733, -1.280,.690),(.745,-.740,.780, .670,-.800,.885, -.900,.865),(.755,-.340,.800, .595,-.400,1.020, -.500,1.025),(.755,.040,.815, .535,-.010,1.110, -.100,1.150),(.750,.420,.845, .510,.400,1.120, .360,1.178),(.735,.820,.875, .495,.860,1.068, .840,1.138),(.690,1.280,.880, .470,1.320,.955, 1.320,1.012),(.620,1.820,.790, .450,1.880,.795, 1.920,.812)],
'flat':[(.690,-.980,.740, .680,-.990,.748, -1.100,.730),(.735,-.660,.795, .655,-.700,.905, -.780,.900),(.745,-.300,.815, .585,-.330,1.100, -.400,1.110),(.745,.050,.830, .545,.020,1.195, -.030,1.235),(.745,.420,.845, .545,.420,1.190, .420,1.246),(.735,.850,.860, .535,.880,1.125, .880,1.192),(.700,1.300,.870, .515,1.340,1.005, 1.360,1.066),(.640,1.820,.770, .480,1.880,.790, 1.930,.822)],
'drop':[(.700,-1.120,.695, .690,-1.130,.703, -1.280,.640),(.740,-.740,.745, .660,-.800,.850, -.920,.820),(.745,-.340,.762, .575,-.400,.985, -.500,.985),(.735,.040,.778, .500,-.010,1.078, -.080,1.112),(.700,.420,.815, .460,.420,1.085, .400,1.130),(.630,.820,.855, .420,.860,1.030, .840,1.082),(.530,1.260,.865, .340,1.300,.932, 1.300,.970),(.420,1.760,.800, .250,1.820,.806, 1.880,.812)]}
K,C=BODY[CAR],CABIN[CAR]
# ---- body: the same feature lines as AKARI, but rounded across instead of creased -----------------
ARC={'gt':(0,0,-1.75,-1.75,-1.6,-1.0,-.35,.1,.25,.25,.1,0,0)}.get(CAR) # how far each line runs ahead of its row, for the two-tone arc
NJ=[2,2,5,7,5,5]
def across(j,s): # shift of the section parameter so that one row of vertices follows the side arc
    if CAR!='gt':return s
    t=j/(sum(NJ));z=np.interp(t,[0,.077,.154,.25,.346,.48,.615,.8,1],[-1.9,-1.9,-1.8,-.9,-.35,.15,.25,-.2,-.5]);return max(0,min(len(K)-1,s+z*math.exp(-((s-7.2)/2.3)**2)))
def profile(s):
    y,zb,xb,xs,zs,xw,zw,xh,zh,xd,zd,zc,rk=curve(K,s);P=[(0,zb),(xb,zb),(xs,zs),(xw,zw),(xh,zh),(xd,zd),(0,zc),(-xd,zd)];out=[]
    for k,n in enumerate(NJ):
        a,b,c,d=(np.array(P[i]) for i in(max(0,k-1),k,k+1,min(7,k+2)))
        if k<2:a,d=b,c
        if k==2:a=b
        lb,lc=np.linalg.norm(c-b),np.linalg.norm(c-b);t1=(c-a)/max(1e-6,np.linalg.norm(c-a))*lb;t2=(d-b)/max(1e-6,np.linalg.norm(d-b))*lc
        if k<2:t1=t2=c-b
        if k==3:t2=t2*.8
        if k==4:t1=t1*.8
        for i in range(n):
            t=i/n;q=b*(2*t**3-3*t*t+1)+t1*(t**3-2*t*t+t)+c*(3*t*t-2*t**3)+t2*(t**3-t*t);out.append((q[0],q[1]))
    out.append((0,zc));tuck=(.62 if CAR!='flat' else .30)*max(0,min(1,(y-1.75)/.40))
    return [Vector((max(0,x),y+rk*(abs(x)/.9)**1.6-tuck*max(0,.66-z),z)) for x,z in out]
def row(s):r=[profile(across(j,s))[j] for j in range(sum(NJ)+1)];return r+[Vector((-p.x,p.y,p.z)) for p in r[-2:0:-1]]
SM=np.linspace(0,len(K)-1,85);rows=[row(s) for s in SM];v,f=ring(rows);n=len(rows[0]);h=n//2
cap=[]
for base in(0,(len(rows)-1)*n):
    for j in range(h):
        q=[i for k,i in enumerate((base+j,base+j+1,base+(n-j-1)%n,base+(n-j)%n)) if i not in(base+j,base+j+1,base+(n-j-1)%n,base+(n-j)%n)[:k]]
        if len(q)>2:f.append(tuple(q));cap.append(0 if CAR=='flat' and not base and j>=NJ[0]+NJ[1] else 1)
SPLIT=7.0 if CAR=='gt' else 99
idx=[]
for i in range(len(rows)-1):
    for j in range(n):
        jj=min(j,n-1-j);s=(SM[i]+SM[i+1])/2;idx.append(1 if jj<NJ[0]+NJ[1] else 2 if s>SPLIT else 0)
idx+=cap
body=mesh('body',v,f,['Lacquer','Black','Carbon'],idx,angle=40);kit.SKIN=tree(body)
for s in(1,-1):
    for y in(-AX,AX):carve(body,*ring([[Vector((s*x,y+a,WR+b)) for a,b in ARCH] for x in(1.3,.725)],True))
# ---- cabin -------------------------------------------------------------------------------------------
CS=np.linspace(0,len(C)-1,64);NS,NT=8,12;G=[];gm=[]
for s in CS:
    q=curve(C,s);e,c=Vector(q[3:6]),Vector((0,q[6],q[7]));r=[]
    for i in range(NS):
        t=i/NS;w=curve(C,max(0,s-{'gt':.5,'flat':.35,'drop':.9}[CAR]*(1-t)*math.exp(-((s-4.6)/1.15)**2)));p=Vector((w[0],w[1],w[2]-.05)).lerp(Vector(w[3:6]),t);p.x+=.030*4*t*(1-t)*min(1,(q[5]-q[2])*4);r.append(p)
    for i in range(NT+1):
        t=i/NT;p=e.lerp(c,t);p.y=q[4]+(q[6]-q[4])*math.sin(t*math.pi/2);p.z=q[5]+(q[7]-q[5])*math.sin(t*math.pi/2)**.9;r.append(p)
    G.append(r+[Vector((-p.x,p.y,p.z)) for p in r[-2::-1]])
m=len(G[0]);gf=[]
for i in range(len(G)-1):
    s=(CS[i]+CS[i+1])/2
    for j in range(m-1):
        k=min(j,m-2-j);t=(k-NS+.5)/NT;gf.append((i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j))
        if k<NS:a={'gt':2 if s<.25 or k==NS-1 else 1 if s<4.75 else 3,'flat':2 if s<.25 or k==NS-1 and s<4.9 else 1 if s<4.9 else 0,'drop':2 if s<.25 or k==NS-1 else 1 if s<4.5 else 2}[CAR]
        elif s<2.7:a=1 if t>.1 and s>.12 and s<2.6 else 2
        else:a={'gt':0 if s<4.7 and t<.75 else 2 if t>.75 else 3,'flat':0 if s<4.35 or s>6.0 or t<.16 else 1,'drop':1 if 4.6<s<6.1 and t>.25 else 2}[CAR]
        gm.append(a)
cabin=mesh('cabin',[p for r in G for p in r],gf,['Lacquer','Glass','Gloss','Carbon'],gm,angle=32,normals=False);CAB=tree(cabin)
# ---- openings: cut on one side, then mirrored -----------------------------------------------------------
F,B,D=(0,1,0),(0,-1,0),(0,0,-1);X=lambda p,y=-3:[(-a,y,b) for a,b in p];SIDE=lambda p:[(-2,a,b) for a,b in p];N0=(1,0,0)
def front(p,d,t=.85):carve(body,*cutter(X(p),F,d,taper=t))
def rear(p,d,t=.95):carve(body,*cutter(X(p,3),B,d,taper=t))
def flank(p,d,t=.85):carve(body,*cutter(SIDE(p),N0,d,taper=t))
def top(p,d,t=.9):carve(body,*cutter([(-a,b,2) for a,b in p],D,d,taper=t))
if CAR=='gt':
    front([(-.20,.165),(.10,.165),(.155,.22),(.165,.36),(.120,.455),(.05,.485),(-.20,.485)],.10,.9)
    front([(.26,.175),(.70,.165),(.835,.235),(.80,.345),(.60,.375),(.33,.300)],.16)
    top([(.50,-1.985),(.70,-1.90),(.845,-1.72),(.862,-1.62),(.72,-1.775),(.51,-1.915)],.05)
    flank([(.44,.330),(.66,.275),(.80,.42),(.82,.66),(.72,.770),(.62,.60)],.14,.8)
    rear([(-.30,.36),(.70,.40),(.835,.56),(.825,.690),(.40,.712),(-.30,.725)],.06)
if CAR=='flat':
    front([(-.20,.225),(.40,.225),(.44,.300),(-.20,.300)],.07);front([(.50,.215),(.74,.215),(.815,.300),(.78,.385),(.53,.345)],.12)
    rear([(-.30,.605),(.60,.600),(.80,.575),(.80,.612),(.60,.645),(-.30,.652)],.03);rear([(-.30,.25),(.62,.25),(.76,.36),(.70,.415),(-.30,.415)],.06)
if CAR=='drop':
    front([(-.20,.165),(.13,.165),(.17,.245),(-.20,.245)],.10);front([(.22,.165),(.70,.158),(.815,.215),(.78,.315),(.50,.300),(.27,.245)],.18)
    top([(-.20,-1.72),(.20,-1.70),(.42,-1.45),(.36,-1.30),(-.20,-1.36)],.06,.92)
    top([(.60,-1.90),(.74,-1.84),(.855,-1.60),(.845,-1.48),(.74,-1.62),(.61,-1.80)],.03)
    flank([(-.55,.33),(-.10,.30),(.50,.36),(.78,.40),(.84,.66),(.70,.745),(.42,.66),(-.05,.50)],.10,.72)
    rear([(-.30,.30),(.62,.33),(.80,.50),(.79,.700),(.55,.745),(-.30,.755)],.10,.95)
select(body);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.bisect(plane_co=(0,0,0),plane_no=(1,0,0),clear_outer=True);bpy.ops.object.mode_set(mode='OBJECT')
mm=body.modifiers.new('m','MIRROR');mm.use_clip=True;mm.merge_threshold=.0005;bpy.ops.object.modifier_apply(modifier='m')
# ---- parts shared by the three ------------------------------------------------------------------------------
def ray(p,d):r=kit.SKIN.ray_cast(Vector(p),Vector(d).normalized());return (r[0],r[1]) if r[0] else (hit(p,d),-Vector(d).normalized())
def disc(c,nr,r,h,mat,sx=1,seg=28): # domed round lamp facing nr
    z=Vector(nr).normalized();x=Vector((0,0,1)).cross(z).normalized();y=z.cross(x);q=lambda a,k:c+x*math.cos(a)*r*k*sx+y*math.sin(a)*r*k
    rr=[[q(i/seg*math.tau,k)+z*o for i in range(seg)] for k,o in((1.04,-.03),(1,h*.15),(.86,h*.62),(.55,h*.92),(.02,h))];return mesh('disc',*ring(rr),mat,angle=50)
def halo(c,nr,r,w,mat,a0=0,a1=math.tau,off=.004,sx=1):
    z=Vector(nr).normalized();x=Vector((0,0,1)).cross(z).normalized();y=z.cross(x);full=a1-a0>6.28;k=28;return tube([c+z*off+x*math.cos(a0+(a1-a0)*i/k)*r*sx+y*math.sin(a0+(a1-a0)*i/k)*r for i in range(k if full else k+1)],w,mat,cyclic=full)
def pipes(xs,y,z,r,rx=1.):
    for x in xs:
        o=lambda q,w:[(x+math.cos(i/20*math.tau)*q*rx,w,z+math.sin(i/20*math.tau)*q) for i in range(20)];mesh('pipe',*ring([o(r,y-.22),o(r*1.05,y),o(r*.90,y+.004),o(r*.84,y-.09)]),'Chrome',angle=40);mesh('bore',*ring([o(r*.86,y-.095),o(.001,y-.10)]),'Black')
def common(s):
    Y=lambda a,b,c:(s*a,b,c);N=(-s,0,0);nose=K[0][0]
    slab([Y(0,nose-.015,.106),Y(.36,nose+.015,.106),Y(.70,nose+.115,.106),Y(.895,-1.90,.106),Y(.895,-1.735,.106),Y(0,-1.735,.106)],(0,0,1),.016,'Carbon')
    slab([Y(.80,-.90,.118),Y(.918,-.84,.118),Y(.930,.70,.118),Y(.920,.88,.118),Y(.80,.90,.118)],(0,0,1),.014,'Carbon')
    door={'gt':[(-.62,.785),(-.70,.52),(-.62,.235),(.18,.235),(.33,.42),(.42,.62),(.36,.815)],'flat':[(-.58,.80),(-.66,.55),(-.60,.235),(.40,.235),(.50,.48),(.46,.83)],'drop':[(-.66,.755),(-.73,.52),(-.64,.225),(.30,.225),(.40,.50),(.32,.775)]}[CAR]
    line([Y(2,*q) for q in door],N,.0030);line([Y(2,door[0][0],door[0][1]-.02),Y(2,door[-1][0],door[-1][1]-.03)],N,.0024)
    p=hit(Y(2,door[-1][0]-.16,.675 if CAR!='drop' else .69),N);box(p,(.012,.14,.020),'Lacquer' if CAR=='flat' else 'Gloss',bevel=.005)
    line([Y(.16,nose+.09,2),Y(.34,-1.80,2),Y(.55,-1.45,2),Y(.66,-1.16,2),Y(.40,-1.27,2),Y(0,-1.33,2)],D,.0026)
    for y in(-AX,AX):
        a=[(y+q[0]*1.015,WR+q[1]*1.015) for q in ARCH if WR+q[1]>.17];a.sort(key=lambda q:math.atan2(q[1]-WR+.3,q[0]-y));line([Y(2,*q) for q in a],N,.0055,'Black')
    zt=.835 if CAR=='flat' else .800;tube([Y(.74,-.60,zt-.02),Y(.86,-.60,zt+.030),Y(.92,-.585,zt+.045)],.010,'Gloss')
    shell=[]
    for y,k in((-.700,.30),(-.680,.66),(-.630,.94),(-.560,1.0),(-.505,.96)):shell.append([Y(.965+math.cos(i/16*math.tau)*.098*k,y,zt+.062+math.copysign(abs(math.sin(i/16*math.tau))**.8,math.sin(i/16*math.tau))*.052*k) for i in range(16)])
    mesh('mirror',*ring(shell,True),'Lacquer',angle=50);slab([Y(.965+math.cos(i/16*math.tau)*.086,-.504,zt+.062+math.copysign(abs(math.sin(i/16*math.tau))**.8,math.sin(i/16*math.tau))*.044) for i in range(16)],(0,1,0),.003,'Chrome',bevel=0)
both(common)
def patch(w0,w1,y0,y1,mat,lift,trim='Carbon',nx=10,ny=8): # panel laid on the rear deck
    P=[[hit((x*((1-k/ny)*w0+k/ny*w1),y0+(y1-y0)*k/ny,2),D,CAB)+Vector((0,0,lift)) for x in np.linspace(-1,1,nx+1)] for k in range(ny+1)];q=nx+1
    mesh('patch',[p for r in P for p in r],[(k*q+j,k*q+j+1,(k+1)*q+j+1,(k+1)*q+j) for k in range(ny) for j in range(nx)],mat,normals=False);tube([P[0][0]]+P[0][1:]+[r[-1] for r in P[1:]]+P[-1][-2::-1]+[r[0] for r in P[-2:0:-1]],.005,trim,cyclic=True)
bar=lambda pts,r,mat,off=.008:tube([Vector((x,hit((x,3,z),B).y+off,z)) for x,z in pts],r,mat)
def diffuser(xs,y,z0,z1,edge='Carbon'):
    for x in xs:slab([(x,1.70,.130),(x,y-.26,z0),(x,y-.19,z0+.06),(x,y-.17,z1),(x,1.74,z1)],(1,0,0),.012,edge)
if CAR=='gt':
    # Tall centre grille: chrome frame and fine vertical bars.
    G0=[(-.135,.165),(.135,.165),(.170,.230),(.172,.350),(.128,.450),(.05,.487),(-.05,.487),(-.128,.450),(-.172,.350),(-.170,.230)];line([(a,-3,b) for a,b in G0],F,.0085,'Chrome',cyclic=True)
    for x in np.linspace(-.13,.13,11):z1=.47-1.1*max(0,abs(x)-.05);tube([(x,hit((x,-3,.18),F).y+.035,.175),(x,hit((x,-3,z1),F).y+.035,z1)],.0035,'Rim',n=4)
    def lamps(s):
        for (a,b),(c,d) in(((.52,-1.945),(.80,-1.755)),((.54,-1.925),(.70,-1.835)),((.72,-1.800),(.845,-1.655))):tube([hit((s*(a+(c-a)*i/7),b+(d-b)*i/7,2),D)+Vector((0,0,-.012 if a!=.54 else -.026)) for i in range(8)],.0068 if a!=.54 else .005,'Head')
        for z in(.215,.262,.308):slab([(s*.32,-1.99,z),(s*.78,-1.86,z),(s*.78,-1.80,z+.006),(s*.32,-1.93,z+.006)],(0,0,1),.008,'Gloss')
        i=min(range(len(SM)),key=lambda q:abs(SM[q]-SPLIT));q=rows[i];tube([Vector((s*p.x,p.y,p.z))+Vector((s*.002,0,.001)) for p in q[4:sum(NJ)-3]],.0075,'Chrome')
        slab([(s*.905,.50,.36),(s*.80,.78,.36),(s*.80,.78,.70),(s*.900,.66,.70)],(0,.3,1),.010,'Gloss')
    both(lamps)
    bar([(x,.640+.062*(abs(x)/.84)**2.2) for x in np.linspace(-.842,.842,41)],.0105,'Led');bar([(x,.612+.066*(abs(x)/.84)**2.2) for x in np.linspace(-.80,.80,33)],.0045,'Led',.004)
    pipes((-.30,-.21,.21,.30),2.005,.335,.042);diffuser((-.66,-.44,-.12,.12,.44,.66),2.06,.150,.29)
    patch(.30,.22,.62,1.52,'Gloss',.004)
    for i in range(7):y=.70+i*.115;c=hit((0,y,2),D,CAB);w=.255-.012*i;slab([(-w,y,c.z+.016),(w,y,c.z+.016),(w-.02,y+.075,c.z+.004),(-w+.02,y+.075,c.z+.004)],(0,.1,1),.006,'Carbon')
    PLATE=(2.075,.515);box((0,2.03,.515),(.40,.07,.19),'Black',bevel=.006)
if CAR=='flat':
    def lamps(s):
        c,nr=ray((s*.70,-3.2,.98),(0,1.25,-.36));nr=(nr+Vector((s*.10,-.55,.10))).normalized();c=c+nr*.004
        disc(c-nr*.012,nr,.128,.030,'Gloss',.92);halo(c-nr*.006,nr,.128,.0075,'Lacquer',sx=.92);z=nr;x=Vector((0,0,1)).cross(z).normalized();y=z.cross(x)
        for a,b in((-.045,.040),(.045,.040),(-.045,-.040),(.045,-.040)):halo(c+x*a+y*b+z*.018,nr,.020,.0062,'Head')
        disc(c+z*.010,nr,.034,.020,'Chrome',seg=16)
        for z0 in(.245,.285,.325):slab([(s*.53,-1.975,z0),(s*.775,-1.86,z0),(s*.775,-1.81,z0+.004),(s*.53,-1.925,z0+.004)],(0,0,1),.008,'Gloss')
        tube([hit((s*x,-3,z),F)+Vector((0,-.004,0)) for x,z in((.55,.362),(.66,.378),(.765,.402))],.0060,'Head')
    both(lamps)
    bar([(x,.628-.030*(abs(x)/.80)**2.5) for x in np.linspace(-.80,.80,37)],.0110,'Led',.018)
    pipes((-.46,.46),2.065,.325,.050,1.75);diffuser((-.28,-.10,.10,.28),2.05,.165,.27)
    patch(.42,.38,1.46,1.74,'Black',.004)
    for x in np.linspace(-.37,.37,17):tube([hit((x,y,2),D,CAB)+Vector((0,0,.010)) for y in(1.475,1.56,1.65,1.725)],.0055,'Gloss',n=4)
    L0=[[(x,1.845+.115*k-.05*(abs(x)/.66)**2.5,(.812 if k==0 else .800)+ez-.045*(abs(x)/.66)**2.5) for k,ez in((0,-.012),(.35,.002),(1.0,.022),(1.0,.008),(.4,-.020))] for x in np.linspace(-.66,.66,25)];mesh('lip',*ring(L0,True),'Lacquer',angle=40)
    PLATE=(2.10,.490);box((0,2.07,.490),(.37,.05,.17),'Black',bevel=.006)
if CAR=='drop':
    def lamps(s):
        for q,w in((((.63,-1.86),(.74,-1.79),(.835,-1.62),(.838,-1.52)),.0075),(((.66,-1.80),(.75,-1.70)),.0055),(((.70,-1.76),(.785,-1.64)),.0055)):tube([hit((s*a,b,2),D)+Vector((0,0,-.012)) for a,b in q],w,'Head')
        slab([(s*.50,-2.085,.150),(s*.86,-1.905,.150),(s*.915,-1.80,.225),(s*.88,-1.86,.232),(s*.55,-2.05,.172)],(0,0,1),.010,'Carbon')
        slab([(s*.10,-2.16,.215),(s*.62,-2.02,.205),(s*.62,-1.95,.210),(s*.10,-2.09,.220)],(0,0,1),.010,'Lacquer')
        c,nr=ray((s*.735,3,.690),B);nr=(nr+Vector((s*.10,.9,0))).normalized();c=c+nr*.012;disc(c-nr*.010,nr,.078,.022,'Gloss');halo(c+nr*.010,nr,.060,.0125,'Led');halo(c,nr,.080,.007,'Lacquer');disc(c+nr*.010,nr,.026,.010,'Chrome',seg=16)
        slab([(s*.79,.42,.36),(s*.68,.80,.36),(s*.70,.80,.70),(s*.865,.62,.70)],(0,.3,1),.012,'Carbon')
        line([(s*2,a,b) for a,b in((-.55,.33),(-.10,.30),(.50,.36),(.78,.40),(.84,.66),(.70,.745),(.42,.66),(-.05,.50))],(-s,0,0),.0045,'Black',cyclic=True)
    both(lamps)
    for z in np.linspace(.47,.70,6):tube([(x,hit((x,3,z),B).y-.055,z) for x in np.linspace(-.62,.62,15)],.0042,'Rim',n=4)
    pipes((-.60,-.505,.505,.60),2.015,.400,.044);diffuser((-.70,-.42,-.20,.20,.42,.70),2.10,.150,.33)
    slab([(-.80,2.02,.800),(.80,2.02,.800),(.72,2.135,.812),(0,2.185,.822),(-.72,2.135,.812)],(0,0,1),.012,'Lacquer')
    PLATE=(2.095,.545);box((0,2.06,.545),(.37,.06,.17),'Black',bevel=.006)
wheels();finish(body,'Rival',(PLATE[0]+.003,PLATE[1]))
