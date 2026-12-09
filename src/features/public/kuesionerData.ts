// Daftar pertanyaan disalin dari Google Form penelitian (Survey Nelayan, SPBU, Toko Logistik/Koperasi, Pengepul/Pembeli, Dinas).
// entry = id kolom Google Form. Pertanyaan teks yang berisi banyak pertanyaan dipecah menjadi `bagian` (isian terpisah);
// saat dikirim, semua bagian digabung per baris ("Label: jawaban") ke kolom Google Form yang sama.
export type Bagian = { label: string; jenis: 'teks' | 'angka' | 'ya_tidak' | 'pilih' | 'centang'; opsi?: string[]; lain?: boolean; satuan?: string }
export type Pertanyaan = { entry: string; teks: string; wajib: boolean; tipe: 'pendek' | 'panjang' | 'centang'; opsi?: string[]; lain?: boolean; bagian?: Bagian[] }
export type Informan = { kunci: string; nama: string; teknik: string; jumlah: string; judulForm: string; formId: string; pertanyaan: Pertanyaan[] }

export const INFORMAN: Informan[] = [
  {
    "kunci": "nelayan",
    "nama": "Nelayan yang dilayani SPBU Kokonao",
    "teknik": "Wawancara, observasi, kuesioner, uji rancangan",
    "jumlah": "10–15 orang",
    "judulForm": "Survey Ekosistem Nelayan",
    "formId": "1FAIpQLSfnlHQEEAwBYtphS1YuOICkUMrEa692cfY4RAzC-BVGvRt1ag",
    "pertanyaan": [
      {
        "entry": "2100064307",
        "teks": "Nama",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "1045293968",
        "teks": "Alamat",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1762875434",
        "teks": "Sudah berapa lama melaut? Perahu dan mesinnya apa? Seberapa sering melaut, dan berapa liter BBM sekali melaut?",
        "wajib": true,
        "tipe": "pendek",
        "bagian": [
          {
            "label": "Sudah berapa lama melaut?",
            "jenis": "angka",
            "satuan": "tahun"
          },
          {
            "label": "Perahu apa yang dipakai?",
            "jenis": "teks"
          },
          {
            "label": "Mesin perahu",
            "jenis": "pilih",
            "opsi": [
              "15 PK",
              "40 PK"
            ],
            "lain": true
          },
          {
            "label": "Seberapa sering melaut?",
            "jenis": "pilih",
            "opsi": [
              "Setiap hari",
              "Beberapa kali seminggu",
              "Seminggu sekali",
              "Lebih jarang"
            ],
            "lain": true
          },
          {
            "label": "Berapa liter BBM sekali melaut?",
            "jenis": "angka",
            "satuan": "liter"
          }
        ]
      },
      {
        "entry": "586111905",
        "teks": "Bagaimana cara mendapat surat rekomendasi BBM? Berapa lama prosesnya, dan apakah kuotanya cukup?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana cara mendapat surat rekomendasi BBM?",
            "jenis": "teks"
          },
          {
            "label": "Berapa lama prosesnya?",
            "jenis": "teks"
          },
          {
            "label": "Apakah kuotanya cukup?",
            "jenis": "pilih",
            "opsi": [
              "Cukup",
              "Kadang kurang",
              "Kurang"
            ],
            "lain": false
          }
        ]
      },
      {
        "entry": "1059325867",
        "teks": "Ceritakan pengisian BBM terakhir di SPBU. Apa yang diperiksa petugas? Pernah ditolak atau kehabisan BBM?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Ceritakan pengisian BBM terakhir di SPBU",
            "jenis": "teks"
          },
          {
            "label": "Apa yang diperiksa petugas?",
            "jenis": "centang",
            "opsi": [
              "Surat rekomendasi",
              "Kuota",
              "Identitas / KTP",
              "Kapal",
              "Tidak ada yang diperiksa"
            ],
            "lain": true
          },
          {
            "label": "Pernah ditolak?",
            "jenis": "ya_tidak"
          },
          {
            "label": "Pernah kehabisan BBM?",
            "jenis": "ya_tidak"
          }
        ]
      },
      {
        "entry": "666215886",
        "teks": "Hasil tangkapan dijual ke mana? Siapa yang menentukan harga, dan bagaimana cara bayarnya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Hasil tangkapan dijual ke mana?",
            "jenis": "centang",
            "opsi": [
              "SPBU Nelayan",
              "Pengepul",
              "Dijual sendiri / pasar",
              "Dikonsumsi sendiri"
            ],
            "lain": true
          },
          {
            "label": "Siapa yang menentukan harga?",
            "jenis": "pilih",
            "opsi": [
              "Pembeli",
              "Nelayan",
              "Kesepakatan bersama",
              "Pihak SPBU"
            ],
            "lain": true
          },
          {
            "label": "Bagaimana cara bayarnya?",
            "jenis": "centang",
            "opsi": [
              "Tunai",
              "Transfer",
              "Potong utang / bon",
              "Uang muka"
            ],
            "lain": true
          }
        ]
      },
      {
        "entry": "1547648117",
        "teks": "Belanja sembako di mana? Pernah ambil dulu bayar belakangan, atau dipotong dari hasil ikan?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Belanja sembako di mana?",
            "jenis": "teks"
          },
          {
            "label": "Pernah ambil dulu bayar belakangan (bon)?",
            "jenis": "ya_tidak"
          },
          {
            "label": "Pernah dipotong dari hasil ikan?",
            "jenis": "ya_tidak"
          }
        ]
      },
      {
        "entry": "294858823",
        "teks": "Apakah Bapak/Ibu mencatat BBM, penjualan ikan, atau utang? Kalau ya, di mana?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa yang dicatat?",
            "jenis": "centang",
            "opsi": [
              "BBM",
              "Penjualan ikan",
              "Utang",
              "Tidak mencatat apa-apa"
            ],
            "lain": false
          },
          {
            "label": "Kalau mencatat, di mana?",
            "jenis": "pilih",
            "opsi": [
              "Buku tulis",
              "HP",
              "Diingat saja"
            ],
            "lain": true
          }
        ]
      },
      {
        "entry": "1065694663",
        "teks": "Punya HP? Bagaimana sinyal di Kokonao, dan aplikasi apa yang biasa dipakai?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Punya HP?",
            "jenis": "ya_tidak"
          },
          {
            "label": "Bagaimana sinyal di Kokonao?",
            "jenis": "pilih",
            "opsi": [
              "Baik",
              "Kadang hilang",
              "Sering hilang",
              "Tidak ada"
            ],
            "lain": false
          },
          {
            "label": "Aplikasi apa yang biasa dipakai?",
            "jenis": "centang",
            "opsi": [
              "WhatsApp",
              "Facebook",
              "TikTok",
              "YouTube"
            ],
            "lain": true
          }
        ]
      },
      {
        "entry": "1888167881",
        "teks": "Apa masalah terbesar soal BBM dan penjualan ikan? Apa harapan Anda untuk diselesaikan masalah tersebut?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa masalah terbesar soal BBM?",
            "jenis": "teks"
          },
          {
            "label": "Apa masalah terbesar soal penjualan ikan?",
            "jenis": "teks"
          },
          {
            "label": "Apa harapan Anda untuk menyelesaikannya?",
            "jenis": "teks"
          }
        ]
      }
    ]
  },
  {
    "kunci": "spbu",
    "nama": "Pengelola dan petugas SPBU nelayan",
    "teknik": "Wawancara, observasi, uji rancangan",
    "jumlah": "1–2 orang",
    "judulForm": "Survey SPBU",
    "formId": "1FAIpQLSeXD27Mf9-gWrex6V61syVbOeLLwpQrEPiM1V3kDh1hsZ76CQ",
    "pertanyaan": [
      {
        "entry": "322117882",
        "teks": "Nama",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "2141177638",
        "teks": "Alamat",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1165036772",
        "teks": "Jabatan",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "602624949",
        "teks": "Ceritakan alur operasional satu hari, mulai dari BBM datang sampai nelayan selesai mengisi.",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1528671407",
        "teks": "Saat nelayan datang, apa saja yang dicek: surat, kuota, atau identitas?",
        "wajib": true,
        "tipe": "centang",
        "opsi": [
          "Surat",
          "Kuota",
          "Identitas"
        ]
      },
      {
        "entry": "617383687",
        "teks": "Pengisian BBM, pembelian ikan, dan penjualan sembako dicatat di mana dan oleh siapa? Boleh kami lihat contohnya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Pengisian BBM dicatat di mana dan oleh siapa?",
            "jenis": "teks"
          },
          {
            "label": "Pembelian ikan dicatat di mana dan oleh siapa?",
            "jenis": "teks"
          },
          {
            "label": "Penjualan sembako dicatat di mana dan oleh siapa?",
            "jenis": "teks"
          },
          {
            "label": "Boleh kami lihat contoh catatannya?",
            "jenis": "ya_tidak"
          }
        ]
      },
      {
        "entry": "106156610",
        "teks": "Laporan apa yang dibuat, untuk siapa (misalnya dinas atau Pertamina), dan seberapa sering?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Laporan apa yang dibuat?",
            "jenis": "teks"
          },
          {
            "label": "Untuk siapa laporan dibuat?",
            "jenis": "centang",
            "opsi": [
              "Dinas",
              "Pertamina",
              "Distrik"
            ],
            "lain": true
          },
          {
            "label": "Seberapa sering?",
            "jenis": "pilih",
            "opsi": [
              "Harian",
              "Mingguan",
              "Bulanan"
            ],
            "lain": true
          }
        ]
      },
      {
        "entry": "375418985",
        "teks": "Bagaimana pasokan BBM: berapa kuota per bulan, seberapa sering dikirim, pernah kosong?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Berapa kuota BBM per bulan?",
            "jenis": "angka",
            "satuan": "liter"
          },
          {
            "label": "Seberapa sering BBM dikirim?",
            "jenis": "teks"
          },
          {
            "label": "Pernah kosong?",
            "jenis": "ya_tidak"
          }
        ]
      },
      {
        "entry": "55482217",
        "teks": "Apa biaya terbesar dan sumber pendapatan utama?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa biaya terbesar?",
            "jenis": "teks"
          },
          {
            "label": "Apa sumber pendapatan utama?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "800680202",
        "teks": "Perangkat apa yang ada (komputer, HP, internet, listrik), dan siapa yang bisa mengoperasikannya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Perangkat apa yang ada?",
            "jenis": "centang",
            "opsi": [
              "Komputer",
              "HP",
              "Internet",
              "Listrik"
            ],
            "lain": true
          },
          {
            "label": "Siapa yang bisa mengoperasikannya?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1366086750",
        "teks": "Kalau ada sistem pencatatan baru, apa yang wajib bisa dilakukannya? Apa yang bisa membuat Anda tidak mau memakainya? ",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa yang wajib bisa dilakukan sistem pencatatan baru?",
            "jenis": "teks"
          },
          {
            "label": "Apa yang bisa membuat Anda tidak mau memakainya?",
            "jenis": "teks"
          }
        ]
      }
    ]
  },
  {
    "kunci": "toko",
    "nama": "Toko logistik / koperasi",
    "teknik": "Wawancara, observasi",
    "jumlah": "2–3 orang",
    "judulForm": "Survey Toko Logistik / Koperasi",
    "formId": "1FAIpQLSepfb1mMb4LjZNcHB0nhViWJeWMiS_BfwwC8Ksusz_gqdPPLw",
    "pertanyaan": [
      {
        "entry": "2093194026",
        "teks": "Nama",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "2117793722",
        "teks": "Alamat",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1605642789",
        "teks": "Barang apa yang paling sering dibeli nelayan?",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1665170760",
        "teks": "Bagaimana cara bayarnya: tunai, bon, atau potong hasil ikan? Bagaimana bon dicatat dan ditagih?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana cara bayarnya?",
            "jenis": "centang",
            "opsi": [
              "Tunai",
              "Bon",
              "Potong hasil ikan"
            ],
            "lain": false
          },
          {
            "label": "Bagaimana bon dicatat?",
            "jenis": "teks"
          },
          {
            "label": "Bagaimana bon ditagih?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1135484555",
        "teks": "Barang didatangkan dari mana, seberapa sering, dan berapa biaya angkutnya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Barang didatangkan dari mana?",
            "jenis": "teks"
          },
          {
            "label": "Seberapa sering didatangkan?",
            "jenis": "teks"
          },
          {
            "label": "Berapa biaya angkutnya?",
            "jenis": "angka",
            "satuan": "Rp"
          }
        ]
      },
      {
        "entry": "1756009045",
        "teks": "Bagaimana hubungan toko dengan SPBU nelayan? Apakah ada kerja sama?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana hubungan toko dengan SPBU nelayan?",
            "jenis": "teks"
          },
          {
            "label": "Apakah ada kerja sama?",
            "jenis": "ya_tidak"
          }
        ]
      },
      {
        "entry": "1481736704",
        "teks": "Apa kendala terbesar: stok, harga, atau piutang macet?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa kendala terbesar?",
            "jenis": "centang",
            "opsi": [
              "Stok",
              "Harga",
              "Piutang macet"
            ],
            "lain": true
          }
        ]
      },
      {
        "entry": "715759133",
        "teks": "Kalau belanja nelayan tercatat di satu akun bersama BBM dan ikan, apa untung dan ruginya bagi toko? ",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa untungnya bagi toko?",
            "jenis": "teks"
          },
          {
            "label": "Apa ruginya bagi toko?",
            "jenis": "teks"
          }
        ]
      }
    ]
  },
  {
    "kunci": "pengepul",
    "nama": "Pengepul / pembeli Timika",
    "teknik": "Wawancara",
    "jumlah": "2–3 orang",
    "judulForm": "Survey Pengepul / Pembeli",
    "formId": "1FAIpQLSfMvYD_YHEkAcYIXclMYlJ4HmELTkTxPLCfS_LVPUdAvyp5qw",
    "pertanyaan": [
      {
        "entry": "384639680",
        "teks": "Nama",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "1729545927",
        "teks": "Alamat",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1986541722",
        "teks": "Jenis ikan apa yang dibeli, dan berapa banyak per minggu?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Jenis ikan apa yang dibeli?",
            "jenis": "teks"
          },
          {
            "label": "Berapa banyak per minggu?",
            "jenis": "angka",
            "satuan": "kg"
          }
        ]
      },
      {
        "entry": "687725062",
        "teks": "Berapa harga ikan dan apa standar mutunya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Berapa harga ikan?",
            "jenis": "teks"
          },
          {
            "label": "Apa standar mutunya?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1077301724",
        "teks": "Bagaimana cara bayar ke nelayan: tunai, uang muka atau pinjaman, atau potong utang?",
        "wajib": true,
        "tipe": "centang",
        "opsi": [
          "Tunai",
          "Uang Muka / Pinjaman",
          "Potong Utang"
        ],
        "lain": true
      },
      {
        "entry": "623396561",
        "teks": "Bagaimana menjaga ikan tetap segar (es, cold box) dan mengangkutnya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana menjaga ikan tetap segar?",
            "jenis": "centang",
            "opsi": [
              "Es",
              "Cold box"
            ],
            "lain": true
          },
          {
            "label": "Bagaimana mengangkutnya?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "849710076",
        "teks": "Ikan dijual lagi ke mana? Berapa biaya dan risikonya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Ikan dijual lagi ke mana?",
            "jenis": "teks"
          },
          {
            "label": "Berapa biayanya?",
            "jenis": "teks"
          },
          {
            "label": "Apa risikonya?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1653452008",
        "teks": "Bagaimana pandangan Anda apabila dijadikan satu antara SPBU, nelayan dan toko sembako dalam 1 sistem kerjasama?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana pandangan Anda?",
            "jenis": "pilih",
            "opsi": [
              "Setuju",
              "Ragu-ragu",
              "Tidak setuju"
            ],
            "lain": false
          },
          {
            "label": "Alasannya",
            "jenis": "teks"
          }
        ]
      }
    ]
  },
  {
    "kunci": "dinas",
    "nama": "Dinas Perikanan / distrik",
    "teknik": "Wawancara, FGD validasi",
    "jumlah": "2–3 orang",
    "judulForm": "Survey Dinas Kelautan dan Perikanan",
    "formId": "1FAIpQLSecdCe0EvnaVuUTfy26EHGTg-x-KwD8lXNy1FG85zkDe8tDEA",
    "pertanyaan": [
      {
        "entry": "430241227",
        "teks": "Nama",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "2119862316",
        "teks": "Alamat",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "775302749",
        "teks": "Jabatan",
        "wajib": true,
        "tipe": "pendek"
      },
      {
        "entry": "1272362698",
        "teks": "Apa dasar aturan dan kriteria nelayan yang berhak mendapat rekomendasi BBM?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apa dasar aturannya?",
            "jenis": "teks"
          },
          {
            "label": "Apa kriteria nelayan yang berhak mendapat rekomendasi BBM?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1138441175",
        "teks": "Bagaimana kuota per nelayan dihitung, dan berapa lama surat berlaku?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana kuota per nelayan dihitung?",
            "jenis": "teks"
          },
          {
            "label": "Berapa lama surat berlaku?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1235182584",
        "teks": "Data nelayan apa yang dimiliki dinas (misalnya KUSUKA atau data kapal), dan seberapa sering diperbarui?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Data nelayan apa yang dimiliki dinas?",
            "jenis": "centang",
            "opsi": [
              "KUSUKA",
              "Data kapal",
              "Data kampung"
            ],
            "lain": true
          },
          {
            "label": "Seberapa sering diperbarui?",
            "jenis": "pilih",
            "opsi": [
              "Bulanan",
              "Per semester",
              "Tahunan",
              "Tidak tentu"
            ],
            "lain": true
          }
        ]
      },
      {
        "entry": "1758270541",
        "teks": "Bagaimana dinas mengetahui jumlah BBM yang benar-benar tersalur? Laporan apa yang diharapkan dari SPBU?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana dinas mengetahui jumlah BBM yang benar-benar tersalur?",
            "jenis": "teks"
          },
          {
            "label": "Laporan apa yang diharapkan dari SPBU?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "1656548076",
        "teks": "Bagaimana koordinasi dengan SPBU dan distrik saat ini, dan siapa yang memutuskan apa?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Bagaimana koordinasi dengan SPBU dan distrik saat ini?",
            "jenis": "teks"
          },
          {
            "label": "Siapa yang memutuskan apa?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "594360094",
        "teks": "Apakah dinas bersedia membuat perjanjian kerja sama dan berbagi data? Apa syaratnya?",
        "wajib": true,
        "tipe": "panjang",
        "bagian": [
          {
            "label": "Apakah dinas bersedia membuat perjanjian kerja sama dan berbagi data?",
            "jenis": "pilih",
            "opsi": [
              "Bersedia",
              "Bersedia dengan syarat",
              "Belum bisa"
            ],
            "lain": true
          },
          {
            "label": "Apa syaratnya?",
            "jenis": "teks"
          }
        ]
      },
      {
        "entry": "658917682",
        "teks": "Indikator keberhasilan apa yang penting bagi dinas? ",
        "wajib": true,
        "tipe": "panjang"
      },
      {
        "entry": "1189346914",
        "teks": "Bagaimana pendapat Bapak/Ibu tentang rencana integrasi logistik nelayan, SPBU dan sembako di Kokonao?",
        "wajib": true,
        "tipe": "panjang"
      }
    ]
  }
]

export const BELUM_ADA = [
  { nama: 'Dokumen', teknik: 'Surat rekomendasi, catatan transaksi, data kampung', jumlah: '87 surat +' },
]
