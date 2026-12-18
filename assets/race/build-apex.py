import bpy, math, os
from mathutils import Vector
out='/tmp/gauas-race-model-v1'
os.makedirs(out,exist_ok=True)
old=bpy.context.window.scene
scene=bpy.data.scenes.new('Apex Circuit • export')
bpy.context.window.scene=scene
def mat(n,c,m=0,r=.42,em=0):
    z=bpy.data.materials.new(n);z.diffuse_color=(*c,1);z.use_nodes=True
    p=z.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=m;p.inputs['Roughness'].default_value=r
    if em: p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=em
    return z
paint=mat('Saffron enamel',(.8,.148,.018),.61,.27)
black=mat('Graphite',(.025,.03,.04),.46,.34)
glass=mat('Smoked indigo glass',(.065,.13,.22),.75,.18)
tire=mat('Rubber',(.018,.021,.025),0,.82)
rim=mat('Machined alloy',(.53,.55,.60),.8,.24)
white=mat('Ivory',(.86,.82,.61),.2,.31)
lamp=mat('Headlights',(.75,.9,1),.15,.25,2)
stop=mat('Taillights',(.95,.035,.018),.2,.28,1.55)
def bevel(o,w):
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new('Rounded manufacturing edges','BEVEL');mod.width=w;mod.segments=2
    mod2=o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
def box(n,loc,dims,m,b=.035):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=n;o.dimensions=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
    if b: bevel(o,b)
    return o
def mesh(n,vs,fs,m,b=.04):
    data=bpy.data.meshes.new(n);data.from_pydata(vs,[],fs);data.update()
    o=bpy.data.objects.new(n,data);scene.collection.objects.link(o);o.data.materials.append(m)
    if b: bevel(o,b)
    return o
def loft(n,rows,m,b):
    vs=[(x,y,z) for y,w,lo,hi in rows for x,z in [(-w,lo),(w,lo),(w,hi),(-w,hi)]]
    fs=[(0,3,2,1)]
    for i in range(len(rows)-1):
        for j in range(4): a=4*i+j;q=4*i+(j+1)%4;fs.append((q,a,a+4,q+4))
    k=4*(len(rows)-1);fs.append((k,k+1,k+2,k+3))
    return mesh(n,vs,fs,m,b)
def cylinder(n,loc,r,depth,m):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=depth,location=loc,rotation=(0,math.pi/2,0))
    o=bpy.context.object;o.name=n;o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=(len(p.vertices)==4)
    bevel(o,.027)
    return o
try:
    loft('Wedge body', [(-2.04,.82,.30,.57),(-1.72,1.02,.25,.82),(-.85,1.01,.25,.86),(.64,.96,.25,.78),(1.27,.98,.27,.70),(1.91,.81,.30,.47),(2.08,.68,.32,.40)],paint,.075)
    loft('Canopy', [(-1.27,.73,.79,.84),(-.62,.62,.81,1.34),(.32,.59,.78,1.28),(.89,.73,.74,.81)],glass,.065)
    box('Roof carbon spine',(0,-.18,1.32),(1.14,.62,.052),black)
    box('Ivory roof stripe',(0,-.18,1.35),(.19,.58,.018),white,.008)
    nose=box('Hood center stripe',(0,1.15,.718),(.19,.58,.016),white,.008);nose.rotation_euler.x=-.12
    box('Front air intake',(0,1.981,.345),(1.12,.11,.146),black)
    box('Front splitter',(0,1.86,.269),(1.59,.35,.07),black)
    box('Rear diffuser',(0,-1.9,.315),(1.5,.28,.14),black)
    box('Rear wing',(0,-1.73,1.107),(1.96,.38,.085),black)
    box('Rear wing accent',(0,-1.81,1.157),(1.79,.061,.017),white,.008)
    for s in (-1,1):
        box('Wing bracket',(s*.63,-1.67,.945),(.078,.13,.3),black)
        box('Mirror',(s*.88,.39,.96),(.22,.19,.125),paint)
        box('Side skirt',(s*.943,-.01,.315),(.11,1.47,.17),black)
        box('Headlight',(s*.61,1.78,.504),(.39,.16,.081),lamp)
        box('Tail light',(s*.62,-1.984,.541),(.44,.103,.107),stop)
        for y in (-1.23,1.29):
            cylinder('Tyre',(s*.99,y,.375),.375,.25,tire)
            cylinder('Wheel face',(s*1.114,y,.375),.236,.028,rim)
            cylinder('Wheel hub',(s*1.135,y,.375),.091,.039,black)
            for i in range(5):
                a=2*math.pi*i/5;cylinder('Lug',(s*1.137,y+math.cos(a)*.151,.375+math.sin(a)*.151),.023,.018,black)
    bpy.ops.export_scene.gltf(filepath=out+'/apex.glb',export_format='GLB',use_active_scene=True,export_apply=True,export_cameras=False,export_lights=False)
    bpy.context.window.scene=old
    print('Temporary model scene left inactive for inspection')
    print('APEX_EXPORTED',os.path.getsize(out+'/apex.glb'))
finally:
    if bpy.context.window.scene!=old:bpy.context.window.scene=old
