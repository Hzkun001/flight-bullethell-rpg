#!/usr/bin/env python3
import os
import subprocess

OUT_DIR = "docs/figures"
SCREENSHOT_DIR = "docs/screenshots"
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SCREENSHOT_DIR, exist_ok=True)

# -------------------------------------------------------------
# 1. GAMBAR 1: PERBANDINGAN TUNNELING (DISKRIT VS CCD)
# -------------------------------------------------------------
svg_fig1 = """<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="660" viewBox="0 0 1200 660">
  <defs>
    <marker id="arr-gray" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#ea580c"/>
    </marker>
    <marker id="arr-red" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/>
    </marker>
    <marker id="arr-blue" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb"/>
    </marker>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.06"/>
    </filter>
  </defs>

  <!-- Background -->
  <rect width="1200" height="660" fill="#ffffff"/>

  <!-- ================= PANEL KIRI: DETEKSI DISKRIT ================= -->
  <g transform="translate(40, 25)">
    <!-- Container Card -->
    <rect width="540" height="610" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5" filter="url(#shadow)"/>
    
    <!-- Header -->
    <rect width="540" height="68" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
    <rect y="56" width="540" height="12" fill="#ffffff"/>
    <text x="24" y="32" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="17" font-weight="700" fill="#0f172a">(a) Deteksi Diskrit (Discrete Collision)</text>
    <text x="24" y="54" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="600" fill="#dc2626">Evaluasi Posisi Hanya pada Tick Frame → Fenomena Tunneling</text>

    <!-- Visual Canvas Area -->
    <rect x="20" y="86" width="500" height="300" rx="8" fill="#ffffff" stroke="#f1f5f9" stroke-width="1"/>
    
    <!-- Axis line -->
    <line x1="45" y1="215" x2="455" y2="215" stroke="#e2e8f0" stroke-width="1.5" stroke-dasharray="4,4"/>

    <!-- Jump curve over hitbox -->
    <path d="M 115 215 Q 270 95 425 215" fill="none" stroke="#ea580c" stroke-width="2.5" stroke-dasharray="6,4" marker-end="url(#arr-gray)"/>
    <rect x="140" y="102" width="260" height="24" rx="4" fill="#fff7ed" stroke="#fed7aa" stroke-width="1"/>
    <text x="270" y="118" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ea580c">Peluru Melompati Hitbox (v = 20 px/frame)</text>

    <!-- Player Hitbox in Middle -->
    <circle cx="270" cy="215" r="32" fill="#fef2f2" stroke="#ef4444" stroke-width="2" stroke-dasharray="4,3"/>
    <circle cx="270" cy="215" r="10" fill="#ef4444"/>
    <circle cx="270" cy="215" r="3" fill="#ffffff"/>
    <text x="270" y="265" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#991b1b">Hitbox Pemain P</text>
    <text x="270" y="282" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">Radius = 3 px</text>

    <!-- Bullet Frame 0 -->
    <circle cx="115" cy="215" r="14" fill="#f97316" stroke="#ea580c" stroke-width="2"/>
    <circle cx="115" cy="215" r="4" fill="#ffffff"/>
    <text x="115" y="180" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">Frame 0: A</text>
    <text x="115" y="248" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">t = 0.0</text>
    <text x="115" y="264" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="600" fill="#dc2626">d(A, P) &gt; r</text>

    <!-- Bullet Frame 1 -->
    <circle cx="425" cy="215" r="14" fill="#f97316" stroke="#ea580c" stroke-width="2"/>
    <circle cx="425" cy="215" r="4" fill="#ffffff"/>
    <text x="425" y="180" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">Frame 1: B</text>
    <text x="425" y="248" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">t = 1.0</text>
    <text x="425" y="264" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="600" fill="#dc2626">d(B, P) &gt; r</text>

    <!-- Tunneling Warning Badge -->
    <rect x="160" y="340" width="220" height="28" rx="14" fill="#fee2e2" stroke="#fca5a5" stroke-width="1"/>
    <text x="270" y="358" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#dc2626">⚠ Tabrakan Gagal Terdeteksi</text>

    <!-- Bottom Result Card -->
    <rect x="20" y="405" width="500" height="185" rx="8" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.5"/>
    <rect x="20" y="405" width="500" height="36" rx="8" fill="#fee2e2"/>
    <rect x="20" y="433" width="500" height="8" fill="#fee2e2"/>
    <text x="36" y="428" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#991b1b">HASIL: TABRAKAN LOLOS (FENOMENA TUNNELING)</text>
    
    <text x="36" y="464" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#7f1d1d">• Kecepatan proyektil (v = 20 px/frame) melompati diameter hitbox (6 px).</text>
    <text x="36" y="490" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#7f1d1d">• Komputasi diskrit hanya mengecek d(A, P) pada t = 0 dan d(B, P) pada t = 1.</text>
    <text x="36" y="516" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#7f1d1d">• Peluru menembus tubuh pemain tanpa memicu damage (gameplay unfair).</text>
    <text x="36" y="555" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#b91c1c">Tingkat Kegagalan Deteksi Diskrit: 100% pada v ≥ 15 px/frame</text>
  </g>

  <!-- ================= PANEL KANAN: SWEPT LINE-SEGMENT CCD ================= -->
  <g transform="translate(620, 25)">
    <!-- Container Card -->
    <rect width="540" height="610" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5" filter="url(#shadow)"/>
    
    <!-- Header -->
    <rect width="540" height="68" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
    <rect y="56" width="540" height="12" fill="#ffffff"/>
    <text x="24" y="32" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="17" font-weight="700" fill="#0f172a">(b) Swept Line-Segment CCD</text>
    <text x="24" y="54" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="600" fill="#16a34a">Evaluasi Lintasan Vektor Kontinu [0, 1] → Akurasi Deteksi 100%</text>

    <!-- Visual Canvas Area -->
    <rect x="20" y="86" width="500" height="300" rx="8" fill="#ffffff" stroke="#f1f5f9" stroke-width="1"/>

    <!-- Hitbox P above line -->
    <circle cx="260" cy="155" r="30" fill="#dcfce7" stroke="#16a34a" stroke-width="2"/>
    <circle cx="260" cy="155" r="9" fill="#16a34a"/>
    <circle cx="260" cy="155" r="3" fill="#ffffff"/>
    <text x="260" y="112" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#14532d">Hitbox Pemain P(px, py)</text>
    <text x="260" y="126" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#16a34a">Radius = 3 px</text>

    <!-- Swept Vector Line -->
    <line x1="90" y1="245" x2="430" y2="245" stroke="#2563eb" stroke-width="5" stroke-linecap="round"/>
    
    <!-- Projection line from P to C -->
    <line x1="260" y1="155" x2="260" y2="245" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="4,3"/>
    
    <!-- Projection Point C -->
    <circle cx="260" cy="245" r="7" fill="#dc2626"/>
    <circle cx="260" cy="245" r="2.5" fill="#ffffff"/>
    
    <!-- Right angle square at C -->
    <path d="M 260 231 L 274 231 L 274 245" fill="none" stroke="#dc2626" stroke-width="1.5"/>

    <!-- Labels for C and d -->
    <rect x="274" y="185" width="105" height="24" rx="4" fill="#fee2e2" stroke="#fca5a5" stroke-width="1"/>
    <text x="326" y="201" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#dc2626">d = ||P - C|| ≤ r</text>

    <!-- Bullet Frame 0 (A) -->
    <circle cx="90" cy="245" r="14" fill="#3b82f6" stroke="#1d4ed8" stroke-width="2"/>
    <circle cx="90" cy="245" r="4" fill="#ffffff"/>
    <text x="90" y="280" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">Frame 0: A</text>
    <text x="90" y="296" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">t = 0.0</text>

    <!-- Point C description below -->
    <text x="260" y="278" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#dc2626">Titik Terdekat C = A + t̂ · v</text>
    <text x="260" y="294" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">(Parameter t̂ = 0.50 ∈ [0, 1])</text>

    <!-- Bullet Frame 1 (B) -->
    <circle cx="430" cy="245" r="14" fill="#3b82f6" stroke="#1d4ed8" stroke-width="2"/>
    <circle cx="430" cy="245" r="4" fill="#ffffff"/>
    <text x="430" y="280" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#0f172a">Frame 1: B</text>
    <text x="430" y="296" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">t = 1.0</text>

    <!-- Vector label below -->
    <text x="260" y="318" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#2563eb">Lintasan Kontinu v = B - A</text>

    <!-- Success Badge -->
    <rect x="150" y="340" width="220" height="28" rx="14" fill="#dcfce7" stroke="#86efac" stroke-width="1"/>
    <text x="260" y="358" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#15803d">✓ Tabrakan Terdeteksi Sempurna</text>

    <!-- Bottom Result Card -->
    <rect x="20" y="405" width="500" height="185" rx="8" fill="#f0fdf4" stroke="#86efac" stroke-width="1.5"/>
    <rect x="20" y="405" width="500" height="36" rx="8" fill="#dcfce7"/>
    <rect x="20" y="433" width="500" height="8" fill="#dcfce7"/>
    <text x="36" y="428" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#166534">HASIL: TABRAKAN VALID TERDETEKSI (CCD BERHASIL)</text>
    
    <text x="36" y="464" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#14532d">• Mengevaluasi seluruh segmen lintasan peluru antara frame t=0 dan t=1.</text>
    <text x="36" y="490" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#14532d">• Menghitung proyeksi skalar: t̂ = clamp(((P - A) · v) / ||v||², 0, 1).</text>
    <text x="36" y="516" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#14532d">• Jarak terpendek d = ||P - C||; jika d ≤ r, tabrakan langsung diproses.</text>
    <text x="36" y="555" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#15803d">Akurasi Deteksi CCD: 100% pada Kecepatan Ekstrem (v ≥ 25 px/frame)</text>
  </g>
</svg>
"""

