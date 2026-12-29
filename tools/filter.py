"""Blender 4.3: blender -b -t 4 -P tools/filter.py. Units are metres."""
import bpy, math, os
from math import sin, cos, pi
bpy.ops.wm.read_factory_settings(use_empty=True)
# Inspect real dimensions of the source and only export the new accessory.
bpy.ops.import_scene.gltf(filepath=os.path.abspath("public/assets/hero/Camera_01_2k.gltf"))
from mathutils import Vector
for ob in bpy.context.scene.objects:
    if ob.type == 'MESH':
        pts = [ob.matrix_world @ Vector(p) for p in ob.bound_box]
        print(ob.name, "Blender axes", [(min(p[i] for p in pts), max(p[i] for p in pts)) for i in range(3)])
bpy.ops.object.select_all(action='DESELECT')
def metal(name,c,rough,met=.93):
    m=bpy.data.materials.new(name);m.use_nodes=True
    s=m.node_tree.nodes.get("Principled BSDF")
    s.inputs['Base Color'].default_value=(*c,1)
    s.inputs['Metallic'].default_value=met
    s.inputs['Roughness'].default_value=rough
    return m
gold=metal("Satin brass",(.83,.44,.142),.265)
black=metal("Anodised black",(.035,.031,.028),.31)
ink=metal("Ivory enamel",(.82,.71,.52),.5,.15)
# mm, measured at the front of the lens barrel. Turn a chamfered cross section.
def lathe(name,profile,material,n=192,ridge=False):
    verts=[];faces=[];k=len(profile)
    for i in range(n):
        a=2*pi*i/n
        for r,z in profile:
            R=r+(.19 if ridge and i%2 and r>=25 else 0)
            verts.append(((9.92255+R*cos(a))*.001,-z*.001,(33.80896+R*sin(a))*.001))
    for i in range(n):
        for j in range(k):
            faces.append((k*i+j,k*((i+1)%n)+j,k*((i+1)%n)+(j+1)%k,k*i+(j+1)%k))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob)
    ob.data.materials.append(material)
    for p in mesh.polygons: p.use_smooth=not ridge
    for e in mesh.edges:
        a,b=e.vertices
        if a%k==b%k: e.use_edge_sharp=True
    ob.select_set(True)
lathe("Thread",[(21.3,69.7),(24.92,69.7),(24.92,72.63),(24.72,72.88),(21.65,72.88),(21.3,72.6)],black)
lathe("Edge bevel",[(24.35,70.18),(25.35,70.18),(25.49,70.3),(25.49,70.68),(25.31,70.8),(24.35,70.8)],gold)
lathe("Knurled grip",[(24.86,70.8),(25.27,70.8),(25.27,72.33),(24.86,72.33)],black,360,True)
lathe("Face",[(24.1,72.34),(25.2,72.34),(25.43,72.54),(25.43,72.77),(25.19,73.0),(24.28,73.0),(24.1,72.87)],gold)
lathe("Recess",[(21.46,72.5),(21.85,72.5),(21.85,72.89),(21.7,72.93),(21.46,72.82)],gold)
# Curve the optical filter inscription along an arc.
for text,ang in (("A F T E R L I G H T",pi/2),("4 9 m m    /    U V",-pi/2)):
    for i,ch in enumerate(text):
        if ch==' ': continue
        a=ang-(i-(len(text)-1)*.5)*.046
        cu=bpy.data.curves.new("Type","FONT");cu.body=ch;cu.align_x='CENTER';cu.align_y='CENTER';cu.size=.00143;cu.resolution_u=3
        ob=bpy.data.objects.new("Engraving",cu);bpy.context.collection.objects.link(ob)
        ob.location=(.00992255+.02299*cos(a),-.07291,.03380896+.02299*sin(a))
        ob.rotation_euler=(pi/2,pi/2-a,0);ob.select_set(True);ob.data.materials.append(ink)
bpy.context.view_layer.objects.active=ob
bpy.ops.object.convert(target="MESH")
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
bpy.context.object.name="AL 49mm brass UV filter"
bpy.ops.export_scene.gltf(filepath=os.path.abspath("public/assets/filter.glb"),use_selection=True,export_format="GLB",export_yup=True)
