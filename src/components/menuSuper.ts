// Super admin boleh membuka semua area, jadi sidebar-nya tetap sama di /admin, /dinas, dan /spbu.
// /spbu/petugas tidak dimasukkan: akun petugas dibuat lewat menu Pengguna (perlu memilih SPBU).
import {
  ArrowLeftRight, BookText, Boxes, ClipboardList, FileDown, FileText, FlaskConical, Fuel, LayoutDashboard, Map, ScrollText,
  ShieldAlert, SlidersHorizontal, TriangleAlert, Upload, Users,
} from 'lucide-react'
import type { Menu } from './Layout'

export const MENU_SUPER: Menu[] = [
  { grup: 'Admin', ke: '/admin', label: 'Pengguna', ikon: Users },
  { grup: 'Admin', ke: '/admin/wilayah', label: 'Kampung & SPBU', ikon: Map },
  { grup: 'Admin', ke: '/admin/audit', label: 'Audit', ikon: ScrollText },
  { grup: 'Admin', ke: '/admin/kuesioner', label: 'Kuesioner', ikon: ClipboardList },
  { grup: 'Admin', ke: '/admin/dummy', label: 'Data dummy', ikon: FlaskConical },
  { grup: 'Dinas', ke: '/dinas', label: 'Dashboard Dinas', ikon: LayoutDashboard },
  { grup: 'Dinas', ke: '/dinas/nelayan', label: 'Nelayan & Kapal', ikon: Users },
  { grup: 'Dinas', ke: '/dinas/surat', label: 'Surat', ikon: FileText },
  { grup: 'Dinas', ke: '/dinas/temuan', label: 'Temuan', ikon: TriangleAlert },
  { grup: 'Dinas', ke: '/dinas/impor', label: 'Impor Excel', ikon: Upload },
  { grup: 'Dinas', ke: '/dinas/transaksi', label: 'Penyaluran', ikon: Fuel },
  { grup: 'SPBU', ke: '/spbu', label: 'Dashboard SPBU', ikon: LayoutDashboard },
  { grup: 'SPBU', ke: '/spbu/override', label: 'Override', ikon: ShieldAlert },
  { grup: 'SPBU', ke: '/spbu/transaksi', label: 'Transaksi', ikon: ArrowLeftRight },
  { grup: 'SPBU', ke: '/spbu/stok', label: 'Stok & Olahan', ikon: Boxes },
  { grup: 'SPBU', ke: '/spbu/master', label: 'Master', ikon: SlidersHorizontal },
  { grup: 'SPBU', ke: '/spbu/bon', label: 'Buku Bon', ikon: BookText },
  { grup: 'SPBU', ke: '/spbu/laporan', label: 'Laporan', ikon: FileDown },
]
