"""Build the playable wash lot from the source GLBs with Blender's glTF tools.

Run Blender in background mode with --python-exit-code 1 --python followed by
this script. Pass -- --starter for the opening lot or -- --preview /absolute/path.png to render an inspection image.
"""
import json
import math
from pathlib import Path
import random
import struct
import sys

import bpy
from mathutils import Vector

frontend = Path(__file__).resolve().parents[1]
assets = frontend / 'src' / 'assets'
options = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
starter = '--starter' in options
asset_path = assets / ('Car Wash Starter Lot.glb' if starter else 'Car Wash Lot.glb')
half_width = 12.8 if starter else 24.8
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
randomizer = random.Random(72)
layout_stages = {}


def color(hex_code):
    channels = [int(hex_code[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in channels)


def material(name, hex_code, roughness=.76, glow=0):
    mat = bpy.data.materials.new(name)
    rgba = (*color(hex_code), 1)
    mat.diffuse_color = rgba
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = rgba
    shader.inputs['Roughness'].default_value = roughness
    if glow:
        shader.inputs['Emission Color'].default_value = rgba
        shader.inputs['Emission Strength'].default_value = glow
    return mat


cream = material('Warm ivory walls', 'e5d5c3')
cap = material('Porcelain wall caps', 'f3eee4')
blue = material('Cobalt architectural trim', '185ab1', .38)
base = material('Slate kickplate', '777987')
glass = material('Blue window glazing', '428ba4', .28)
sky_glass = material('Upper window glazing', '65a8bc', .29)
light = material('Warm wall light', 'fff0ce', .3, 2)
white = material('Ivory road paint', 'fff0d8')
yellow = material('Safety yellow paint', 'f5b947')
asphalt = material('Wash lot asphalt', '595660')
road = material('Street asphalt', '535860')
walk = material('Warm paving concrete', 'bcada3')
seam = material('Paver joints', 'a49287')
bed = material('Planter soil', '685444')
greens = [material('Hedge green '+str(i), code, .95)
          for i,code in enumerate(('608b2a','6e982b','7ba531'))]


def box(name, location, size, mat, rounding=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=location)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if rounding:
        bevel = obj.modifiers.new('Corner radius', 'BEVEL')
        bevel.width = rounding
        bevel.segments = 2
        obj.modifiers.new('Weighted face normals', 'WEIGHTED_NORMAL')
    return obj


def flat_polygon(name, outline, z, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(x,y,z) for x,y in outline], [], [list(range(len(outline)))])
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    return obj


def merge(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    obj.data.name = name
    return obj


def load(asset, name, location=(0,0,0), scale=1, rotation=0, omit=(), shared_materials=None, keep_parts=False):
    prior = set(scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(assets / asset))
    bpy.context.view_layer.update()
    imported = [obj for obj in scene.objects if obj not in prior]
    collection_empties = []
    meshes = []
    for obj in imported:
        if obj.type != 'MESH' or obj.name.startswith(omit):
            collection_empties.append(obj)
            continue
        if shared_materials is not None:
            for slot in obj.material_slots:
                mat = slot.material
                key = mat.name.rsplit('.',1)[0] if mat.name.rsplit('.',1)[-1].isdigit() else mat.name
                slot.material = shared_materials.setdefault(key,mat)
        meshes.append(obj)
    if keep_parts:
        root = bpy.data.objects.new(name,None)
        scene.collection.objects.link(root)
        for obj in meshes:
            transform = obj.matrix_world.copy()
            obj.parent = root
            obj.matrix_world = transform
    else:
        for obj in meshes:
            transform = obj.matrix_world.copy()
            obj.parent = None
            obj.matrix_world = transform
        bpy.context.scene.cursor.location = (0,0,0)
        root = merge(meshes,name)
        bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
        if rotation:
            bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
            root.rotation_mode = 'XYZ'
    for obj in collection_empties:
        bpy.data.objects.remove(obj,do_unlink=True)
    root.location = location
    root.scale = (scale,)*3 if isinstance(scale,(float,int)) else scale
    root.rotation_euler.z = rotation
    return root


def duplicate(template, name, location, rotation=0, scale=(1,1,1)):
    obj = template.copy()
    scene.collection.objects.link(obj)
    obj.name = name
    obj.location = location
    obj.rotation_euler.z = rotation
    obj.scale = scale
    return obj


grass_asset = load('grass-tile.glb', 'Lawn tile', omit=('Short Grass Tufts',))
grass = grass_asset.data.materials[0]
bpy.data.objects.remove(grass_asset,do_unlink=True)
lawn = flat_polygon('Textured grounds', [(-170,-112),(170,-112),(170,140),(-170,140)], -.40, grass)
uv = lawn.data.uv_layers.new()
for loop in lawn.data.loops:
    x,y,_ = lawn.data.vertices[loop.vertex_index].co
    uv.data[loop.index].uv = ((x+40)/2,(y+24)/2)

box('Raised car wash lot', (0,-.75,-.23), (half_width*2,23.7,.42), blue, .065)
box('Paved lot surface', (0,-.75,-.032), (half_width*2-.10,23.62,.064), asphalt, .04)
box('Street', (0,-22.21,-.31), (340,18.02,.17), road)
box('Paved pedestrian walkway', (0,-13.02,-.22), (half_width*2+3.4,1.64,.24), walk, .04)
box('Far road curb', (0,-13.86,-.228), (half_width*2+7.4,.14,.12), cap, .023)
for x in range(-int(half_width+2),int(half_width+3)):
    box('Walkway expansion joint', (x,-13.02,-.098), (.018,1.55,.007), seam)
for y in (-14.1,-30.32):
    box('Street edge line', (0,y,-.222), (340,.092,.009), white)
for y in (-22.08,-22.34):
    box('Street center line', (0,y,-.222), (340,.071,.009), yellow)
for x in range(-168,171,5):
    for y in (-18.11,-26.33):
        box('Street dashed line', (x,y,-.221), (2.35,.075,.01), white)


def back_wall():
    box('Continuous rear wall', (0,10.9,2.86), (half_width*2,.38,5.72), cream, .035)
    box('Rear wall cobalt cornice', (0,10.66,5.55), (half_width*2+.05,.15,.22), blue,.035)
    box('Rear wall porcelain cap', (0,10.9,5.77), (half_width*2+.2,.51,.17), cap,.04)
    box('Rear wall slate base', (0,10.676,.40), (half_width*2-.15,.115,.80), base,.025)
    lamps = (-10,-5,0,4.5,9.5) if starter else (-21,-16,-7,2.3,11.6,17.9,22.4)
    for x in lamps:
        box('Rear wall lamp housing', (x,10.63,4.88), (2.12,.15,.185), base,.045)
        box('Rear wall lamp diffuser', (x,10.536,4.85), (1.98,.08,.115), light,.027)


def side_wall():
    x = -half_width+.18
    box('Window wall lower band', (x,-.77,1.57), (.38,23.4,3.14), cream,.026)
    box('Window wall upper band', (x,-.77,5.07), (.38,23.4,1.37), cream,.024)
    box('Window wall slate base', (x+.224,-.77,.4), (.115,23.34,.8), base,.024)
    box('Window wall cobalt cornice', (x+.22,-.77,5.55), (.15,23.48,.22), blue,.034)
    box('Window wall porcelain cap', (x,-.77,5.77), (.51,23.55,.17), cap,.04)
    spans = [(-10,-6.3),(-3.5,.2),(3,6.7)]
    edges = [-12.47]
    for start,end in spans:
        edges += [start,end]
        center = (start+end)/2
        width = end-start
        box('Window lower panes',(x,center,3.56),(.12,width,.82),glass)
        box('Window upper panes',(x,center,4.18),(.12,width,.43),sky_glass)
        for z in (3.13,3.96,4.405):
            box('Porcelain window transom',(x+.09,center,z),(.29,width+.10,.07),cap,.012)
        for division in range(5):
            box('Porcelain window mullion',(x+.09,start+width*division/4,3.77),(.29,.062,1.29),cap,.012)
    edges.append(10.93)
    for start,end in zip(edges[::2],edges[1::2]):
        center=(start+end)/2
        box('Wall section between windows',(x,center,3.77),(.38,end-start,1.31),cream)
        if end-start > 2.7:
            box('Side wall lamp housing',(x+.24,center,4.22),(.15,1.51,.19),base,.036)
            box('Side wall lamp diffuser',(x+.337,center,4.19),(.08,1.39,.115),light,.025)
    box('Cobalt entrance pier',(x,-12.44,2.85),(.55,.45,5.71),blue,.035)


back_wall()
side_wall()
box('Low open-side perimeter wall', (half_width-.16,-.8,.225), (.27,23.4,.45), cream,.032)
box('Open-side wall coping', (half_width-.16,-.8,.46), (.38,23.52,.13), cap,.033)

bay_x = (-5.2,) if starter else (-16.7,-7.6,1.5,10.6)
bay_days = (1,) if starter else (1,16,31,51)
bay_materials = {}
for number,(x,day) in enumerate(zip(bay_x,bay_days),1):
    bay = load(f'Car Wash Bay {number}.glb', f'Wash Bay {number}', (x,6.61,.025), .855,
               omit=('Rear wall panel','Side wall'), shared_materials=bay_materials)
    layout_stages[bay.name] = (day,None)
    for side in (-1,1):
        lane = box(f'Bay {number} approach {side}',(x+3.91*side,.67,.006),(.075,5.25,.01),yellow)
        layout_stages[lane.name] = (day,None)
    threshold = box(f'Bay {number} threshold',(x,-1.97,.006),(7.82,.074,.01),yellow)
    layout_stages[threshold.name] = (day,None)
    if day > 1:
        dashes = []
        for offset in range(-3,4):
            for y in (3.65,9.64):
                dashes.append(box('Preview footprint dash',(x+offset*1.14,y,.018),
                                  (.68,.09,.024),yellow,.01))
        for offset in range(5):
            for side in (-1,1):
                dashes.append(box('Preview footprint dash',(x+side*3.91,4.37+offset*1.13,.018),
                                  (.09,.68,.024),yellow,.01))
        marker = merge(dashes,f'Bay {number} construction preview')
        layout_stages[marker.name] = (day-1,day)

racks = (
    ('rack_shampoo','Shampoo',1),('rack_wax','Wax',7),('rack_tire_shine','Tire shine',35),
    ('rack_interior_cleaner','Interior cleaner',46),('rack_detailing','Detailing',26),
    ('rack_engine_oil','Engine oil',20),('rack_glass_cleaner','Glass cleaner',40),
    ('Brake Fluid Display Rack','Brake fluid',54),('rack_wheel_cleaner','Wheel cleaner',56),
    ('rack_coolant','Coolant',58),('rack_microfiber','Microfiber',61),('rack_degreaser','Degreaser',63),
)
office_x, office_y = half_width-4.62, 3.99
rack_x = -half_width+(1.72 if starter else 1.8)
rack_scale = .68 if starter else .535
for i,(asset,name,day) in enumerate(racks[:2] if starter else racks):
    rack_y = -1.35+i*2.57 if starter else -10.8+i*1.86
    # Rotate the source racks from local -Y to +X, toward the right perimeter wall.
    rack = load(f'racks/{asset}.glb',name+' rack',(rack_x,rack_y,0),rack_scale,math.pi/2)
    layout_stages[rack.name] = (day,None)

aisle_start, aisle_end = (-2.65,2.50) if starter else (-11.87,10.70)
aisle_left = -half_width+.29
aisle_right = rack_x+(1.42 if starter else 1.03)
box('Rack aisle boundary',(aisle_right,(aisle_start+aisle_end)/2,.007),
    (.071,aisle_end-aisle_start,.01),yellow)
for y in (aisle_start,aisle_end):
    box('Rack aisle end',((aisle_left+aisle_right)/2,y,.007),
        (aisle_right-aisle_left,.071,.01),yellow)

load('Isometric Reception and Store Room.glb','Reception and stock room',
     (office_x,office_y,.035),.88)

def arrow(x,y,angle):
    shape=[(-.16,-.74),(.16,-.74),(.16,.16),(.42,.16),(0,.79),(-.42,.16),(-.16,.16)]
    c,s = math.cos(angle),math.sin(angle)
    return flat_polygon('Traffic direction arrow',[(x+u*c-v*s,y+u*s+v*c) for u,v in shape],.013,white)

for x,day in zip(bay_x,bay_days):
    layout_stages[arrow(x,-4.15,0).name] = (day,None)
for x in ((-2.5,2.8) if starter else (-13.2,-5.2,2.8,10.8)):
    arrow(x,-8.55,math.pi/2)
for x in ((-7.2,8.9) if starter else (-17.4,15.7)):
    arrow(x,-10.43,0 if x<0 else math.pi)
for y in (-10,-8.2,-6.4,-4.6):
    box('Entry lane center dashes',(-9.2 if starter else -19.5,y,.007),(.069,.79,.012),yellow)

fence_z = -.02
fence_spans = [(-12.8,1),(-5.9,5),(10.95,1)] if starter else [(-25,2),(-15.4,11),(17.8,3)]
first_post = fence_spans[0][0]
first_panel = first_post+1.275
panels = load('fence-panel.glb','Perimeter fence panel',(first_panel,-12.33,fence_z),1.33)
post = load('fence-post.glb','Concrete perimeter post',(first_post,-12.33,fence_z),1.33)
for start,count in fence_spans:
    for index in range(count):
        x = start+(index+.5)*2.55
        if start != first_post or index:
            panel_scale = .93 if starter and start == 10.95 else 1.33
            duplicate(panels,'Perimeter fence panel',(x,-12.33,fence_z),scale=(panel_scale,1.33,1.33))
    for index in range(count+1):
        if start != first_post or index:
            x = min(half_width+.25,start+index*2.55)
            duplicate(post,'Concrete perimeter post',(x,-12.33,fence_z),scale=(1.33,)*3)
load('barrier-gate.glb','Entry barrier gate',(-10.25 if starter else -19.7,-12.28,fence_z),1.31,keep_parts=True)
load('barrier-gate.glb','Exit barrier gate',(10.95 if starter else 17.7,-12.28,fence_z),1.16,math.pi,keep_parts=True)

for x in ((-11.5,-4,-.5,3.5) if starter else (-22.4,-13,-9,-5,-1,3,7,11,20,23)):
    box('Hedge planter',(x,-11.61,.14),(2.6,.58,.30),bed,.08)
    for j in range(5):
        scale = randomizer.uniform(.83,1.13)
        box('Clipped hedge foliage',(x+(j-2)*.47,-11.61,.40),(scale*.64,.67,scale*.60),
            greens[j%3],.16)

sign_x = 3.45 if starter else 6.8
for x in (sign_x-1.25,sign_x+1.25):
    box('Roadside sign post',(x,-10.87,.97),(.16,.19,1.94),base,.022)
box('Roadside sign housing',(sign_x,-10.9,2.35),(4.15,.41,1.76),blue,.17)
box('Roadside sign inset',(sign_x,-11.129,2.35),(3.93,.071,1.53),blue,.12)
letters = bpy.data.curves.new('Roadside sign text','FONT')
letters.body = 'CAR WASH'
letters.align_x = 'CENTER'
letters.align_y = 'CENTER'
letters.size = .56
letters.extrude = .014
letters.materials.append(white)
sign = bpy.data.objects.new('CAR WASH sign lettering',letters)
scene.collection.objects.link(sign)
sign.location = (sign_x,-11.185,2.33)
sign.rotation_euler.x = math.pi/2
bpy.ops.object.select_all(action='DESELECT')
sign.select_set(True)
bpy.context.view_layer.objects.active = sign
bpy.ops.object.convert(target='MESH')

def tree_shadow_template():
    """Bake a softly feathered canopy and trunk silhouette into one shared decal."""
    texture_size = 96
    image = bpy.data.images.new('Tree shadow silhouette', texture_size, texture_size, alpha=True)
    canopy = [
        (1.48, .02, .67, .67), (1.95, -.24, .70, .52),
        (1.87, .41, .66, .52), (2.38, .12, .57, .68),
        (2.69, -.19, .41, .45), (2.18, -.51, .49, .42),
    ]
    pixels = []
    for row in range(texture_size):
        y = -1.25 + 2.5*(row+.5)/texture_size
        for column in range(texture_size):
            x = -.3 + 3.75*(column+.5)/texture_size
            edge = min(math.hypot((x-cx)/rx,(y-cy)/ry) for cx,cy,rx,ry in canopy)
            crown = max(0,min(1,(1.13-edge)/.30))
            trunk = max(0,1-abs(y)/.18)*max(0,min(1,x/.13,(1.64-x)/.34))
            pixels.extend((.066,.081,.030,.46*max(crown,trunk*.84)))
    image.pixels.foreach_set(pixels)
    image.pack()

    ink = material('Soft tree shadow on grass','3b442a')
    ink.surface_render_method = 'BLENDED'
    shader = ink.node_tree.nodes.get('Principled BSDF')
    tex = ink.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    ink.node_tree.links.new(tex.outputs['Color'],shader.inputs['Base Color'])
    ink.node_tree.links.new(tex.outputs['Alpha'],shader.inputs['Alpha'])

    shadow = flat_polygon('Tree shadow', [(-.3,-1.25),(3.45,-1.25),(3.45,1.25),(-.3,1.25)], 0, ink)
    uv = shadow.data.uv_layers.new()
    for i,coord in enumerate(((0,0),(1,0),(1,1),(0,1))):
        uv.data[i].uv = coord
    return shadow


side = half_width+4.6
# A few staggered trees per lawn, with clear grass between the canopies.
tree_positions = [
    (-side,-9.8),(-side-2.1,-3.0),(-side-.4,4.2),(-side-3.4,11.5),(-side-7.2,3.4),
    (side+1.0,-9.6),(side+3.4,-3.4),(side,3.4),(side+4.9,8.4),(side+1.3,13.9),
    (-half_width*.86,14.7),(-half_width*.42,16.2),(half_width*.08,14.0),
    (half_width*.57,16.2),(half_width*.93,14.1),
    (-half_width*.94-4.0,22.0),(-half_width*.31,23.3),(half_width*.36,22.1),
    (half_width*.96+4.2,23.5),
    (-half_width-5.4,-37.7),(-half_width*.48,-35.9),(half_width*.24,-38.2),
    (half_width*.87,-35.8),(half_width+7.4,-38.2),
]
if not starter:
    tree_positions.extend([
        (-half_width*.64,20.0),(half_width*.79,20.8),(-side-7.6,14.8),(side+9.2,1.0),
    ])

# Separate tree groups on the remote lawns, leaving broad gaps near the site.
tree_positions.extend([
    (-half_width-16.5,4.8),(-half_width-21.0,9.6),(-half_width-15.0,16.2),
    (-half_width-8.0,29.2),(-half_width-2.0,34.0),
    (-half_width*.34,40.0),(half_width*.23,35.6),(half_width*.72,39.2),
    (half_width+12.7,25.5),(half_width+18.5,20.4),(half_width+16.0,13.1),
    (half_width+14.0,-3.2),(half_width+22.5,-7.1),
    (-half_width-13.0,-45.0),(-half_width-5.0,-49.0),
    (half_width*.36,-46.0),(half_width+12.8,-45.5),
])

tree_types = [load('tree-rounded.glb','Rounded grounds tree',(*tree_positions[0],-.39),1.94),
              load('tree-tall.glb','Tall grounds tree',(*tree_positions[1],-.39),1.72)]
trees = list(tree_types)
for i,(x,y) in enumerate(tree_positions[2:]):
    scale = randomizer.uniform(1.55,2.21)
    trees.append(duplicate(tree_types[i%2],'Grounds tree',(x,y,-.39),
                           randomizer.uniform(0,math.tau),(scale,)*3))

shadow = tree_shadow_template()
for index,tree in enumerate(trees):
    scale = tree.scale.x*.70
    x,y,_ = tree.location
    if index == 0:
        shadow.location = (x,y,-.392)
        shadow.rotation_euler.z = math.radians(137)
        shadow.scale = (scale,scale,1)
    else:
        duplicate(shadow,'Tree shadow',(x,y,-.392),math.radians(137),(scale,scale,1))


scene.name = 'Idle Car Wash Empire'
bpy.ops.export_scene.gltf(
    filepath=str(asset_path), export_format='GLB', export_apply=True,
    export_animations=False, export_cameras=False, export_lights=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
)



def add_day_sequence(path, stages):
    """Set a glTF STEP clip where time zero previews Day 1 and time 99 previews Day 100."""
    with path.open('rb') as stream:
        magic,version,_ = struct.unpack('<4sII',stream.read(12))
        json_size,json_type = struct.unpack('<I4s',stream.read(8))
        model = json.loads(stream.read(json_size))
        binary_size,binary_type = struct.unpack('<I4s',stream.read(8))
        binary = bytearray(stream.read(binary_size))
    assert (magic,version,json_type,binary_type) == (b'glTF',2,b'JSON',b'BIN\0')
    nodes = {node['name']:i for i,node in enumerate(model['nodes'])}

    def accessor(rows, type_name):
        binary.extend(b'\0'*(-len(binary)%4))
        offset = len(binary)
        width = 1 if type_name == 'SCALAR' else 3
        for row in rows:
            binary.extend(struct.pack('<'+'f'*width,*row))
        views = model['bufferViews']
        views.append({'buffer':0,'byteOffset':offset,'byteLength':len(binary)-offset})
        item = {'bufferView':len(views)-1,'componentType':5126,'count':len(rows),'type':type_name}
        if type_name == 'SCALAR':
            item.update(min=[rows[0][0]],max=[rows[-1][0]])
        model['accessors'].append(item)
        return len(model['accessors'])-1

    samplers = []
    channels = []
    times_by_days = {}
    for name,(first,last) in stages.items():
        if first == 1 and last is None:
            continue
        node_id = nodes[name]
        open_scale = tuple(model['nodes'][node_id].get('scale',[1,1,1]))
        hidden = (0,0,0)
        days = tuple(sorted({1,first,100,*([last] if last is not None else [])}))
        values = [open_scale if day >= first and (last is None or day < last) else hidden for day in days]
        if days not in times_by_days:
            times_by_days[days] = accessor([(day-1,) for day in days],'SCALAR')
        samplers.append({'input':times_by_days[days], 'output':accessor(values,'VEC3'),
                         'interpolation':'STEP'})
        channels.append({'sampler':len(samplers)-1,'target':{'node':node_id,'path':'scale'}})
    model['animations'] = [{'name':'Facility unlock preview','samplers':samplers,'channels':channels}]
    model['buffers'][0]['byteLength'] = len(binary)
    encoded = json.dumps(model,separators=(',',':')).encode('utf-8')
    encoded += b' '*(-len(encoded)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(encoded)+len(binary),len(encoded),b'JSON')
                     +encoded+struct.pack('<I4s',len(binary),b'BIN\0')+binary)


add_day_sequence(asset_path,layout_stages)

if '--' in sys.argv and '--preview' in sys.argv[sys.argv.index('--')+1:]:
    for mat in bpy.data.materials:
        if mat.node_tree:
            shader = next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
            if shader:
                mat.diffuse_color = shader.inputs['Base Color'].default_value
    grass.diffuse_color = (*color('78992f'),1)
    target = Vector((0,-.75,1.3))
    camera_data = bpy.data.cameras.new('Lot overview')
    camera = bpy.data.objects.new('Lot overview',camera_data)
    scene.collection.objects.link(camera)
    camera.location = target+Vector((30,-55,51))
    camera.rotation_euler = (target-camera.location).to_track_quat('-Z','Y').to_euler()
    camera_data.type = 'ORTHO'
    camera_data.ortho_scale = 62
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x = 1440
    scene.render.resolution_y = 900
    scene.render.resolution_percentage = 100
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.display.shading.cavity_type = 'BOTH'
    scene.display.shading.show_shadows = True
    scene.display.shading.studiolight_rotate_z = .4
    scene.world = bpy.data.worlds.new('Exterior preview backdrop')
    scene.world.color = (.18,.25,.08)
    scene.display.shading.background_type = 'WORLD'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.exposure = .45
    scene.render.filepath = str(Path(sys.argv[sys.argv.index('--preview')+1]).resolve())
    bpy.ops.render.render(write_still=True)
