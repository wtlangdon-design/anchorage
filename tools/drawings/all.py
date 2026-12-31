# The fourteen sheets, from fourteen views (14.jpg, the tent, was drawn by hand with draw.py: seed 114, hand .3). 5 is the wrong way round; how far her hand has gone grows with the number.
#   python3 tools/drawings/all.py <folder with v00.png .. v13.png>
import sys, os, cv2; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from draw import draw
HAND = [0, .08, .15, .05, .25, .2, .35, .3, .5, .6, .15, .1, .35, .55]; OUT = os.path.dirname(os.path.abspath(__file__)) + "/../../assets/drawings/"
for n, k in enumerate(HAND):
    src = f"{sys.argv[1]}/v{n:02d}.png"
    if n == 5: cv2.imwrite("/tmp/flip.png", cv2.imread(src)[:, ::-1]); src = "/tmp/flip.png"
    draw(src, f"{OUT}{n:02d}.jpg", 100 + n, k, size=1024 if n > 10 else 768)