# -------------------------------------------------------------
# 2. GAMBAR 2: DUAL-LAYER HITBOX
# -------------------------------------------------------------
svg_fig2 = """<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="660" viewBox="0 0 1200 660">
  <defs>
    <marker id="arr-red2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/>
    </marker>
    <marker id="arr-blue2" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb"/>
    </marker>
    <filter id="shadow2" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.06"/>
    </filter>
  </defs>

  <!-- Background -->
  <rect width="1200" height="660" fill="#ffffff"/>

  <!-- ================= KOLOM KIRI: GEOMETRI HITBOX ================= -->
  <g transform="translate(40, 25)">
    <rect width="530" height="610" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5" filter="url(#shadow2)"/>
    
    <!-- Header -->
    <rect width="530" height="68" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5"/>
    <rect y="56" width="530" height="12" fill="#ffffff"/>
    <text x="24" y="34" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="17" font-weight="700" fill="#0f172a">Geometri Pemodelan Dual-Layer Hitbox</text>
    <text x="24" y="54" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" fill="#64748b">Lapisan Inti (Core) vs Sensor Serempet (Graze)</text>

    <!-- Canvas Geometry Area -->
    <rect x="20" y="86" width="490" height="500" rx="8" fill="#ffffff" stroke="#f1f5f9" stroke-width="1"/>

    <!-- Grid / Guidelines -->
    <line x1="40" y1="310" x2="490" y2="310" stroke="#f1f5f9" stroke-width="1.5"/>
    <line x1="265" y1="110" x2="265" y2="510" stroke="#f1f5f9" stroke-width="1.5"/>

    <!-- Outer Circle: Graze Sensor (r = 14px -> scaled r = 175px) -->
    <circle cx="265" cy="310" r="175" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" stroke-dasharray="6,4"/>
    
    <!-- Inner Circle: Core Hitbox (r = 3px -> scaled r = 45px) -->
    <circle cx="265" cy="310" r="45" fill="#fee2e2" stroke="#ef4444" stroke-width="2.5"/>

    <!-- Center Point (Soul P) -->
    <circle cx="265" cy="310" r="7" fill="#1e293b"/>
    <circle cx="265" cy="310" r="2.5" fill="#ffffff"/>
    
    <!-- Dimension Arrow 1: Core Radius (r = 3 px) going left -->
    <line x1="265" y1="310" x2="220" y2="310" stroke="#dc2626" stroke-width="2" marker-end="url(#arr-red2)"/>
    <rect x="145" y="288" width="90" height="24" rx="4" fill="#fee2e2" stroke="#fca5a5" stroke-width="1"/>
    <text x="190" y="304" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#dc2626">rcore = 3 px</text>

    <!-- Dimension Arrow 2: Graze Radius (r = 14 px) going up-right -->
    <line x1="265" y1="310" x2="388" y2="187" stroke="#2563eb" stroke-width="2" marker-end="url(#arr-blue2)"/>
    <rect x="360" y="195" width="110" height="24" rx="4" fill="#dbeafe" stroke="#93c5fd" stroke-width="1"/>
    <text x="415" y="211" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#1d4ed8">rgraze = 14 px</text>

    <!-- Center Label placed safely below the circle -->
    <rect x="205" y="370" width="120" height="24" rx="4" fill="#1e293b"/>
    <text x="265" y="386" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">Pusat Hitbox P</text>

    <!-- Graze Zone Callout (Top Left) -->
    <rect x="50" y="130" width="160" height="42" rx="6" fill="#eff6ff" stroke="#bfdbfe" stroke-width="1"/>
    <text x="130" y="148" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#1d4ed8">Zona Graze (Serempet)</text>
    <text x="130" y="164" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">Toleransi Δr = 11 pixel</text>

    <!-- Bottom Explainers -->
    <rect x="50" y="525" width="430" height="46" rx="6" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1"/>
    <text x="265" y="544" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">Dua Lingkaran Konsentris dengan Pusat yang Sama</text>
    <text x="265" y="560" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">Radius mikro 3 px memberikan ruang manuver presisi di tengah peluru padat</text>
  </g>

  <!-- ================= KOLOM KANAN: ATURAN SPASIAL GANDA ================= -->
  <g transform="translate(610, 25)">
    <rect width="550" height="610" rx="12" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.5" filter="url(#shadow2)"/>
    
    <!-- Header -->
    <rect width="550" height="68" rx="12" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
    <rect y="56" width="550" height="12" fill="#f8fafc"/>
    <text x="28" y="32" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="17" font-weight="700" fill="#0f172a">Aturan Spasial Ganda (Dual-Layer Spatial Rules)</text>
    <text x="28" y="54" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" fill="#64748b">Hierarki Evaluasi Tabrakan pada Setiap Frame Fisika</text>

    <!-- KARTU 1: LAPISAN INTI -->
    <g transform="translate(24, 86)">
      <rect width="502" height="150" rx="8" fill="#fef2f2" stroke="#fca5a5" stroke-width="1.5"/>
      <rect width="502" height="34" rx="8" fill="#fee2e2"/>
      <rect y="26" width="502" height="8" fill="#fee2e2"/>
      <circle cx="20" cy="17" r="6" fill="#dc2626"/>
      <text x="36" y="22" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#991b1b">1. Lapisan Inti (Core Hitbox)</text>

      <text x="20" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#0f172a">Kondisi Matematis:</text>
      <text x="150" y="60" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="13" font-weight="700" fill="#b91c1c">d ≤ rcore + rbullet   (d ≤ 3 px)</text>

      <text x="20" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#0f172a">Konsekuensi Game:</text>
      <text x="150" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#7f1d1d">Pemain terkena damage telak. HP berkurang (-1).</text>

      <rect x="20" y="105" width="462" height="30" rx="4" fill="#fee2e2"/>
      <text x="251" y="124" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#dc2626">➔ STATUS: DAMAGE (Memicu Invulnerability Frame 60 Ticks)</text>
    </g>

    <!-- KARTU 2: LAPISAN SEREMPET -->
    <g transform="translate(24, 254)">
      <rect width="502" height="160" rx="8" fill="#eff6ff" stroke="#93c5fd" stroke-width="1.5"/>
      <rect width="502" height="34" rx="8" fill="#dbeafe"/>
      <rect y="26" width="502" height="8" fill="#dbeafe"/>
      <circle cx="20" cy="17" r="6" fill="#2563eb"/>
      <text x="36" y="22" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#1e40af">2. Lapisan Serempet (Graze Sensor)</text>

      <text x="20" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#0f172a">Kondisi Matematis:</text>
      <text x="150" y="60" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="13" font-weight="700" fill="#1d4ed8">rcore &lt; d ≤ rgraze + rbullet   (3 px &lt; d ≤ 14 px)</text>

      <text x="20" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#0f172a">Konsekuensi Game:</text>
      <text x="150" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#1e3a8a">HP pemain utuh (0 Damage). Skor bertambah (+10 DP).</text>

      <rect x="20" y="110" width="462" height="34" rx="4" fill="#dbeafe"/>
      <text x="251" y="131" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11.5" font-weight="700" fill="#2563eb">➔ STATUS: GRAZE (Partikel Percikan Cyan &amp; Audio Chime Web Audio API)</text>
    </g>

    <!-- KARTU 3: AREA LUAR / MISS -->
    <g transform="translate(24, 432)">
      <rect width="502" height="145" rx="8" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
      <rect width="502" height="34" rx="8" fill="#f1f5f9"/>
      <rect y="26" width="502" height="8" fill="#f1f5f9"/>
      <circle cx="20" cy="17" r="6" fill="#64748b"/>
      <text x="36" y="22" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#334155">3. Area Luar (Safe / Miss)</text>

      <text x="20" y="60" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#0f172a">Kondisi Matematis:</text>
      <text x="150" y="60" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="13" font-weight="700" fill="#475569">d &gt; rgraze + rbullet   (d &gt; 14 px)</text>

      <text x="20" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="600" fill="#0f172a">Konsekuensi Game:</text>
      <text x="150" y="86" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" fill="#475569">Tidak ada interaksi fisik. Proyektil melintas normal.</text>

      <rect x="20" y="105" width="462" height="28" rx="4" fill="#f1f5f9"/>
      <text x="251" y="123" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#64748b">➔ STATUS: MISS (Peluru Melintas Aman)</text>
    </g>
  </g>
</svg>
"""

