// Original floor plans on a 1600 x 900 board. Rooms carry the callout names that shooter players use. Doors are gaps drawn over the walls.
export const BOARD = { w: 1600, h: 900 };

export const MAPS = [
  {
    name: "Skydock",
    rooms: [
      { x: 90, y: 150, w: 400, h: 290, label: "A site" },
      { x: 90, y: 480, w: 280, h: 330, label: "Garage" },
      { x: 530, y: 150, w: 520, h: 200, label: "Heaven" },
      { x: 410, y: 480, w: 420, h: 330, label: "Mid" },
      { x: 530, y: 390, w: 520, h: 50, label: "", hall: true },
      { x: 1090, y: 150, w: 420, h: 340, label: "B site" },
      { x: 870, y: 530, w: 640, h: 280, label: "Market" },
    ],
    doors: [
      { x: 485, y: 250, w: 50, h: 70 }, { x: 200, y: 435, w: 70, h: 50 },
      { x: 365, y: 610, w: 50, h: 70 }, { x: 740, y: 345, w: 80, h: 50 },
      { x: 1045, y: 390, w: 50, h: 50 }, { x: 620, y: 435, w: 80, h: 50 },
      { x: 825, y: 640, w: 50, h: 70 }, { x: 1260, y: 485, w: 80, h: 50 },
    ],
    crates: [
      { x: 470, y: 700, w: 80, h: 70 }, { x: 560, y: 720, w: 50, h: 50 },
      { x: 1360, y: 720, w: 110, h: 60 }, { x: 120, y: 180, w: 70, h: 50 },
    ],
  },
  {
    name: "Canopy",
    rooms: [
      { x: 90, y: 150, w: 560, h: 240, label: "A site" },
      { x: 690, y: 150, w: 260, h: 420, label: "Mid" },
      { x: 990, y: 150, w: 520, h: 240, label: "B site" },
      { x: 90, y: 430, w: 260, h: 380, label: "Long" },
      { x: 390, y: 430, w: 260, h: 380, label: "Short" },
      { x: 690, y: 610, w: 480, h: 200, label: "Spawn" },
      { x: 990, y: 430, w: 180, h: 140, label: "", hall: true },
      { x: 1210, y: 430, w: 300, h: 380, label: "Yard" },
    ],
    doors: [
      { x: 645, y: 230, w: 50, h: 80 }, { x: 945, y: 230, w: 50, h: 80 },
      { x: 180, y: 385, w: 80, h: 50 }, { x: 480, y: 385, w: 80, h: 50 },
      { x: 345, y: 600, w: 50, h: 70 }, { x: 645, y: 680, w: 50, h: 70 },
      { x: 780, y: 565, w: 80, h: 50 }, { x: 1040, y: 385, w: 80, h: 50 },
      { x: 1040, y: 565, w: 80, h: 50 }, { x: 1165, y: 680, w: 50, h: 70 },
    ],
    crates: [
      { x: 120, y: 180, w: 200, h: 34 }, { x: 370, y: 180, w: 200, h: 34 },
      { x: 1200, y: 180, w: 270, h: 34 }, { x: 1420, y: 730, w: 60, h: 50 },
    ],
  },
  {
    name: "Vault",
    rooms: [
      { x: 90, y: 150, w: 300, h: 660, label: "Long" },
      { x: 430, y: 150, w: 360, h: 300, label: "A site" },
      { x: 830, y: 150, w: 360, h: 300, label: "B site" },
      { x: 430, y: 490, w: 760, h: 320, label: "Mid" },
      { x: 1230, y: 150, w: 280, h: 380, label: "Heaven" },
      { x: 1230, y: 570, w: 280, h: 240, label: "Link" },
    ],
    doors: [
      { x: 385, y: 270, w: 50, h: 70 }, { x: 385, y: 610, w: 50, h: 80 },
      { x: 785, y: 270, w: 50, h: 70 }, { x: 570, y: 445, w: 80, h: 50 },
      { x: 970, y: 445, w: 80, h: 50 }, { x: 1185, y: 270, w: 50, h: 70 },
      { x: 1185, y: 660, w: 50, h: 70 }, { x: 1330, y: 525, w: 80, h: 50 },
    ],
    crates: [
      { x: 200, y: 330, w: 80, h: 170 }, { x: 770, y: 620, w: 80, h: 60 },
      { x: 1260, y: 740, w: 110, h: 40 },
    ],
  },
];

for (const map of MAPS) {
  map.spawnRooms = map.rooms.filter((room) => !room.hall);
}
