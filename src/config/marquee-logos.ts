export interface MarqueeLogoItem {
  /** Unique identifier for React keys */
  id: string;
  /** Accessible name & fallback text shown before you add a logo image */
  name: string;
  /**
   * Optional path to your logo image placed in `public/logos/`, e.g. "/logos/slack.png" or "/logos/teams.svg".
   * Leave undefined to display a clean monochrome placeholder tile until you drop your logo in.
   */
  imageSrc?: string;
  /** Optional safe destination URL if you want clicking the logo tile to open a tool */
  href?: string;
}

export const TOOLS_MARQUEE_COPY = {
  eyebrow: "INTEGRATIONS",
  heading: "เชื่อมต่อเครื่องมือสำคัญของทีมไว้ในที่เดียว",
} as const;

/**
 * แถวบน (เลื่อนไปทางซ้าย)
 * วิธีใส่โลโก้เอง: นำไฟล์ .png / .svg / .webp ไปวางในโฟลเดอร์ `public/logos/`
 * แล้วเพิ่ม `imageSrc: "/logos/ชื่อไฟล์ของคุณ.png"` ในรายการด้านล่างได้เลยครับ
 */
export const UPPER_ROW_LOGOS: MarqueeLogoItem[] = [
  {
    id: "upper-1",
    name: "Logo 01",
    // imageSrc: "/logos/logo-01.png",
  },
  {
    id: "upper-2",
    name: "Logo 02",
    // imageSrc: "/logos/logo-02.png",
  },
  {
    id: "upper-3",
    name: "Logo 03",
    // imageSrc: "/logos/logo-03.png",
  },
  {
    id: "upper-4",
    name: "Logo 04",
    // imageSrc: "/logos/logo-04.png",
  },
  {
    id: "upper-5",
    name: "Logo 05",
    // imageSrc: "/logos/logo-05.png",
  },
  {
    id: "upper-6",
    name: "Logo 06",
    // imageSrc: "/logos/logo-06.png",
  },
  {
    id: "upper-7",
    name: "Logo 07",
    // imageSrc: "/logos/logo-07.png",
  },
  {
    id: "upper-8",
    name: "Logo 08",
    // imageSrc: "/logos/logo-08.png",
  },
];

/**
 * แถวล่าง (เลื่อนสวนทางไปทางขวา)
 * สามารถเพิ่ม ลบ หรือสลับลำดับรายการได้อิสระตามจำนวนโลโก้ที่มีจริง
 */
export const LOWER_ROW_LOGOS: MarqueeLogoItem[] = [
  {
    id: "lower-1",
    name: "Logo 09",
    // imageSrc: "/logos/logo-09.png",
  },
  {
    id: "lower-2",
    name: "Logo 10",
    // imageSrc: "/logos/logo-10.png",
  },
  {
    id: "lower-3",
    name: "Logo 11",
    // imageSrc: "/logos/logo-11.png",
  },
  {
    id: "lower-4",
    name: "Logo 12",
    // imageSrc: "/logos/logo-12.png",
  },
  {
    id: "lower-5",
    name: "Logo 13",
    // imageSrc: "/logos/logo-13.png",
  },
  {
    id: "lower-6",
    name: "Logo 14",
    // imageSrc: "/logos/logo-14.png",
  },
  {
    id: "lower-7",
    name: "Logo 15",
    // imageSrc: "/logos/logo-15.png",
  },
  {
    id: "lower-8",
    name: "Logo 16",
    // imageSrc: "/logos/logo-16.png",
  },
];
