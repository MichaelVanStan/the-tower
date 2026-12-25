# Looks for the whole tower

<img src="pictures/space.png" width="49%" alt="The tower as a space station"> <img src="pictures/castle.png" width="49%" alt="The tower as a medieval castle">

Two come with the tower: `public/packs/space` and `public/packs/castle`. Copy one to start from.

A look is a folder with pictures and colors. Put it in one of these places, and it can be chosen under **Look** in the panel, within seconds:

- `private/packs/`: only for you. Git ignores it.
- `public/packs/`: part of the project, for everyone who gets your copy.

A small one, with one color, a desk and a city:

    private/packs/space-station/
      pack.json
      desk.png
      sky.png

`pack.json`:

    {
      "name": "Space station",
      "by": "Your name",
      "colors": { "brass": "#6fd6ff" }
    }

Whatever you leave out stays as in the original, so you can begin with one picture and add more. The folder's name has small letters, digits and dashes. Each browser remembers its own choice; `"look": "space-station"` in `private/settings.json` is for browsers where nobody chose yet. After you change a single picture, reload the page. A change to `pack.json`, `sheet.png` or `sky.png` shows by itself.

Nothing in a pack is ever run, so one from a stranger is safe to try. Only share pictures you may share.

## Pictures

PNG files with a see-through background, named after what they replace. One dot in the picture is one dot in the tower, so stay close to the sizes below, given as width × height. A picture more than a quarter larger is made to fit, which suits the large pictures an art tool gives you. At most 4 MB and 4096 dots each way. The bottom edge stands on the floor.

| Where | Names and sizes |
|---|---|
| Penthouse | exec 87 × 56, lounge 74 × 30, olive 37 × 51, globe 30 × 42, fireplace 56 × 42, aquarium 26 × 55, chandelier 27 × 35 |
| Every floor | desk 44 × 40, deskOff 43 × 40, plant 28 × 46, salesign 36 × 45 |
| Elevator and street | lift 37 × 64, tree 68 × 83, lamp 20 × 78 |
| Kitchen | fridge 28 × 52, counter 63 × 35, table 53 × 34, window 64 × 43 |
| Staff room | couch 87 × 37, pingpong 67 × 27, coffeebar 58 × 41, vending 44 × 55, treadmill 59 × 38, arcade 38 × 51, armchair 42 × 39, floorlamp 19 × 50, festoon 83 × 21, notices 41 × 25, darts 25 × 23 |
| Furniture on the floors | labbench 53 × 42, cabinet 38 × 52, microscope 32 × 43, press 52 × 44, papers 37 × 35, vault 51 × 47, piggy 32 × 43, coins 39 × 39, cessna 62 × 44, toolcart 37 × 37, windsock 44 × 49, oven 55 × 45, boxes 40 × 36, cafe 51 × 30, house 53 × 41, bull 49 × 42, bell 35 × 42, riser 46 × 35, bulb 30 × 45, beanbag 37 × 30, telescope 35 × 45, robot 49 × 52, servers 32 × 50, sofa 63 × 31, records 55 × 29, monstera 36 × 45, bookcase 45 × 57, exambed 51 × 30, medcart 35 × 38, skeleton 20 × 50, schooldesk 40 × 33, lockers 47 × 48, easel 30 × 44, seedlings 50 × 36, tomatoes 21 × 46, sunflower 21 × 44, car 53 × 38, workbench 51 × 40, tires 30 × 33, register 51 × 42, goods 48 × 44, clothesrack 50 × 38, dumbbells 49 × 31, punchbag 39 × 52, bike 41 × 38, moviecamera 36 × 50, directorchair 32 × 36, spotlight 31 × 52, scales 34 × 46, gavel 52 × 36, filing 38 × 50, forklift 60 × 43, pallet 52 × 40, conveyor 56 × 28, rocket 40 × 54, hologram 39 × 42, spacesuit 37 × 52, throne 36 × 50, chest 36 × 33, armor 26 × 52, beachchair 43 × 48, palm 38 × 52, surfboards 38 × 48 |
| On the walls | atom 23 × 28, map 37 × 25, moneytree 25 × 28, clocks 39 × 12, planesign 27 × 28, pizzasign 28 × 28, blueprint 33 × 28, keys 22 × 28, screens 42 × 28, corkboard 39 × 28, neon 36 × 29, painting 40 × 30, heartbeat 34 × 24, chalkboard 45 × 26, potshelf 44 × 26, pegboard 37 × 29, shopsign 26 × 29, stopwatch 27 × 27, clapper 25 × 29, diploma 27 × 28, trucksign 31 × 26, porthole 29 × 30, shield 29 × 30, lifebuoy 24 × 30 |

