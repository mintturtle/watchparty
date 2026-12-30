"""Rebuild the original cinema miniatures with Blender 4.5, in a fresh process.

    blender --background --factory-startup --python scripts/cinema/build.py

The objects share one local origin for instancing. Each named collection becomes
one glTF node. Coordinates below are in metres, Y up, like the browser client.
"""
import json
import math
from pathlib import Path
import random
import struct
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = random.Random(4749)
output = Path(__file__).resolve().parents[2] / "src/cinema/assets/miniatures.glb"
output.parent.mkdir(exist_ok=True, parents=True)
gold, brass, ink = "FBC059", "BE793E", "282032"
cream, snow, rose, red, wine = "FFE8BB", "FFF8E5", "F1635D", "C52F46", "691B38"
teal, mint, navy, dye = "127675", "52D2BA", "163047", "FF00FF"

palette = {}
root = None


def color(code):
    if code not in palette:
        m = bpy.data.materials.new(name=code)
        m.diffuse_color = [((int(code[i:i+2],16)/255 + .055)/1.055)**2.4
                           for i in [0,2,4]] + [1]
        m.roughness = .83
        palette[code] = m
    return palette[code]


def xyz(p):
    return p[0], -p[2], p[1]


def model(name):
    global root
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)


def finish(code, size, rot=(0,0,0), bevel=0, smooth=True):
    o = bpy.context.object
    o.parent = root
    o.scale = size[0], size[2], size[1]
    if smooth:
        for f in o.data.polygons:
            f.use_smooth = True
    o.data.materials.append(color(code))
    if bevel:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        b = o.modifiers.new("Soft edges","BEVEL")
        b.width = bevel
        b.segments = 2
        b.harden_normals = True
        o.modifiers.new("Weighted","WEIGHTED_NORMAL")
    o.rotation_euler = xyz(rot)
    return o


def box(p, size, c, r=.01, rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=xyz(p))
    return finish(c,size,rot,r,False)


