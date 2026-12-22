/**
 * HARU NO SAKURA — Konfigurasi Undangan Pernikahan Digital
 * Seluruh data mempelai, acara, rekening, kisah cinta, dan galeri dapat diubah di sini
 * atau langsung melalui panel "Studio Edit & Buat Link Tamu" di dalam website.
 */
window.DEFAULT_WEDDING_CONFIG = {
  meta: {
    themeName: "Haru no Sakura • 春の桜",
    seasonTag: "Musim Semi Kebahagiaan • Spring Blossom Edition",
    hashtag: "#RizkyAuliaHaruNoSakura",
    igFilterUrl: "https://www.instagram.com/",
    customAudioUrl: "" // Kosongkan untuk memakai Built-in Japanese Spring Piano & Koto Synthesizer, atau isi path file .mp3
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
      text: "Berawal dari kegiatan sosial kesehatan & teknologi di Bandung. Sebuah sapaan singkat yang santun membuka percakapan hangat tentang mimpi, keluarga, dan makna kebaikan."
    },
    {
      season: "Musim Gugur • Oktober 2024",
      title: "Menumbuhkan Keyakinan dalam Doa",
      text: "Tanpa banyak kata berlebihan, kami saling menjaga jarak yang diridhai-Nya sembari memantapkan hati lewat istikharah dan restu kedua orang tua."
    },
    {
      season: "Musim Dingin • Desember 2026",
      title: "Khitbah & Pertemuan Dua Keluarga",
      text: "Dengan niat ibadah karena Allah SWT, keluarga besar bertemu dalam suasana haru dan hangat untuk mengikat janji menuju pernikahan."
    },
    {
      season: "Musim Semi • 18 April 2027",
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
        holder: "Aulia Zahra Maharani",
        accent: "linear-gradient(135deg, #f3e1c3 0%, #d4a668 55%, #9e7138 100%)"
      }
    ],
    qrisTitle: "QRIS All Payment — Rizky & Aulia Wedding",
    qrisPayload: "00020101021126610014ID.CO.QRIS.WWW01189360001400001804270215RIZKYAULIAWEDD5204599953033605802ID5919RIZKY & AULIA GIFT6007BANDUNG6304A1B2",
    physicalAddress: {
      recipient: "Rizky Pratama & Aulia Zahra",
      phone: "0812-3456-7890",
      address: " Komplek Taman Sakura Residence Blok B-12, Kec. Buahbatu, Kota Bandung, Jawa Barat 40286"
    }
  },

  turutMengundang: [
    "Keluarga Besar Bapak H. Hendra Wijaya & Ibu Hj. Ratna Kusumawati",
    "Keluarga Besar Bapak Drs. H. Ahmad Fauzi & Ibu Hj. Siti Nurhaliza",
    "Prof. Dr. H. Surya Darmawan, M.Sc. (Paman Mempelai Pria)",
    "dr. H. Farhan Hakim, Sp.PD & Keluarga (Kakak Mempelai Wanita)",
    "Segenap Kerabat & Sahabat Tercinta"
  ],

  initialWishes: [
    {
      id: "w1",
      name: "dr. Nabila Putri & Suami",
      attendance: "InsyaAllah Hadir",
      mood: "🌸 Barakallah",
      message: "MasyaAllah tabarakallah Aulia & Rizky! Temanya cantik dan adem banget serasa musim semi di Kyoto. Semoga dilancarkan sampai hari H dan jadi keluarga sakinah mawaddah warahmah!",
      time: "Baru saja",
      aamiinCount: 18
    },
    {
      id: "w2",
      name: "Dimas Aditya, S.T.",
      attendance: "InsyaAllah Hadir",
      mood: "🤲 Sakinah Mawaddah",
      message: "Barakallahu laka wa baraka 'alaika bro Rizky & dokter Aulia! Akhirnya berlabuh juga. InsyaAllah hadir bareng teman-teman kampus!",
      time: "14 menit lalu",
      aamiinCount: 12
    },
    {
      id: "w3",
      name: "Keluarga Bpk. H. Ridwan Kamiludin",
      attendance: "InsyaAllah Hadir",
      mood: "✨ Bahagia Selalu",
      message: "Selamat menempuh ibadah terpanjang untuk ananda Rizky dan Aulia. Semoga Allah menghimpun kalian berdua dalam kebaikan dan keberkahan dunia akhirat.",
      time: "1 jam lalu",
      aamiinCount: 24
    },
    {
      id: "w4",
      name: "Sarah Ayuningtyas (Tokyo)",
      attendance: "Hadir Virtual / Doa",
      mood: "💐 Selamat Berbahagia",
      message: "Sedih banget masih di Jepang belum bisa pulang pas April, tapi pasti ikut nonton Live Streaming Akad-nya! Sakura di sini ikut mendoakan kalian berdua 🌸🤍",
      time: "3 jam lalu",
      aamiinCount: 15
    }
  ]
};
