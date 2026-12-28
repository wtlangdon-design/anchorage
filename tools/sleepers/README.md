How the people in assets/film were made. Not part of the game; nothing here is loaded by it.
person.py renders one person (needs `pip install bpy`), run.py and run2.py list them all, glass.py adds the
frost and water. Paths inside point at /tmp: the npm package ara3d-data@1.4.0 and a checkout of
github.com/makehumancommunity/makehuman (makehuman/data), both CC0.

suit.py makes the astronaut (assets/film/suit_stand.bin and suit_sit.bin): the same CC0 body, posed,
with a suit draped on it by Blender's cloth simulation. `python suit.py -- stand out.bin` or `-- sit`.