def ball(p, size, c, rot=(0,0,0), n=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=n,ring_count=max(5,n//2),radius=.5,location=xyz(p))
    return finish(c,size,rot)


def drum(p, r, h, c, top=None, rot=(0,0,0), sides=24, bevel=.004):
    bpy.ops.mesh.primitive_cone_add(vertices=sides,radius1=r,radius2=r if top is None else top,
                                      depth=h,location=xyz(p))
    return finish(c,(1,1,1),rot,bevel,False)


def ring(p, major, minor, c, rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,
        major_segments=16,minor_segments=5,location=xyz(p))
    return finish(c,(1,1,1),rot)


def bar(a,b,r,c):
    direction = Vector(xyz(b)) - Vector(xyz(a))
    o = drum(tuple((u+v)/2 for u,v in zip(a,b)), r,direction.length,c,sides=12,bevel=0)
    o.rotation_euler = direction.to_track_quat("Z","Y").to_euler()
    return o


# Upholstered rocker on a black steel frame. Seat origin is at floor level.
model("Seat")
rubber="1C1C24"
cloth="8E2833"
trim="471A25"
for s in [-1,1]:
    box((s*.401,.075,.014),(.124,.118,.673),rubber,.022)
    box((s*.391,.31,.078),(.091,.482,.321),"27252A",.028)
box((0,.395,-.031),(.909,.146,.752),rubber,.062)
box((0,.495,-.052),(.919,.165,.79),cloth,.08)
box((0,.527,-.123),(.831,.122,.587),"A5323B",.06)
box((0,.917,.327),(.968,.945,.213),rubber,.1,(.098,0,0))
box((0,.924,.25),(.942,.942,.245),cloth,.119,(.098,0,0))
box((0,.913,.177),(.788,.876,.175),"A0323A",.085,(.098,0,0))
box((0,1.235,.169),(.784,.297,.189),"88212E",.093,(.098,0,0))
box((0,.946,.436),(.843,.78,.055),"30262C",.026,(.098,0,0))
box((0,1.154,.484),(.35,.133,.035),"15151B",.016)
box((0,1.154,.504),(.322,.11,.015),"DED6C5",.007)
for s in [-1,1]:
    x = s*.501
    box((x,.448,0),(.127,.61,.702),rubber,.053)
    box((x,.469,-.03),(.137,.401,.657),trim,.051)
    box((x,.729,-.059),(.174,.121,.828),"202029",.058)
    drum((x,.793,-.309),.069,.01,"090A0F",sides=14)
    ring((x,.797,-.309),.069,.009,"48454A")
    box((x,.196,-.351),(.069,.024,.024),"F6BF61",.008)

# A striped bucket with individual kernels.
model("Popcorn")
drum((0,.125,0),.098,.25,cream,.147,sides=32)
for i in range(10):
    angle = math.tau*i/10
    x,z = math.sin(angle),math.cos(angle)
    bar((x*.088,.018,z*.088),(x*.137,.24,z*.137),.026,red)
ring((0,.245,0),.146,.012,snow)
ring((0,.011,0),.1,.008,snow)
ball((0,.244,0),(.284,.135,.284),gold)
for i in range(37):
    angle=i*2.39996
    d=.137*math.sqrt(i/37)
    y=.324-.063*(d/.136)**2
    x,z=math.sin(angle)*d,math.cos(angle)*d
    ball((x,y,z),(.062,.063,.065),rng.choice([snow,cream,"FFDA7D","FFF7C6"]),(0,angle,.4),n=8)
    ball((x+.021,y+.012,z),(.032,.036,.044),cream,n=8)
for s in [-1,1]:
    ball((0,.127,s*.129),(.137,.105,.032),red)
    ball((0,.127,s*.14),(.115,.083,.023),gold)
    box((0,.127,s*.152),(.05,.05,.012),red,.004,(0,0,.785))
model("Kernel")
for p in [(0,0,0),(.034,.009,0),(.009,.028,.017),(-.019,.026,-.008)]:
    ball(p,(.063,.059,.059),rng.choice([cream,snow,"FFD56F"]),n=10)

model("Soda")
drum((0,.141,0),.073,.282,teal,.104)
drum((0,.148,0),.093,.138,mint,.1)
ring((0,.015,0),.074,.005,snow)
for s in [-1,1]:
    ball((0,.151,s*.095),(.136,.117,.017),cream)
    box((0,.147,s*.106),(.069,.069,.012),rose,.005,(0,0,.785))
    ball((0,.15,s*.112),(.035,.035,.01),cream)
drum((0,.277,0),.11,.031,snow)
drum((0,.301,0),.097,.023,cream,.086)
bar((0,.308,0),(.027,.42,0),.012,red)
bar((.026,.419,0),(.09,.451,0),.012,red)
for i in range(3):
    bar((.009*i,.31+i*.037,0),(.009*i+.003,.322+i*.037,0),.013,snow)

# First-person hand with four articulated, curled fingers. The accent
# material marks the skin region, tinted by the renderer for the chosen cast.
model("Hand")
ball((0,.015,0),(.115,.131,.066),dye,n=14)
ball((0,-.037,-.004),(.091,.09,.062),dye,n=12)
for i,length in enumerate([.091,.102,.094,.077]):
    x=-.039+i*.026
    bend=.019+i*.001
    y=.043+length*.52
    ball((x,y,.006),(.031,length,.036),dye,(.28,0,.065-i*.041),n=10)
    ball((x,y+.033,bend),(.029,.053,.033),dye,(.89,0,0),n=10)
    ball((x,y+.042,bend+.021),(.028,.03,.044),dye,(-.22,0,0),n=10)
ball((-.052,.009,.017),(.054,.093,.047),dye,(.36,0,.376),n=12)
ball((-.062,.043,.039),(.04,.066,.042),dye,(.86,0,-.074),n=10)

# The first-person lens sees the fingers at arm's length. Build continuous
# tapered rings along each bent finger instead of intersecting spheres. These
# models are right-handed and mirrored by the client for the opposite hand.
nail = "FF44FF"


def contour(points, code=dye, sides=10):
    path = [(Vector(xyz(center)), width, thickness) for center, width, thickness in points]
    vertices, faces = [], []
    up_axis = Vector((0, 0, 1))
    for j, (center, width, thickness) in enumerate(path):
        start = path[max(0, j-1)][0]
        end = path[min(len(path)-1, j+1)][0]
        tangent = (end - start).normalized()
        side = tangent.cross(up_axis).normalized()
        height = tangent.cross(side)
        for i in range(sides):
            angle = 2 * math.pi * i / sides
            vertices.append(tuple(center + side * (width*math.cos(angle)) +
                                  height * (thickness*math.sin(angle))))
        if j:
            offset = (j-1)*sides
            for i in range(sides):
                v0, v1 = offset+i, offset+(i+1)%sides
                faces.append((v0,v1,v1+sides,v0+sides))
    faces.append(tuple(reversed(range(sides))))
    last = len(vertices)-sides
    faces.append(tuple(range(last,last+sides)))
    mesh = bpy.data.meshes.new("Contour")
    mesh.from_pydata(vertices,[],faces)
    mesh.update()
    obj = bpy.data.objects.new("Contour",mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = root
    mesh.materials.append(color(code))
    for face in mesh.polygons:
        face.use_smooth = True


model("RestHand")
contour([
    ((.035,-.054,.089),.049,.042),
    ((.005,-.011,.023),.041,.033),
    ((0,0,0),.038,.029),
    ((-.007,.013,-.024),.047,.031),
    ((-.01,.022,-.057),.055,.03),
    ((-.012,.024,-.085),.053,.023),
    ((-.014,.019,-.097),.043,.014),
], sides=14)
for i,length in enumerate([.088,.096,.088,.072]):
    x=-.054+i*.027
    y=.032-.004*i
    z=-.082+.004*i
    w=.0148-i*.00066
    contour([
        ((x,y-.006,z+.016),w*1.09,w*1.25),
        ((x,y,z),w*1.07,w*1.19),
        ((x-.005,y+.003,z-length*.32),w,w*1.02),
        ((x-.007,y+.001,z-length*.46),w*1.02,w*1.05),
        ((x-.012,y-.009-i*.003,z-length*.71),w*.92,w*.93),
        ((x-.014,y-.021-i*.004,z-length*.84),w*.85,w*.9),
        ((x-.014,y-.036-i*.004,z-length*.89),w*.75,w*.79),
        ((x-.013,y-.041-i*.004,z-length*.88),w*.46,w*.45),
    ])
contour([
    ((-.027,.001,-.017),.029,.026),
    ((-.052,.009,-.041),.026,.025),
    ((-.071,.014,-.058),.02,.022),
    ((-.088,.01,-.081),.017,.018),
    ((-.093,.002,-.103),.015,.015),
    ((-.094,-.003,-.112),.012,.011),
    ((-.093,-.006,-.117),.007,.006),
])
ball((-.098,.013,-.1),(.018,.004,.021),nail,(-.31,.22,.21),n=10)

model("CupHand")
contour([
    ((.147,-.082,.141),.046,.048),
    ((.13,-.061,.097),.044,.043),
    ((.116,-.042,.065),.035,.037),
    ((.098,-.022,.042),.035,.044),
    ((.084,-.006,.018),.028,.055),
    ((.08,.003,-.008),.024,.055),
    ((.071,.003,-.029),.017,.047),
],sides=14)
for i in range(4):
    y=.047-i*.027
    radius=.077-i*.0029
    width=.0148-i*.00073
    points=[]
    for j,(angle,scale) in enumerate([(-.18,1.26),(.08,1.13),(.44,1.0),(.71,1.04),
                                       (1.04,.93),(1.32,.89),(1.5,.76),(1.57,.4)]):
        a=angle*(1.0 if i<3 else .85)
        points.append(((radius*math.cos(a),y+.004*math.sin(a)-.001*j,
                         -radius*math.sin(a)),width*scale,width*scale))
    contour(points)
contour([
    ((.113,-.038,.063),.023,.033),
    ((.085,-.009,.063),.022,.026),
    ((.066,.007,.065),.018,.02),
    ((.047,.019,.073),.017,.018),
    ((.026,.026,.079),.016,.016),
    ((.011,.027,.082),.014,.014),
    ((.004,.026,.081),.009,.009),
])
ball((.021,.028,.096),(.022,.017,.004),nail,(0,-.17,-.16),n=12)

model("TicketHand")
contour([
    ((.26,-.127,.145),.052,.049),
    ((.205,-.082,.078),.038,.036),
    ((.17,-.059,.028),.039,.044),
    ((.16,-.036,-.006),.03,.052),
    ((.136,-.022,-.029),.021,.045),
])
for i in range(4):
    y=.018-i*.024
    contour([((.162,y-.02,-.023),.016,.018),((.13,y,-.028),.015,.015),
             ((.092+i*.007,y,-.027),.013,.013),((.081+i*.007,y-.002,-.025),.008,.009)])
contour([((.17,-.061,.013),.029,.03),((.142,-.042,.035),.025,.024),
         ((.112,-.019,.032),.019,.019),((.089,-.002,.03),.017,.016),
         ((.079,.004,.028),.013,.013),((.076,.007,.027),.007,.006)])
ball((.091,.002,.046),(.024,.018,.004),nail,(-.1,-.12,-.57),n=12)

model("Ticket")
box((0,0,0),(.38,.178,.018),gold,.008)
for s in [-1,1]:
    box((0,0,s*.01),(.353,.151,.006),red,.003)
    box((-.033,0,s*.013),(.263,.126,.005),cream,.002)
    for i in range(5):
        box((.124+i*.009,0,s*.014),(.005,.102,.006),ink,.002)
    for i in range(3):
        box((-.035,0,.017*s),(.022,.106,.005),red,.002,(0,0,i*math.pi/3))

model("Register")
case="21252C"
box((0,.061,0),(.49,.122,.448),case,.014)
box((0,.066,.226),(.459,.089,.017),"16191D",.007)
box((0,.07,.238),(.119,.021,.036),"58585B",.008)
box((0,.148,-.064),(.309,.051,.172),"34353B",.012)
box((0,.248,-.067),(.112,.214,.086),case,.014,(-.173,0,0))
box((0,.394,-.011),(.502,.362,.063),case,.026,(-.157,0,0))
box((0,.398,.018),(.458,.306,.022),"45616A",.01,(-.157,0,0))
for i in range(3):
    left=.289+i*.064
    box((-.073,left,.034-(left-.39)*.157),(.228,.017,.007),"B0DDDC",.003,(-.157,0,0))
    box((.124,left,.034-(left-.39)*.157),(.087,.016,.006),"DFE8D0",.002,(-.157,0,0))
box((0,.518,.013),(.426,.043,.008),"385164",.003,(-.157,0,0))

model("Post")
drum((0,.054,0),.184,.108,brass,.14)
drum((0,.118,0),.122,.096,gold,.061)
drum((0,.535,0),.043,.832,brass,.038)
for y in [.18,.87,.954]:
    ring((0,y,0),.049,.017,gold)
ball((0,1.005,0),(.167,.168,.167),gold)
model("Palm")
drum((0,.27,0),.235,.54,"B94E49",.348)
ring((0,.526,0),.334,.034,gold)
drum((0,.538,0),.314,.029,"50304A")
for i in range(16):
    a=math.tau*i/16
    h=rng.uniform(.65,1.28)
    lean=rng.uniform(.2,.82)
    end=(math.sin(a)*math.sin(lean)*h,h*math.cos(lean)+.49,math.cos(a)*math.sin(lean)*h)
    p=tuple((u+v)/2 for u,v in zip((0,.52,0),end))
    c=rng.choice(["27886E","52AE74","307C63","67AB53"])
    o=ball(p,(.208,h,.066),c,n=10)
    d=Vector(xyz(end))-Vector(xyz((0,.52,0)))
    o.rotation_euler=d.to_track_quat("Z","Y").to_euler()
    bar((0,.52,0),p,.015,"95BF56")

model("Lamp")
drum((0,.22,0),.23,.44,ink,.12)
drum((0,1.55,0),.075,2.4,navy,.06)
for y in [.12,.42,2.49,2.62]:
    ring((0,y,0),.095,.032,gold)
drum((0,2.742,0),.08,.187,ink,.284)
ring((0,2.824,0),.258,.032,brass)
ball((0,3.126,0),(.65,.737,.65),"FFF1BE")
drum((0,3.468,0),.199,.114,ink,.06)
ball((0,3.577,0),(.123,.152,.123),gold)

model("Projector")
box((0,.37,0),(.802,.605,.83),navy,.098)
for z in [-.306,.306]:
    drum((0,.876,z),.295,.29,ink,rot=(0,0,math.pi/2),sides=20)
    for s in [-1,1]:
        drum((s*.152,.876,z),.268,.038,brass,rot=(0,0,math.pi/2))
        for i in range(6):
            a=math.tau*i/6
            drum((s*.174,.876+math.cos(a)*.167,z+math.sin(a)*.167),.062,.025,ink,
                 rot=(0,0,math.pi/2),sides=12)
drum((0,.34,-.468),.219,.284,ink,.17,rot=(math.pi/2,0,0))
ring((0,.34,-.616),.192,.027,gold,rot=(math.pi/2,0,0))
ball((0,.34,-.634),(.343,.339,.067),snow)

# Four original stylized customers. The surrounding hair shapes are built
# from swept polygon rings with asymmetrical fringes. Facial expressions are
# animated by the browser. The head pivot is just above the neck.
def profile(name,rows,code,segments=16):
    verts=[]
    for height,rx,rz,front in rows:
        for i in range(segments):
            theta=math.tau*i/segments
            verts.append(xyz((rx*math.sin(theta),height,rz*math.cos(theta)+front)))
    faces=[tuple(range(segments))[::-1]]
    for j in range(len(rows)-1):
        for i in range(segments):
            b=j*segments+i
            n=j*segments+(i+1)%segments
            faces.append((b,n,n+segments,b+segments))
    faces.append(tuple(range(len(verts)-segments,len(verts))))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent=root
    mesh.materials.append(color(code))
    for f in mesh.polygons:f.use_smooth=True
    return obj

for index,(name,skin,hair,hi) in enumerate([
    ("Mira","B9754A","302325","493337"),("Jules","F2BA8A","894826","A05832"),
    ("Toni","895137","241D22","31282B"),("Remy","EFAB79","483437","594143")
]):
    model(name)
    profile(name,[
        (-.147,.052,.059,.042),(-.137,.077,.083,.029),(-.116,.104,.111,.017),
        (-.063,.127,.126,.008),(-.009,.137,.138,.002),(.065,.14,.137,0),
        (.102,.134,.125,0),(.149,.091,.088,-.005),(.161,.041,.045,-.012)
    ],skin,20)
    for side in [-1,1]:
        ball((.134*side,-.025,-.002),(.049,.084,.051),skin,n=10)
        ball((.148*side,-.029,.009),(.021,.049,.021),"AD6548" if index!=2 else "75422D",n=8)
    ball((0,-.027,.134),(.036,.054,.039),skin,(.16,0,0),n=10)
    ball((0,-.036,.143),(.047,.031,.039),skin,n=10)
    ball((0,.081,-.019),(.31,.211,.299),hair,(.05,0,.02),n=16)
    ball((0,.001,-.064),(.285,.247,.199),hair,(.072,0,0),n=14)
    for side in [-1,1]:
        ball((.131*side,.043,-.004),(.048,.151,.139),hair,(.144,0,.012),n=10)
    if index==0:
        ball((0,.036,-.104),(.296,.296,.211),hair,n=14)
        ball((.019,.15,-.147),(.171,.176,.174),hi,n=14)
        ball((.02,.16,-.147),(.153,.167,.164),hair,n=14)
        for side in [-1,1]:
            ball((side*.078,.111,.082),(.181,.089,.093),hair,(0,.35*side,-side*.43),n=12)
            ball((side*.128,.011,.068),(.029,.183,.034),hi,(.13,0,side*.12),n=10)
            ring((side*.149,-.081,.018),.02,.004,gold,(math.pi/2,0,0))
    elif index==1:
        for i in range(7):
            x=(i-3)*.035
            ball((x,.146+.02*math.cos(i*.8),.062),(.082,.106,.161),hi if i%3==0 else hair,(-.323,0,-.411),n=10)
        for side in [-1,1]:
            ball((side*.12,-.009,.062),(.028,.112,.035),hair,n=10)
    elif index==2:
        for i in range(28):
            theta=i*2.399963
            d=math.sqrt(i/28)*.14
            x,z=math.sin(theta)*d,math.cos(theta)*d
            ball((x,.203-.109*(d/.14)**2,z-.01),(.091,.096,.105),
                 hi if i%4==0 else hair,n=10)
    else:
        for side in [-1,1]:
            ball((.126*side,-.018,-.028),(.092,.291,.216),hair,(.1,0,side*.055),n=14)
            ball((.142*side,-.071,.009),(.046,.245,.144),hi,(.211,.06,side*.088),n=12)
        ball((-.024,.113,.094),(.239,.114,.122),hair,(0,.07,.247),n=14)
        ball((.086,.092,.087),(.108,.138,.094),hair,(0,.401,.506),n=12)

# Small concessions and lobby details, shared across shelves.
model("Bottle")
drum((0,.09,0),.046,.18,"4F2C23",.049,sides=12)
drum((0,.194,0),.048,.038,"5F3020",.022,sides=12)
drum((0,.231,0),.021,.044,"573324",sides=12)
drum((0,.254,0),.023,.022,red,sides=12)
drum((0,.106,0),.05,.081,red,sides=12)
ring((0,.071,0),.048,.003,cream)
model("Pretzel")
for side in [-1,1]:
    ring((side*.036,.07,.005),.052,.014,"C97D3A",(math.pi/2,0,side*.162))
    bar((0,.045,.009),(side*.067,.112,.01),.014,"DE8D42")
for i in range(12):
    a=math.tau*i/12
    ball((.034+.05*math.cos(a),.07+.05*math.sin(a),.019),(.007,.006,.008),snow,n=6)

# Pack each miniature into one mesh while retaining flat material colours.
for parent in [o for o in bpy.data.objects if o.type=="EMPTY"]:
    bpy.ops.object.select_all(action="DESELECT")
    items=list(parent.children)
    for o in items:
        o.select_set(True)
    bpy.context.view_layer.objects.active=items[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    obj=bpy.context.object
    name=parent.name
    obj.parent=None
    bpy.data.objects.remove(parent)
    obj.name=name
    obj.data.name=name
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    colors=obj.data.color_attributes.new(name="Color",type="BYTE_COLOR",domain="CORNER")
    for poly in obj.data.polygons:
        c=obj.data.materials[poly.material_index].diffuse_color
        for loop_index in poly.loop_indices:
            colors.data[loop_index].color=c
    obj.data.materials.clear()

def order_triangles(path):
    """Keep the GLB and its URL stable when Blender visits faces out of order.

    All miniatures are opaque, indexed triangle primitives. Sort complete
    triples within a primitive, preserving winding and all vertex attributes.
    """
    data = bytearray(path.read_bytes())
    json_end = 20 + struct.unpack_from("<I", data, 12)[0]
    document = json.loads(data[20:json_end])
    binary = json_end + 8
    for mesh in document["meshes"]:
        for primitive in mesh["primitives"]:
            if primitive.get("mode", 4) != 4:
                raise ValueError("The cinema exporter expects triangle meshes")
            accessor = document["accessors"][primitive["indices"]]
            view = document["bufferViews"][accessor["bufferView"]]
            code = {5121: "B", 5123: "H", 5125: "I"}[accessor["componentType"]]
            triangle = struct.Struct("<3" + code)
            start = binary + view.get("byteOffset", 0) + accessor.get("byteOffset", 0)
            end = start + accessor["count"] * triangle.size // 3
            indices = sorted(triangle.iter_unpack(data[start:end]))
            data[start:end] = b"".join(triangle.pack(*face) for face in indices)
    path.write_bytes(data)


bpy.ops.export_scene.gltf(filepath=str(output),export_format="GLB",
    export_materials="NONE",export_vertex_color="ACTIVE",
    export_all_vertex_colors=True,export_animations=False,export_cameras=False,
    export_texcoords=False,export_yup=True,export_extras=False)
order_triangles(output)
print(output.name,output.stat().st_size,"bytes")
