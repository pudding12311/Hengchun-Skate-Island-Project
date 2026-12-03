/**
 * 恆春板島｜HENGCHUN SKATE ISLAND — 專案設定檔（海報動物共創版）
 * ============================================================
 * 團隊成員可直接在此處替換：
 * 1. 實拍路線影片路徑（留空 "" 則自動啟用互動式滑板視角模擬引擎）
 * 2. FM 104.8 電台實錄音檔路徑（留空 "" 則自動啟用 Web Audio 環境聲景合成）
 * 3. 組員名單與外部連結（Google Maps / Instagram）
 */

window.SKATE_ISLAND_CONFIG = {
  // 六隻恆春板島動物滑板隊角色設定
  animals: [
    { id: "boar", name: "山豬", src: "assets/animals/boar.png", board: "迷彩滑板", line: "迎風衝刺，誰都攔不住！" },
    { id: "pangolin", name: "穿山甲", src: "assets/animals/pangolin.png", board: "海風青滑板", line: "帶你聽見恆春街頭的聲音！" },
    { id: "deer", name: "梅花鹿", src: "assets/animals/deer.png", board: "古城灰綠滑板", line: "南門圓環過彎，我最熟！" },
    { id: "dog", name: "黑狗", src: "assets/animals/dog.png", board: "小黃間特仕板", line: "終點站小黃間見！" },
    { id: "squirrel", name: "松鼠", src: "assets/animals/squirrel.png", board: "落日橘滑板", line: "巷口綠豆蒜先來一碗再滑！" },
    { id: "rabbit", name: "兔子", src: "assets/animals/rabbit.png", board: "紅磚棕滑板", line: "免戴頭盔，踩上板就出發！" }
  ],

  // 路線設定（將實拍影片放入 assets/video/ 並填入路徑即可自動改播實拍影片）
  routes: {
    A: {
      id: "A",
      name: "味覺補給線",
      posterLabel: "恆春美食獵人",
      subtitle: "TASTE RECHARGE LINE",
      midStop: "巷口綠豆蒜",
      shortMidStop: "綠豆蒜",
      pathLabel: "恆春轉運站 → 巷口綠豆蒜 → 小黃間",
      accentColor: "#0E6C6A",
      accentLight: "#58B8C0",
      mascot: "assets/animals/squirrel.png",
      mascotName: "松鼠隊長",
      tags: ["#慢活體驗", "#舌尖翻板", "#新手友善"],
      durationSec: 24,
      videoSrc: "assets/video/route-a-mungbean.mp4",
      audioSrc: "",
      heroImage: "assets/images/route-mungbean.jpg",
      scenes: [
        {
          at: 0,
          stopIndex: 0,
          location: "恆春轉運站",
          speedKmh: 12,
          windNote: "東南微風 14 km/h",
          image: "assets/images/hero-hengchun.jpg",
          caption: "「FM 104.8 歡迎登板！剛下客運的旅人，雙腳站穩，跟著松鼠從恆春轉運站往老街輕輕滑出。」"
        },
        {
          at: 0.35,
          stopIndex: 1,
          location: "巷口綠豆蒜",
          speedKmh: 9,
          windNote: "老街暖香・碎冰微涼",
          image: "assets/images/route-mungbean.jpg",
          caption: "「轉進巷口聞到黑糖焦香了嗎？濃稠熱勾芡遇上冰涼碎冰，先來一場舌尖上的翻板補給！」"
        },
        {
          at: 0.72,
          stopIndex: 2,
          location: "中山路 → 小黃間",
          speedKmh: 11,
          windNote: "午後光影・咖啡焙香",
          image: "assets/images/xiaohuangjian-cafe.jpg",
          caption: "「順著靜謐老街往中山路 57 號滑行，聽見冰塊落杯與音樂聲——準備在小黃間漂亮煞停！」"
        }
      ]
    },
    B: {
      id: "B",
      name: "古城巡航線",
      posterLabel: "恆春城門巡禮",
      subtitle: "OLD TOWN CRUISE LINE",
      midStop: "南門圓環",
      shortMidStop: "南門",
      pathLabel: "恆春轉運站 → 南門圓環 → 小黃間",
      accentColor: "#DF6433",
      accentLight: "#F6D03B",
      mascot: "assets/animals/deer.png",
      mascotName: "梅花鹿領航",
      tags: ["#1875百年古城", "#圓環過彎", "#速度感"],
      durationSec: 24,
      videoSrc: "assets/video/route-b-southgate.mp4",
      audioSrc: "",
      heroImage: "assets/images/route-southgate.jpg",
      scenes: [
        {
          at: 0,
          stopIndex: 0,
          location: "恆春轉運站",
          speedKmh: 16,
          windNote: "落山風陣風 28 km/h",
          image: "assets/images/hero-hengchun.jpg",
          caption: "「FM 104.8 恆春板島即時路況！迎著吹拂百年的落山風，跟著梅花鹿壓低重心，朝南門全速出發！」"
        },
        {
          at: 0.34,
          stopIndex: 1,
          location: "南門圓環（1875）",
          speedKmh: 22,
          windNote: "百年紅磚弧線・過彎加速",
          image: "assets/images/route-southgate.jpg",
          caption: "「輪軸刷過 1875 年紅磚圓環！順著重心傾壓切出流暢弧線、穿過光影交錯的城洞——」"
        },
        {
          at: 0.72,
          stopIndex: 2,
          location: "中山路 → 小黃間",
          speedKmh: 14,
          windNote: "順風滑行・降落終點",
          image: "assets/images/xiaohuangjian-cafe.jpg",
          caption: "「甩開日常重力，把穿越百年的疾風收進心底，順風降落在『小黃間』點一杯今晚的微醺。」"
        }
      ]
    }
  },

  // FM 104.8 恆春板島電台點播機（2 首實錄音檔）
  radioTracks: [
    {
      id: "track-01",
      number: "Track 01",
      title: "電台開場：恆春板島路線導覽",
      durationText: "1:07",
      durationSec: 67,
      audioSrc: "assets/audio/track-01-intro.m4a",
      synthPreset: "wind_broadcast",
      tag: "ON AIR・電台開場",
      linerNote: "戴上耳機收聽 FM 104.8 恆春板島開場導覽，跟著聲音一起滑進國境之南的日常風景。"
    },
    {
      id: "track-02",
      number: "Track 02",
      title: "小黃間老闆阿倫專訪：滑板、咖啡與餐酒的混搭哲學",
      durationText: "2:54",
      durationSec: 174,
      audioSrc: "assets/audio/track-02-interview.m4a",
      synthPreset: "cafe_interview",
      tag: "INTERVIEW・老闆訪談",
      linerNote: "走進中山路 57 號，聽老闆阿倫聊聊「Yellow Lun」店名由來與原鄉咖啡、滑板混搭哲學。"
    }
  ],

  // 製作團隊名單
  credits: [
    { role: "訪問與體驗聲音處理", name: "宇晝 Universe" },
    { role: "路線拍攝與視覺剪輯", name: "芷軒" },
    { role: "主視覺設計與海報製作", name: "書婷" },
    { role: "文案企劃與資料整合", name: "Obi" }
  ],

  // 外部導流連結
  links: {
    googleMaps: "https://www.google.com/maps/search/?api=1&query=%E5%B0%8F%E9%BB%83%E9%96%93+CAFE+SPORTS+CUB+%E5%B1%8F%E6%9D%B1%E7%B8%A3%E6%81%86%E6%98%A5%E9%8E%AE%E4%B8%AD%E5%B1%B1%E8%B7%AF57%E8%99%9F",
    instagram: "https://www.instagram.com/explore/tags/%E5%B0%8F%E9%BB%83%E9%96%93/"
  }
};
