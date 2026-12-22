/**
 * HARU NO SAKURA — Konfigurasi Undangan Pernikahan Digital
 * Untuk mengatur foto & seluruh informasi penting melalui antarmuka visual,
 * buka halaman terpisah: admin.html
 */
window.DEFAULT_WEDDING_CONFIG = {
  meta: {
    themeName: "Haru no Sakura • 春の桜",
    seasonTag: "Musim Semi Kebahagiaan • Spring Blossom Edition",
    hashtag: "#RizkyAuliaHaruNoSakura",
    customAudioUrl: "" // Kosongkan untuk memakai Built-in Japanese Spring Piano & Koto Synthesizer, atau isi URL .mp3
  },

  couple: {
    nicknameGroom: "Rizky",
    nicknameBride: "Aulia",
    groom: {
      fullName: "Muhammad Rizky Pratama, S.T.",
      shortName: "Rizky",
      childOrder: "Putra Pertama",
      fatherName: "Bapak H. Hendra Wijaya",
      motherName: "Ibu Hj. Ratna Kusumawati",
      instagram: "@rizkypratama",
      instagramUrl: "https://instagram.com",
      photo: "assets/images/groom-portrait.jpg",
      bio: "Tenang seperti angin pagi musim semi, teguh dalam doa dan ikhtiar."
    },
    bride: {
      fullName: "dr. Aulia Zahra Maharani",
      shortName: "Aulia",
      childOrder: "Putri Kedua",
      fatherName: "Bapak Drs. H. Ahmad Fauzi",
      motherName: "Ibu Hj. Siti Nurhaliza",
      instagram: "@auliazahra",
      instagramUrl: "https://instagram.com",
      photo: "assets/images/bride-portrait.jpg",
      bio: "Lembut bagai kelopak sakura yang mekar membawa keteduhan dan syukur."
    },
    heroPhoto: "assets/images/hero-couple.jpg"
  },

  weddingDateISO: "2027-04-18T08:00:00+07:00",
  displayDate: {
    dayName: "Ahad",
    dayNumber: "18",
    monthName: "April",
    year: "2027",
    hijriDate: "11 Dzulqaidah 1448 H"
  },

  events: [
    {
      id: "akad",
      badge: "Sakral • Utama",
      title: "Akad Nikah",
      jpSub: "契り • Ikatan Suci",
      dayDate: "Ahad, 18 April 2027",
      time: "08.00 – 10.00 WIB",
      venueName: "Masjid Agung Trans Studio / Glasshouse Sakura Hall",
      address: "Jl. Gatot Subroto No. 289, Cibangkong, Kec. Batununggal, Kota Bandung",
      mapsUrl: "https://maps.google.com/?q=Trans+Luxury+Hotel+Bandung"
    },
    {
      id: "resepsi",
      badge: "Walimatul 'Ursy",
      title: "Resepsi Pernikahan",
      jpSub: "春宴 • Perjamuan Musim Semi",
      dayDate: "Ahad, 18 April 2027",
      time: "11.00 – 14.00 WIB",
      venueName: "Kyoto Garden Pavilion — The Trans Luxury Ballroom",
      address: "Jl. Gatot Subroto No. 289, Cibangkong, Kec. Batununggal, Kota Bandung",
      mapsUrl: "https://maps.google.com/?q=Trans+Luxury+Hotel+Bandung"
    }
  ],

  mapEmbedUrl: "https://www.openstreetmap.org/export/embed.html?bbox=107.6315%2C-6.9305%2C107.6415%2C-6.9225&layer=mapnik&marker=-6.9265%2C107.6365",

  dresscode: {
    note: "Kehadiran dan doa restu Anda adalah yang utama. Bila berkenan mengenakan nuansa warna musim semi berikut akan menambah kehangatan suasana:",
    swatches: [
      { name: "Sakura Blush", hex: "#F4A7BB", desc: "Pink lembut kelopak sakura segar" },
      { name: "Washi Ivory", hex: "#FAF3EB", desc: "Putih gading bersih & hangat" },
      { name: "Champagne Gold", hex: "#DFC298", desc: "Krem keemasan elegan" },
      { name: "Wakaba Sage", hex: "#9BB89E", desc: "Hijau pucuk daun musim semi" }
    ]
  },

  liveStream: {
    enabled: true,
    platform: "Instagram Live & YouTube Live",
    timeInfo: "Ahad, 18 April 2027 • Mulai Pukul 07.45 WIB",
    igLiveUrl: "https://instagram.com",
    ytLiveUrl: "https://youtube.com"
  },

  loveStory: [
    {
      season: "Musim Semi Pertama • Mei 2023",
      title: "Awal Pertemuan Tak Terduga",
      text: "Berawal dari pertemuan yang santun, sebuah sapaan singkat membuka percakapan hangat tentang mimpi, keluarga, dan makna kebaikan."
    },
    {
      season: "Musim Gugur • Oktober 2024",
      title: "Menumbuhkan Keyakinan dalam Doa",
      text: "Tanpa banyak kata berlebihan, kami saling menjaga dalam batas yang diridhai-Nya sembari memantapkan hati lewat istikharah dan restu orang tua."
    },
    {
      season: "Musim Dingin • Desember 2026",
      title: "Khitbah & Pertemuan Dua Keluarga",
      text: "Dengan niat ibadah karena Allah SWT, kedua keluarga bertemu dalam suasana haru dan hangat untuk mengikat janji menuju pernikahan."
    },
    {
      season: "Musim Semi • Hari Bahagia",
      title: "Menuju Mitsaqan Ghalizha",
      text: "Bagaikan sakura yang mekar tepat pada waktunya, kami melangkah memasuki babak baru untuk membangun rumah tangga sakinah, mawaddah, warahmah."
    }
  ],

  gallery: [
    {
      src: "assets/images/hero-couple.jpg",
      caption: "Di bawah mekarnya kelopak sakura musim semi • Haru Prewedding"
    },
    {
      src: "assets/images/gallery-canopy.jpg",
      caption: "Naungan kanopi sakura musim semi yang hangat & penuh syukur"
    },
    {
      src: "assets/images/bride-portrait.jpg",
      caption: "Keanggunan doa menyambut hari bahagia"
    },
    {
      src: "assets/images/groom-portrait.jpg",
      caption: "Ketulusan niat menjemput separuh agama"
    },
    {
      src: "assets/images/gallery-bouquet.jpg",
      caption: "Buket sakura musim semi & cincin ikatan suci"
    }
  ],

  gifts: {
    accounts: [
      {
        bank: "BCA",
        tier: "Sakura Rose Card",
        number: "4371920488",
        holder: "Muhammad Rizky Pratama",
        accent: "linear-gradient(135deg, #f8bbd0 0%, #e47399 55%, #b84b72 100%)"
      },
      {
        bank: "BSI (Bank Syariah Indonesia)",
        tier: "Champagne Washi Card",
        number: "7219048821",
        holder: "dr. Aulia Zahra Maharani",
        accent: "linear-gradient(135deg, #f3e1c3 0%, #d4a668 55%, #9e7138 100%)"
      }
    ],
    physicalAddress: {
      recipient: "Rizky & Aulia",
      phone: "0812-3456-7890",
      address: "Komplek Taman Sakura Residence Blok B-12, Kec. Buahbatu, Kota Bandung, Jawa Barat 40286"
    }
  },

  turutMengundang: [
    "Keluarga Besar Bapak H. Hendra Wijaya & Ibu Hj. Ratna Kusumawati",
    "Keluarga Besar Bapak Drs. H. Ahmad Fauzi & Ibu Hj. Siti Nurhaliza",
    "Segenap Keluarga Besar & Kerabat Tercinta"
  ],

  showStarterWishes: true,
  initialWishes: [
    {
      id: "starter_1",
      isStarter: true,
      name: "dr. Nabila Putri & Suami",
      attendance: "InsyaAllah Hadir",
      mood: "🌸 Barakallah",
      messageTemplate: "MasyaAllah tabarakallah {bride} & {groom}! Temanya cantik dan adem banget serasa musim semi di Jepang. Semoga dilancarkan sampai hari H dan jadi keluarga sakinah mawaddah warahmah!",
      time: "Baru saja",
      aamiinCount: 18
    },
    {
      id: "starter_2",
      isStarter: true,
      name: "Dimas Aditya & Rekan",
      attendance: "InsyaAllah Hadir",
      mood: "🤲 Sakinah Mawaddah",
      messageTemplate: "Barakallahu laka wa baraka 'alaika {groom} & {bride}! Akhirnya berlabuh juga. InsyaAllah kami hadir memberikan doa restu langsung!",
      time: "14 menit lalu",
      aamiinCount: 12
    },
    {
      id: "starter_3",
      isStarter: true,
      name: "Keluarga Bpk. H. Ridwan",
      attendance: "InsyaAllah Hadir",
      mood: "✨ Bahagia Selalu",
      messageTemplate: "Selamat menempuh ibadah terpanjang untuk ananda {groom} dan {bride}. Semoga Allah menghimpun kalian berdua dalam kebaikan dan keberkahan dunia akhirat.",
      time: "1 jam lalu",
      aamiinCount: 24
    },
    {
      id: "starter_4",
      isStarter: true,
      name: "Sarah Ayuningtyas",
      attendance: "Hadir Virtual / Doa",
      mood: "💐 Selamat Berbahagia",
      messageTemplate: "Ikut terharu dan bahagia untuk {bride} & {groom}! Walau belum bisa hadir langsung, doa terbaik selalu menyertai langkah kalian berdua 🌸🤍",
      time: "3 jam lalu",
      aamiinCount: 15
    }
  ]
};