# -------------------------------------------------------------
# 3. GAMBAR 3: FLOWCHART ALGORITMA CCD
# -------------------------------------------------------------
svg_fig3 = """<svg xmlns="http://www.w3.org/2000/svg" width="900" height="960" viewBox="0 0 900 960">
  <defs>
    <marker id="arr-flow" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569"/>
    </marker>
    <filter id="shadow3" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#0f172a" flood-opacity="0.06"/>
    </filter>
  </defs>

  <rect width="900" height="960" fill="#ffffff"/>

  <!-- Title Banner -->
  <rect x="50" y="20" width="800" height="50" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
  <text x="450" y="50" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="16" font-weight="700" fill="#0f172a">Diagram Alir Logika Continuous Collision Detection (CCD) per Frame Fisika</text>

  <!-- Node 1: Start (y=95) -->
  <rect x="300" y="95" width="300" height="46" rx="23" fill="#f1f5f9" stroke="#475569" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="124" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#0f172a">Mulai Tick Frame Fisika (Fixed 60 Hz)</text>

  <!-- Arrow 1 -> 2 -->
  <line x1="450" y1="141" x2="450" y2="175" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>

  <!-- Node 2: Ambil Titik A dan B (y=175) -->
  <rect x="230" y="175" width="440" height="60" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="200" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#1e3a8a">Ambil Posisi Proyektil: Frame 0: A(x₀,y₀) &amp; Frame 1: B(x₁,y₁)</text>
  <text x="450" y="222" text-anchor="middle" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="12" font-weight="600" fill="#2563eb">v = B - A  (Vektor Perpindahan Lintasan Peluru)</text>

  <!-- Arrow 2 -> 3 -->
  <line x1="450" y1="235" x2="450" y2="270" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>

  <!-- Node 3: Proyeksi Skalar t (y=270) -->
  <rect x="200" y="270" width="500" height="66" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="295" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#1e3a8a">Kalkulasi Proyeksi Skalar Parametrik (t)</text>
  <text x="450" y="318" text-anchor="middle" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="12" font-weight="600" fill="#2563eb">t = ((P - A) · v) / ||v||²  ➔  t̂ = clamp(t, [0, 1])</text>

  <!-- Arrow 3 -> 4 -->
  <line x1="450" y1="336" x2="450" y2="370" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>

  <!-- Node 4: Titik Terdekat C dan Jarak d (y=370) -->
  <rect x="220" y="370" width="460" height="60" rx="8" fill="#eff6ff" stroke="#3b82f6" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="395" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#1e3a8a">Evaluasi Titik Terdekat C dan Jarak Euclidean (d)</text>
  <text x="450" y="417" text-anchor="middle" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="12" font-weight="600" fill="#2563eb">C = A + t̂ · v   ➔   d = ||P - C||</text>

  <!-- Arrow 4 -> Decision 1 -->
  <line x1="450" y1="430" x2="450" y2="470" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>

  <!-- Decision 1: d <= rcore + rbullet ? (Center at 450, 520) -->
  <polygon points="450,470 610,520 450,570 290,520" fill="#fef9c3" stroke="#ca8a04" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="516" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#713f12">Apakah Jarak</text>
  <text x="450" y="534" text-anchor="middle" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="12" font-weight="700" fill="#854d0e">d ≤ rcore + rbullet ?</text>

  <!-- Decision 1 -> YA (Kiri) ke Damage -->
  <line x1="290" y1="520" x2="160" y2="520" stroke="#dc2626" stroke-width="2" marker-end="url(#arr-flow)"/>
  <rect x="200" y="498" width="40" height="20" rx="4" fill="#fee2e2"/>
  <text x="220" y="513" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#dc2626">YA</text>

  <!-- Action: Damage Box -->
  <rect x="30" y="495" width="130" height="50" rx="8" fill="#fef2f2" stroke="#dc2626" stroke-width="2" filter="url(#shadow3)"/>
  <text x="95" y="518" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#b91c1c">DAMAGE</text>
  <text x="95" y="534" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#7f1d1d">HP -1 &amp; Invuln</text>

  <!-- Decision 1 -> TIDAK (Bawah) -->
  <line x1="450" y1="570" x2="450" y2="610" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>
  <rect x="458" y="578" width="50" height="20" rx="4" fill="#f1f5f9"/>
  <text x="483" y="593" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#475569">TIDAK</text>

  <!-- Decision 2: d <= rgraze + rbullet && !grazed ? (Center at 450, 660) -->
  <polygon points="450,610 630,660 450,710 270,660" fill="#fef9c3" stroke="#ca8a04" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="654" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#713f12">Apakah Jarak</text>
  <text x="450" y="672" text-anchor="middle" font-family="'SF Mono', Menlo, Consolas, monospace" font-size="12" font-weight="700" fill="#854d0e">d ≤ rgraze &amp;&amp; !grazed ?</text>

  <!-- Decision 2 -> YA (Kanan) ke Graze -->
  <line x1="630" y1="660" x2="740" y2="660" stroke="#2563eb" stroke-width="2" marker-end="url(#arr-flow)"/>
  <rect x="660" y="638" width="40" height="20" rx="4" fill="#dbeafe"/>
  <text x="680" y="653" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#2563eb">YA</text>

  <!-- Action: Graze Box -->
  <rect x="740" y="635" width="130" height="50" rx="8" fill="#eff6ff" stroke="#2563eb" stroke-width="2" filter="url(#shadow3)"/>
  <text x="805" y="658" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#1d4ed8">GRAZE</text>
  <text x="805" y="674" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#1e40af">+10 DP &amp; Audio</text>

  <!-- Decision 2 -> TIDAK (Bawah) ke Miss -->
  <line x1="450" y1="710" x2="450" y2="750" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>
  <rect x="458" y="718" width="50" height="20" rx="4" fill="#f1f5f9"/>
  <text x="483" y="733" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#475569">TIDAK</text>

  <!-- Action: Miss Box -->
  <rect x="360" y="750" width="180" height="46" rx="8" fill="#f8fafc" stroke="#94a3b8" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="772" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#475569">MISS / SAFE</text>
  <text x="450" y="787" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru Melintas Normal</text>

  <!-- Merge paths to End -->
  <line x1="95" y1="545" x2="95" y2="830" stroke="#94a3b8" stroke-width="2"/>
  <line x1="805" y1="685" x2="805" y2="830" stroke="#94a3b8" stroke-width="2"/>
  <line x1="95" y1="830" x2="805" y2="830" stroke="#94a3b8" stroke-width="2"/>
  <line x1="450" y1="796" x2="450" y2="830" stroke="#94a3b8" stroke-width="2"/>

  <!-- Merge arrow down to End -->
  <line x1="450" y1="830" x2="450" y2="870" stroke="#475569" stroke-width="2" marker-end="url(#arr-flow)"/>

  <!-- Node: Selesai -->
  <rect x="300" y="870" width="300" height="46" rx="23" fill="#f1f5f9" stroke="#475569" stroke-width="2" filter="url(#shadow3)"/>
  <text x="450" y="899" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="14" font-weight="700" fill="#0f172a">Selesai Evaluasi Proyektil</text>
</svg>
"""

