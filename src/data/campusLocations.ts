export type CampusZone = 'north' | 'east' | 'center' | 'west' | 'south';

export interface CampusLocation {
  id: string;
  name: string;
  shortName: string;
  zone: CampusZone;
  zoneLabel: string;
  description: string;
  /** World-space position of the floating Thai label anchor */
  labelPosition: [number, number, number];
  /** Camera position when zooming in to inspect this building */
  cameraPos: [number, number, number];
  /** OrbitControls target when zooming in */
  cameraTarget: [number, number, number];
  /** Accent hex swatch matching roof/building character */
  accentColor: string;
  /** If false, shown in menu only (keeps floating map labels clean) */
  showLabel?: boolean;
}

export const OVERVIEW_CAMERA = {
  position: [48, 56, 78] as [number, number, number],
  target: [-2, 1, 0] as [number, number, number],
};

export const CAMPUS_LOCATIONS: CampusLocation[] = [
  {
    id: 'building1',
    name: 'อาคารเฉลิมพระเกียรติ (อาคาร 1)',
    shortName: 'อาคารเฉลิมพระเกียรติ',
    zone: 'north',
    zoneLabel: 'โซนเหนือ',
    description:
      'อาคารเรียนหลังเดียวแนวยาว 4 ชั้น หลังคาสีขาว ตกแต่งเส้นขีดแนวนอนสีชมพูอ่อน ทอดยาวจากใกล้ประตูทางเข้าไปจนเกือบถึงโซนโรงอาหาร',
    labelPosition: [-5, 16.0, -48],
    cameraPos: [4, 24, -4],
    cameraTarget: [-5, 5.5, -48],
    accentColor: '#f472b6',
    showLabel: true,
  },
  {
    id: 'gate',
    name: 'ประตูทางเข้าและป้ายโรงเรียน',
    shortName: 'ประตูทางเข้า-ออก',
    zone: 'east',
    zoneLabel: 'ทิศตะวันออกเฉียงเหนือ',
    description:
      'ประตูทางเข้าหลักพร้อมป้ายชื่อโรงเรียนสามพรานวิทยาบริเวณมุมขวาบน เชื่อมต่อกับถนนซอยสุขาภิบาล 10',
    labelPosition: [25.5, 9.2, -41.5],
    cameraPos: [44, 13, -32],
    cameraTarget: [25, 3, -41],
    accentColor: '#fb923c',
    showLabel: true,
  },
  {
    id: 'discipline',
    name: 'ห้องปกครอง',
    shortName: 'ห้องปกครอง',
    zone: 'north',
    zoneLabel: 'หน้าทางเข้าซ้ายมือ',
    description:
      'อาคารห้องปกครองหลังคาสีส้มอิฐ ตั้งอยู่ด้านซ้ายเมื่อเดินเข้ามาจากประตูทางเข้าหลักของโรงเรียน',
    labelPosition: [15.2, 8.2, -33.5],
    cameraPos: [25.5, 11.5, -20],
    cameraTarget: [15.2, 2.5, -33.5],
    accentColor: '#ea580c',
    showLabel: true,
  },
  {
    id: 'parking',
    name: 'ที่จอดรถ (หลังห้องปกครอง)',
    shortName: 'ที่จอดรถ',
    zone: 'north',
    zoneLabel: 'หลังห้องปกครอง',
    description:
      'ลานจอดรถยนต์และรถจักรยานยนต์พร้อมหลังคาบังแดด ตั้งอยู่ด้านหลังอาคารห้องปกครองติดแนวต้นไม้ริมสนาม',
    labelPosition: [4.5, 7.2, -33.0],
    cameraPos: [12, 12, -16],
    cameraTarget: [4.5, 1.5, -33.0],
    accentColor: '#64748b',
    showLabel: true,
  },
  {
    id: 'gazebos',
    name: 'ซุ้มที่นั่งพักผ่อน',
    shortName: 'ซุ้มที่นั่ง',
    zone: 'north',
    zoneLabel: 'ข้างห้องปกครอง',
    description:
      'ซุ้มศาลานั่งเล่นไม้ใต้ร่มเงาต้นไม้ ตั้งอยู่ข้างห้องปกครองติดทางเดินด้านเหนือของสนามฟุตบอล',
    labelPosition: [-8.4, 7.0, -33.2],
    cameraPos: [-1, 10.5, -18],
    cameraTarget: [-8.4, 2, -33.2],
    accentColor: '#d97706',
    showLabel: true,
  },
  {
    id: 'westParking',
    name: 'ลานจอดรถกว้าง (ใกล้ตึก 3)',
    shortName: 'ลานจอดรถ (ตึก 3)',
    zone: 'west',
    zoneLabel: 'ด้านซ้ายใกล้ตึก 3',
    description:
      'ลานจอดรถขนาดกว้างมากด้านซ้ายใกล้กับอาคารเรียน 3 รองรับรถยนต์ 14 ช่องจอด (พร้อมเลนขับรถกลาง) และโซนจอดรถจักรยานยนต์ พร้อมเสาไฟส่องสว่างรอบลานในตอนกลางคืน',
    labelPosition: [-26.8, 7.6, -1.6],
    cameraPos: [-3, 18.5, 15.5],
    cameraTarget: [-26.8, 1.2, -1.6],
    accentColor: '#475569',
    showLabel: true,
  },
  {
    id: 'rearParkingDome',
    name: 'โดมจอดรถ (หลังตึก 3)',
    shortName: 'โดมจอดรถ (หลังตึก 3)',
    zone: 'west',
    zoneLabel: 'ด้านหลังอาคารเรียน 3',
    description:
      'ที่จอดรถแบบมีร่มหลังคาโดมโค้งสีฟ้าเทาด้านหลังอาคารเรียน 3 กันแดดกันฝน รองรับรถยนต์และรถจักรยานยนต์ พร้อมไฟส่องสว่างใต้โดมในตอนกลางคืน',
    labelPosition: [-34.0, 9.8, 13.5],
    cameraPos: [-48, 15.5, 4.5],
    cameraTarget: [-34.0, 2.0, 13.5],
    accentColor: '#4f7fa3',
    showLabel: true,
  },
  {
    id: 'auditorium',
    name: 'หอประชุม ห้องสหกรณ์ และลานนั่งทานข้าว',
    shortName: 'หอประชุม / สหกรณ์',
    zone: 'west',
    zoneLabel: 'โซนตะวันตก',
    description:
      'อาคารอเนกประสงค์หลังคาสีเทาเข้ม ชั้นบนเป็นหอประชุมที่มีประตูทางเข้าอยู่ตรงกลางเพียงจุดเดียว พร้อมบันได 2 ฝั่งซ้าย-ขวาขึ้นสู่ชานพักหน้าประตูตรงกลาง ชั้นล่างใต้หอประชุมเป็นห้องสหกรณ์และที่นั่งกินข้าวทางด้านขวา ต่อเนื่องออกมายังลานนั่งทานข้าวพร้อมกันสาดกันแดด',
    labelPosition: [-29, 13.8, -15.5],
    cameraPos: [1, 13.0, -2.5],
    cameraTarget: [-26.5, 4.0, -15.5],
    accentColor: '#0d9488',
    showLabel: true,
  },
  {
    id: 'canteen',
    name: 'โรงอาหาร',
    shortName: 'โรงอาหาร',
    zone: 'north',
    zoneLabel: 'โซนเหนือ (ข้างหอประชุม)',
    description:
      'โรงอาหารโปร่งโล่งตั้งอยู่ฝั่งโซนเหนือข้างๆ อาคารหอประชุม ใกล้กับอาคารเฉลิมพระเกียรติและซุ้มที่นั่ง ภายในมีร้านค้าและโต๊ะเก้าอี้สำหรับนักเรียน',
    labelPosition: [-31.0, 8.6, -31.5],
    cameraPos: [-9.5, 13.5, -17],
    cameraTarget: [-31.0, 2.2, -31.5],
    accentColor: '#0ea5e9',
    showLabel: true,
  },
  {
    id: 'football',
    name: 'สนามฟุตบอลหญ้าเขียว',
    shortName: 'สนามฟุตบอล',
    zone: 'center',
    zoneLabel: 'โซนกลาง',
    description:
      'สนามฟุตบอลหญ้าสีเขียวขนาดใหญ่ใจกลางโรงเรียน ไม่มีลู่วิ่ง พร้อมเสาประตูและเสาไฟส่องสว่างรอบสนามในตอนกลางคืน',
    labelPosition: [4, 7.6, -1],
    cameraPos: [22, 34, 34],
    cameraTarget: [4, 0, -1],
    accentColor: '#16a34a',
    showLabel: true,
  },
  {
    id: 'road',
    name: 'ถนนซอยสุขาภิบาล 10',
    shortName: 'ซอยสุขาภิบาล 10',
    zone: 'east',
    zoneLabel: 'ทิศตะวันออก',
    description:
      'ถนนสายหลักเลียบแนวรั้วด้านตะวันออกของโรงเรียน พร้อมเสาไฟถนนที่สว่างไสวในยามค่ำคืน',
    labelPosition: [30.5, 7.2, 6],
    cameraPos: [56, 22, 26],
    cameraTarget: [30, 1, 2],
    accentColor: '#64748b',
    showLabel: true,
  },
  {
    id: 'building2w',
    name: 'อาคารเรียน 3 แนวยาวหลังคาสีส้มอิฐ',
    shortName: 'อาคารเรียน 3 (ตะวันตก)',
    zone: 'west',
    zoneLabel: 'โซนตะวันตกตอนล่าง',
    description:
      'อาคารเรียน 3 แนวยาว 3 ชั้นหลังคาสีส้มอิฐ ทอดตัวตามแนวเหนือ-ใต้ด้านข้างสนามฟุตบอลและโดมอเนกประสงค์',
    labelPosition: [-21, 13.8, 22],
    cameraPos: [10, 18, 28],
    cameraTarget: [-21, 4.5, 22],
    accentColor: '#c2410c',
    showLabel: true,
  },
  {
    id: 'dome',
    name: 'โดมอเนกประสงค์',
    shortName: 'โดมอเนกประสงค์',
    zone: 'south',
    zoneLabel: 'โซนใต้',
    description:
      'โดมหลังคาโค้งสีเขียวอ่อนขนาดใหญ่ ด้านในเป็นสนามกีฬาอเนกประสงค์พร้อมโคมไฟสว่างทั่วทั้งโดมในตอนกลางคืน',
    labelPosition: [5, 14.5, 34],
    cameraPos: [26, 17, 6],
    cameraTarget: [5, 3.8, 34],
    accentColor: '#4ade80',
    showLabel: true,
  },
  {
    id: 'flagpole',
    name: 'เสาธงชาติไทย',
    shortName: 'เสาธงชาติไทย',
    zone: 'south',
    zoneLabel: 'หน้าอาคาร 2 ใกล้โดม',
    description:
      'เสาธงชาติไทยตั้งเด่นอยู่ด้านหน้าอาคารเรียน 2 บริเวณลานกว้างใกล้กับโดมอเนกประสงค์',
    labelPosition: [5.2, 14.0, 46.2],
    cameraPos: [22.5, 10.5, 45.5],
    cameraTarget: [5.2, 5.5, 46.2],
    accentColor: '#2563eb',
    showLabel: true,
  },
  {
    id: 'building3',
    name: 'อาคารเรียน 2',
    shortName: 'อาคารเรียน 2',
    zone: 'south',
    zoneLabel: 'ขอบล่างสุด (ทิศใต้)',
    description:
      'อาคารเรียนแนวยาว 3 ชั้น ผนังอิฐสีฟ้าอ่อน หลังคาสีเทา บริเวณขอบล่างสุดของโรงเรียน ด้านหน้าอาคารมีเสาธงชาติไทยตั้งอยู่ใกล้โดมอเนกประสงค์',
    labelPosition: [-1, 14.2, 54],
    cameraPos: [30, 20, 46],
    cameraTarget: [0, 4.2, 52],
    accentColor: '#38bdf8',
    showLabel: true,
  },
];

export const ZONE_ORDER: { zone: CampusZone; label: string }[] = [
  { zone: 'north', label: 'โซนเหนือและทางเข้า' },
  { zone: 'center', label: 'โซนกลาง' },
  { zone: 'west', label: 'โซนตะวันตก' },
  { zone: 'south', label: 'โซนใต้' },
  { zone: 'east', label: 'ด้านตะวันออก' },
];
