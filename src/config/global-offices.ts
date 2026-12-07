export type GlobeRegionId =
  | "asia"
  | "middle-east"
  | "europe"
  | "north-america";

export interface GlobeRegionMeta {
  id: GlobeRegionId;
  labelTh: string;
  labelEn: string;
}

export interface PttGlobalOffice {
  id: string;
  regionId: GlobeRegionId;
  regionLabelTh: string;
  cityTh: string;
  countryTh: string;
  locationLineTh: string;
  name: string;
  subtitleEn?: string;
  detailsTh: string;
  lat: number;
  lon: number;
  isHeadquarters?: boolean;
}

export const PTT_OFFICE_REGIONS: readonly GlobeRegionMeta[] = [
  { id: "asia", labelTh: "เอเชีย", labelEn: "Asia" },
  { id: "middle-east", labelTh: "ตะวันออกกลาง", labelEn: "Middle East" },
  { id: "europe", labelTh: "ยุโรป", labelEn: "Europe" },
  { id: "north-america", labelTh: "อเมริกาเหนือ", labelEn: "North America" },
] as const;

export const PTT_GLOBAL_OFFICES: readonly PttGlobalOffice[] = [
  {
    id: "bangkok-hq",
    regionId: "asia",
    regionLabelTh: "เอเชีย",
    cityTh: "กรุงเทพมหานคร",
    countryTh: "ประเทศไทย",
    locationLineTh: "กรุงเทพมหานคร, ประเทศไทย",
    name: "ปตท. สำนักงานใหญ่",
    subtitleEn: "PTT Public Company Limited (HQ)",
    detailsTh:
      "ศูนย์กลางการบริหารและขับเคลื่อนยุทธศาสตร์ด้านพลังงานของกลุ่ม ปตท.",
    lat: 13.7563,
    lon: 100.5018,
    isHeadquarters: true,
  },
  {
    id: "singapore",
    regionId: "asia",
    regionLabelTh: "เอเชีย",
    cityTh: "สิงคโปร์",
    countryTh: "สิงคโปร์",
    locationLineTh: "สิงคโปร์ · เอเชีย",
    name: "PTT International Trading Pte Ltd",
    detailsTh:
      "ศูนย์กลางการค้าน้ำมันและผลิตภัณฑ์พลังงานระหว่างประเทศในภูมิภาคเอเชีย",
    lat: 1.3521,
    lon: 103.8198,
  },
  {
    id: "shanghai",
    regionId: "asia",
    regionLabelTh: "เอเชีย",
    cityTh: "นครเซี่ยงไฮ้",
    countryTh: "จีน",
    locationLineTh: "นครเซี่ยงไฮ้, จีน · เอเชีย",
    name: "สำนักงานตัวแทน ณ นครเซี่ยงไฮ้",
    subtitleEn: "PTT Representative Office, Shanghai",
    detailsTh:
      "สำนักงานตัวแทนประสานงานธุรกิจและเครือข่ายพันธมิตรพลังงานในตลาดจีน",
    lat: 31.2304,
    lon: 121.4737,
  },
  {
    id: "abu-dhabi",
    regionId: "middle-east",
    regionLabelTh: "ตะวันออกกลาง",
    cityTh: "กรุงอาบูดาบี",
    countryTh: "สหรัฐอาหรับเอมิเรตส์",
    locationLineTh: "กรุงอาบูดาบี, สหรัฐอาหรับเอมิเรตส์ · ตะวันออกกลาง",
    name: "PTT MEA Ltd",
    detailsTh:
      "ศูนย์กลางการประสานงานและการค้าพลังงานของกลุ่ม ปตท. ในภูมิภาคตะวันออกกลาง",
    lat: 24.4539,
    lon: 54.3773,
  },
  {
    id: "london",
    regionId: "europe",
    regionLabelTh: "ยุโรป",
    cityTh: "กรุงลอนดอน",
    countryTh: "สหราชอาณาจักร",
    locationLineTh: "กรุงลอนดอน, สหราชอาณาจักร · ยุโรป",
    name: "PTT International Trading London Ltd",
    detailsTh:
      "ศูนย์กลางการค้าพลังงานระหว่างประเทศและการเชื่อมโยงตลาดยุโรป–แอตแลนติก",
    lat: 51.5074,
    lon: -0.1278,
  },
  {
    id: "houston",
    regionId: "north-america",
    regionLabelTh: "อเมริกาเหนือ",
    cityTh: "เมืองฮิวสตัน รัฐเท็กซัส",
    countryTh: "สหรัฐอเมริกา",
    locationLineTh: "เมืองฮิวสตัน รัฐเท็กซัส, สหรัฐอเมริกา · อเมริกาเหนือ",
    name: "PTT International Trading USA Inc.",
    detailsTh:
      "ศูนย์กลางการค้าพลังงานและการพัฒนาเครือข่ายพันธมิตรในทวีปอเมริกาเหนือ",
    lat: 29.7604,
    lon: -95.3698,
  },
] as const;