# -------------------------------------------------------------
# 4. GAMBAR 6: GRAFIK BENCHMARK EVALUASI WAKTU EKSEKUSI (FRAME TIME)
# -------------------------------------------------------------
svg_fig6 = """<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="640" viewBox="0 0 1100 640">
  <defs>
    <linearGradient id="grad-area" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2563eb" stop-opacity="0.3"/>
      <stop offset="100%" stop-color="#2563eb" stop-opacity="0.02"/>
    </linearGradient>
    <filter id="shadow6" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#0f172a" flood-opacity="0.08"/>
    </filter>
  </defs>

  <!-- Background -->
  <rect width="1100" height="640" fill="#ffffff"/>

  <!-- Title & Subtitle Card -->
  <rect x="40" y="24" width="1020" height="70" rx="8" fill="#f8fafc" stroke="#e2e8f0" stroke-width="1.5"/>
  <text x="60" y="52" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="18" font-weight="700" fill="#0f172a">Hasil Uji Stres Komputasi: Waktu Eksekusi Frame vs Kepadatan Proyektil</text>
  <text x="60" y="74" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" fill="#64748b">Pengujian Empiris pada Layar 60 FPS (Fixed Timestep 16.66 ms) Menggunakan Algoritma CCD</text>

  <!-- Chart Area: x: 120 to 980 (w=860), y: 140 to 490 (h=350) -->
  <!-- Y-Axis Max: 0.12 ms. Scale: 350 px = 0.12 ms -> 1 px = 0.12/350 ms. y_pos = 490 - (val / 0.12) * 350 -->
  <!-- Grid Lines -->
  <!-- y = 0.00 ms -> 490 -->
  <line x1="120" y1="490" x2="980" y2="490" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="105" y="494" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.00 ms</text>

  <!-- y = 0.02 ms -> 431.6 -->
  <line x1="120" y1="432" x2="980" y2="432" stroke="#f1f5f9" stroke-width="1"/>
  <text x="105" y="436" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.02 ms</text>

  <!-- y = 0.04 ms -> 373.3 -->
  <line x1="120" y1="373" x2="980" y2="373" stroke="#f1f5f9" stroke-width="1"/>
  <text x="105" y="377" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.04 ms</text>

  <!-- y = 0.06 ms -> 315.0 -->
  <line x1="120" y1="315" x2="980" y2="315" stroke="#f1f5f9" stroke-width="1"/>
  <text x="105" y="319" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.06 ms</text>

  <!-- y = 0.08 ms -> 256.6 -->
  <line x1="120" y1="257" x2="980" y2="257" stroke="#f1f5f9" stroke-width="1"/>
  <text x="105" y="261" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.08 ms</text>

  <!-- y = 0.10 ms -> 198.3 -->
  <line x1="120" y1="198" x2="980" y2="198" stroke="#f1f5f9" stroke-width="1"/>
  <text x="105" y="202" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.10 ms</text>

  <!-- y = 0.12 ms -> 140 -->
  <line x1="120" y1="140" x2="980" y2="140" stroke="#f1f5f9" stroke-width="1"/>
  <text x="105" y="144" text-anchor="end" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" fill="#64748b">0.12 ms</text>

  <!-- Budget Cap Warning Banner at top (Representing 16.66 ms) -->
  <rect x="120" y="105" width="860" height="28" rx="4" fill="#fef2f2" stroke="#fca5a5" stroke-width="1"/>
  <text x="550" y="123" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#dc2626">Batas Anggaran Frame Peramban (Budget Cap 60 FPS) = 16.66 ms (CCD hanya mengonsumsi 0.58% kapasitas!)</text>

  <!-- X-Coordinates for points:
       20 bullets -> x=180
       50 bullets -> x=320
       100 bullets -> x=460
       200 bullets -> x=600
       300 bullets -> x=740
       500 bullets -> x=900
  -->
  <!-- Data Y values:
       20: 0.0640 ms -> y = 490 - (0.0640/0.12)*350 = 303.3
       50: 0.0308 ms -> y = 490 - (0.0308/0.12)*350 = 400.2
       100: 0.0387 ms -> y = 490 - (0.0387/0.12)*350 = 377.1
       200: 0.0485 ms -> y = 490 - (0.0485/0.12)*350 = 348.5
       300: 0.0616 ms -> y = 490 - (0.0616/0.12)*350 = 310.3
       500: 0.0965 ms -> y = 490 - (0.0965/0.12)*350 = 208.5
  -->

  <!-- Area Fill -->
  <path d="M 180 490 L 180 303.3 L 320 400.2 L 460 377.1 L 600 348.5 L 740 310.3 L 900 208.5 L 900 490 Z" fill="url(#grad-area)"/>

  <!-- Curve Line -->
  <path d="M 180 303.3 L 320 400.2 L 460 377.1 L 600 348.5 L 740 310.3 L 900 208.5" fill="none" stroke="#2563eb" stroke-width="3.5" stroke-linejoin="round"/>

  <!-- Data Point 1: 20 Bullets -->
  <circle cx="180" cy="303.3" r="6" fill="#ffffff" stroke="#2563eb" stroke-width="3"/>
  <rect x="135" y="260" width="90" height="24" rx="4" fill="#1e293b" filter="url(#shadow6)"/>
  <text x="180" y="276" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">0.0640 ms</text>
  <text x="180" y="515" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">20</text>
  <text x="180" y="530" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru</text>

  <!-- Data Point 2: 50 Bullets -->
  <circle cx="320" cy="400.2" r="6" fill="#ffffff" stroke="#2563eb" stroke-width="3"/>
  <rect x="275" y="360" width="90" height="24" rx="4" fill="#1e293b" filter="url(#shadow6)"/>
  <text x="320" y="376" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">0.0308 ms</text>
  <text x="320" y="515" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">50</text>
  <text x="320" y="530" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru</text>

  <!-- Data Point 3: 100 Bullets -->
  <circle cx="460" cy="377.1" r="6" fill="#ffffff" stroke="#2563eb" stroke-width="3"/>
  <rect x="415" y="338" width="90" height="24" rx="4" fill="#1e293b" filter="url(#shadow6)"/>
  <text x="460" y="354" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">0.0387 ms</text>
  <text x="460" y="515" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">100</text>
  <text x="460" y="530" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru</text>

  <!-- Data Point 4: 200 Bullets -->
  <circle cx="600" cy="348.5" r="6" fill="#ffffff" stroke="#2563eb" stroke-width="3"/>
  <rect x="555" y="310" width="90" height="24" rx="4" fill="#1e293b" filter="url(#shadow6)"/>
  <text x="600" y="326" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">0.0485 ms</text>
  <text x="600" y="515" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">200</text>
  <text x="600" y="530" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru</text>

  <!-- Data Point 5: 300 Bullets -->
  <circle cx="740" cy="310.3" r="6" fill="#ffffff" stroke="#2563eb" stroke-width="3"/>
  <rect x="695" y="270" width="90" height="24" rx="4" fill="#1e293b" filter="url(#shadow6)"/>
  <text x="740" y="286" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="11" font-weight="700" fill="#ffffff">0.0616 ms</text>
  <text x="740" y="515" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">300</text>
  <text x="740" y="530" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru</text>

  <!-- Data Point 6: 500 Bullets (Peak) -->
  <circle cx="900" cy="208.5" r="7" fill="#ffffff" stroke="#16a34a" stroke-width="3.5"/>
  <rect x="835" y="165" width="130" height="30" rx="6" fill="#15803d" filter="url(#shadow6)"/>
  <text x="900" y="184" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#ffffff">Peak: 0.0965 ms</text>
  <text x="900" y="515" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#0f172a">500</text>
  <text x="900" y="530" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="10" fill="#64748b">Peluru</text>

  <!-- X-Axis Label -->
  <text x="550" y="565" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="13" font-weight="700" fill="#334155">Kepadatan Proyektil Aktif Simultan (Units)</text>

  <!-- Summary Status Cards at bottom right & left -->
  <g transform="translate(120, 580)">
    <rect width="400" height="42" rx="6" fill="#f0fdf4" stroke="#86efac" stroke-width="1"/>
    <text x="200" y="26" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#15803d">✓ Throughput: Stabil 60.0 FPS Tanpa Frame Drop</text>
  </g>

  <g transform="translate(580, 580)">
    <rect width="400" height="42" rx="6" fill="#eff6ff" stroke="#93c5fd" stroke-width="1"/>
    <text x="200" y="26" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#1d4ed8">✓ Utilisasi Waktu Frame: Hanya 0.58% dari Kapasitas CPU</text>
  </g>
</svg>
"""

files = [
    ("figure_tunneling_ccd.svg", svg_fig1, "docs/figures/figure_tunneling_ccd.png"),
    ("figure_dual_layer_hitbox.svg", svg_fig2, "docs/figures/figure_dual_layer_hitbox.png"),
    ("figure_flowchart_ccd.svg", svg_fig3, "docs/figures/figure_flowchart_ccd.png"),
    ("benchmark_fps.svg", svg_fig6, "docs/screenshots/benchmark_fps.png")
]

for svg_name, svg_content, png_target in files:
    svg_path = os.path.join("/tmp", svg_name)
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(svg_content)
    
    # Render with sips
    cmd = ["sips", "-s", "format", "png", svg_path, "--out", png_target]
    subprocess.run(cmd, check=True)
    print(f"Generated clean PNG: {png_target}")

print("All clean vector figures generated successfully!")