- `sky.png` is the city behind the tower, 768 × 512, with the street 447 from the top. At night it is made darker.
- `desk` is a desk where someone is working and `deskOff` one that is quiet. Lines move on the screen of `desk`. If your screen is in another place, say where in `pack.json`: `"screen": [25, 5, 6]` is 25 from the left of the picture, 5 from its top and 6 wide.
- `roof.png` is something of its own: 64 × 12, repeated along the top of the building in place of the boxes there.
- Something for a wall is only hung if it is at most 33 high.
- People are `p0` to `p11`, about 25 × 50, each with these pictures: `front`, `frontStep`, `back`, `backStep`, `sit`, `sitType`, `sleep` and `walk0` to `walk7`, so `p0.front.png`. `sit`, `sleep` and `walk` face right. Paint shirts in magenta, such as `#eb28c8`: that becomes the color of their project. Change all pictures of a person or none.

With many pictures, put them on one sheet: `sheet.png`, and in `pack.json` where each one is, as left, top, width and height:

    "sheet": { "desk": [0, 0, 44, 40], "lift": [45, 0, 37, 64] }

A picture with a file of its own goes before the one on the sheet.

`public/art/atlas.png` has the originals, and `atlas.json` says where each one is.

## Colors

Written as `#rrggbb`. Floors keep the color of their project.

| Where | Names and originals |
|---|---|
| Building | outline `#17141c`, roof `#2b2733`, ledge `#3b3644`, ledgeEdge `#575063`, mast `#6d6679`, slab `#322d3a`, slabEdge `#4b4456` |
| Street | ground `#1c1922`, parking `#35313e`, parkingTop `#443f50`, parkingCurb `#514c5c`, parkingLines `#d9d3c4`, shaft `#1d2c3d`, shaftLines `#263a50`, rails `#4b6d8c` |
| Penthouse | penthouse `#8c6a2f`, penthouseWall `#2a1f1c`, windowFrames `#3b2d24`, brass `#c79a45`, panels `#3a2a22`, panelsLight `#46342a`, penthouseFloor `#4a2f22`, carpet `#6d2430`, board `#1d3029`, boardLines `#33503f`, boardFrame `#0f1512` |
| Kitchen | kitchen `#4fa39a`, kitchenWall `#c9dcd2`, kitchenTiles `#b4cbc0`, boards `#8a5f3c` |
| Staff room | staffroom `#b9643a`, staffroomWall `#57404d`, staffroomLines `#523b48`, staffroomPanel `#3d2c37`, staffroomRail `#6e5260`, staffroomFloorEdge `#a3744b`, door `#2b2030`, doorGlass `#7fb0c9`, doorShine `#a9d0e2`, doorHandle `#d8b45a` |
| A free half floor | empty `#4a4553`, emptyWall `#231f2b`, emptyLines `#1e1a25` |

## With an art tool

Both looks were drawn by OpenAI's image model, about 6 cents a picture and ten pictures a look. `tools/looks-art.mjs` has the words used: each new picture starts from one of the first ones, so sizes, places and poses stay the same. `python tools/looks.py space` cuts them up and writes the folder. For a look of your own, add it to both. The first pictures are not in this repository because of their size, so ask for them in an issue, or start from the sheet of a look.
