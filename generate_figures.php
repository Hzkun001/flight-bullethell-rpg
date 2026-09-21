<?php
/**
 * Script untuk membuat diagram ilmiah untuk naskah Jurnal Algoritma:
 * 1. Gambar 1: Konsep Tunneling (Deteksi Diskrit vs Continuous Collision Detection)
 * 2. Gambar 2: Pemodelan Geometri Dual-Layer Hitbox (Core vs Graze)
 * 3. Gambar 3: Diagram Alir Algoritma CCD Swept Line-Segment
 */

$font = '/System/Library/Fonts/Supplemental/Arial.ttf';
$fontBold = '/System/Library/Fonts/Supplemental/Arial Bold.ttf';
if (!file_exists($fontBold)) $fontBold = $font;

$outDir = __DIR__ . '/docs/figures';
if (!is_dir($outDir)) {
    mkdir($outDir, 0777, true);
}

// -------------------------------------------------------------
// HELPER DRAW FUNCTIONS
// -------------------------------------------------------------
function drawRoundedRect($im, $x, $y, $w, $h, $r, $color, $fill = true) {
    if ($fill) {
        imagefilledrectangle($im, $x + $r, $y, $x + $w - $r, $y + $h, $color);
        imagefilledrectangle($im, $x, $y + $r, $x + $w, $y + $h - $r, $color);
        imagefilledellipse($im, $x + $r, $y + $r, 2 * $r, 2 * $r, $color);
        imagefilledellipse($im, $x + $w - $r, $y + $r, 2 * $r, 2 * $r, $color);
        imagefilledellipse($im, $x + $r, $y + $h - $r, 2 * $r, 2 * $r, $color);
        imagefilledellipse($im, $x + $w - $r, $y + $h - $r, 2 * $r, 2 * $r, $color);
    } else {
        imagerectangle($im, $x + $r, $y, $x + $w - $r, $y + $h, $color);
        imagerectangle($im, $x, $y + $r, $x + $w, $y + $h - $r, $color);
        imagearc($im, $x + $r, $y + $r, 2 * $r, 2 * $r, 180, 270, $color);
        imagearc($im, $x + $w - $r, $y + $r, 2 * $r, 2 * $r, 270, 360, $color);
        imagearc($im, $x + $r, $y + $h - $r, 2 * $r, 2 * $r, 90, 180, $color);
        imagearc($im, $x + $w - $r, $y + $h - $r, 2 * $r, 2 * $r, 0, 90, $color);
    }
}

function drawArrow($im, $x1, $y1, $x2, $y2, $color, $arrowSize = 10, $thickness = 2) {
    imagesetthickness($im, $thickness);
    imageline($im, $x1, $y1, $x2, $y2, $color);
    imagesetthickness($im, 1);
    $angle = atan2($y2 - $y1, $x2 - $x1);
    $px1 = $x2 - $arrowSize * cos($angle - M_PI / 6);
    $py1 = $y2 - $arrowSize * sin($angle - M_PI / 6);
    $px2 = $x2 - $arrowSize * cos($angle + M_PI / 6);
    $py2 = $y2 - $arrowSize * sin($angle + M_PI / 6);
    imagefilledpolygon($im, [$x2, $y2, (int)$px1, (int)$py1, (int)$px2, (int)$py2], $color);
}

// =============================================================
// 1. GAMBAR 1: PERBANDINGAN TUNNELING (DISKRIT VS CCD)
// =============================================================
echo "Rendering figure_tunneling_ccd.png...\n";
$w = 1000;
$h = 560;
$im = imagecreatetruecolor($w, $h);
imageantialias($im, true);

$cBg = imagecolorallocate($im, 255, 255, 255);
$cText = imagecolorallocate($im, 30, 41, 59);
$cMuted = imagecolorallocate($im, 100, 116, 139);
$cBorder = imagecolorallocate($im, 203, 213, 225);
$cBoxBg = imagecolorallocate($im, 248, 250, 252);
$cRed = imagecolorallocate($im, 220, 38, 38);
$cRedLight = imagecolorallocatealpha($im, 239, 68, 68, 90);
$cGreen = imagecolorallocate($im, 22, 163, 74);
$cGreenLight = imagecolorallocatealpha($im, 34, 197, 94, 90);
$cBlue = imagecolorallocate($im, 37, 99, 235);
$cOrange = imagecolorallocate($im, 234, 88, 12);
$cGrayLine = imagecolorallocate($im, 148, 163, 184);

imagefilledrectangle($im, 0, 0, $w, $h, $cBg);

// Panel Kiri: Deteksi Diskrit (Gagal / Tunneling)
drawRoundedRect($im, 40, 40, 440, 480, 12, $cBoxBg, true);
drawRoundedRect($im, 40, 40, 440, 480, 12, $cBorder, false);

imagettftext($im, 15, 0, 60, 80, $cText, $fontBold, "(a) Deteksi Diskrit (Discrete Collision)");
imagettftext($im, 12, 0, 60, 108, $cRed, $font, "Posisi dievaluasi per tick frame -> Fenomena Tunneling");

// Gambar lintasan diskrit
// Posisi peluru t=0
imagefilledellipse($im, 120, 240, 26, 26, $cOrange);
imagettftext($im, 11, 0, 80, 215, $cText, $fontBold, "Frame 0: A(x0, y0)");

// Hitbox pemain di tengah
imagefilledellipse($im, 260, 240, 46, 46, $cRedLight);
imagesetthickness($im, 2);
imageellipse($im, 260, 240, 46, 46, $cRed);
imagesetthickness($im, 1);
imagefilledellipse($im, 260, 240, 8, 8, $cRed);
imagettftext($im, 11, 0, 215, 290, $cText, $fontBold, "P(px, py) Hitbox");
imagettftext($im, 10, 0, 220, 308, $cMuted, $font, "(Radius = 3 px)");

// Posisi peluru t=1 (melompati hitbox)
imagefilledellipse($im, 400, 240, 26, 26, $cOrange);
imagettftext($im, 11, 0, 360, 215, $cText, $fontBold, "Frame 1: B(x1, y1)");

// Garis putus-putus lompatan
imagesetstyle($im, [$cGrayLine, $cGrayLine, $cGrayLine, IMG_COLOR_TRANSPARENT, IMG_COLOR_TRANSPARENT]);
imagesetthickness($im, 2);
imageline($im, 135, 240, 385, 240, IMG_COLOR_STYLED);
imagesetthickness($im, 1);

// Keterangan status Gagal
drawRoundedRect($im, 70, 360, 380, 130, 8, imagecolorallocate($im, 254, 242, 242), true);
drawRoundedRect($im, 70, 360, 380, 130, 8, imagecolorallocate($im, 254, 202, 202), false);
imagettftext($im, 12, 0, 90, 395, $cRed, $fontBold, "STATUS: TABRAKAN GAGAL TERDETEKSI");
imagettftext($im, 11, 0, 90, 425, $cText, $font, "- Peluru melompat v = 20 px/frame melewati hitbox");
imagettftext($im, 11, 0, 90, 450, $cText, $font, "- d(A, P) > R dan d(B, P) > R saat evaluasi diskrit");
imagettftext($im, 11, 0, 90, 475, $cText, $font, "- Efek: Peluru tembus (Tunneling) tanpa damage");

// Panel Kanan: Continuous Collision Detection (CCD)
drawRoundedRect($im, 520, 40, 440, 480, 12, $cBoxBg, true);
drawRoundedRect($im, 520, 40, 440, 480, 12, $cBorder, false);

imagettftext($im, 15, 0, 540, 80, $cText, $fontBold, "(b) Swept Line-Segment CCD");
imagettftext($im, 12, 0, 540, 108, $cGreen, $font, "Evaluasi lintasan vektor garis parametrik [0, 1]");

// Gambar CCD
imagefilledellipse($im, 600, 240, 26, 26, $cBlue);
imagettftext($im, 11, 0, 560, 215, $cText, $fontBold, "Frame 0: A");

// Hitbox pemain P
imagefilledellipse($im, 740, 200, 46, 46, $cGreenLight);
imagesetthickness($im, 2);
imageellipse($im, 740, 200, 46, 46, $cGreen);
imagesetthickness($im, 1);
imagefilledellipse($im, 740, 200, 8, 8, $cGreen);
imagettftext($im, 11, 0, 715, 175, $cText, $fontBold, "P(px, py)");

// Posisi peluru Frame 1 B
imagefilledellipse($im, 880, 240, 26, 26, $cBlue);
imagettftext($im, 11, 0, 850, 215, $cText, $fontBold, "Frame 1: B");

// Lintasan garis penuh AB
imagesetthickness($im, 3);
imageline($im, 613, 240, 867, 240, $cBlue);
imagesetthickness($im, 1);

// Titik proyeksi C terdekat
imagefilledellipse($im, 740, 240, 12, 12, $cOrange);
imagettftext($im, 11, 0, 755, 260, $cOrange, $fontBold, "C = A + t.v");

// Garis tegak lurus d
imagesetthickness($im, 2);
imagesetstyle($im, [$cRed, $cRed, IMG_COLOR_TRANSPARENT, IMG_COLOR_TRANSPARENT]);
imageline($im, 740, 200, 740, 240, IMG_COLOR_STYLED);
imagesetthickness($im, 1);
imagettftext($im, 11, 0, 700, 225, $cRed, $fontBold, "d <= R");

// Keterangan status Berhasil CCD
drawRoundedRect($im, 550, 360, 380, 130, 8, imagecolorallocate($im, 240, 253, 244), true);
drawRoundedRect($im, 550, 360, 380, 130, 8, imagecolorallocate($im, 187, 247, 208), false);
imagettftext($im, 12, 0, 570, 395, $cGreen, $fontBold, "STATUS: TABRAKAN BERHASIL DIDETEKSI");
imagettftext($im, 11, 0, 570, 425, $cText, $font, "- Memproyeksikan vektor lintasan v = B - A");
imagettftext($im, 11, 0, 570, 450, $cText, $font, "- t = ((P - A) . v) / ||v||^2 dipangkas [0, 1]");
imagettftext($im, 11, 0, 570, 475, $cText, $font, "- Akurasi 100% pada kecepatan ekstrem 25 px/frame");

imagepng($im, $outDir . '/figure_tunneling_ccd.png');


// =============================================================
// 2. GAMBAR 2: PEMODELAN GEOMETRI DUAL-LAYER HITBOX
// =============================================================
echo "Rendering figure_dual_layer_hitbox.png...\n";
$w = 900;
$h = 560;
$im = imagecreatetruecolor($w, $h);
imageantialias($im, true);

$cBg = imagecolorallocate($im, 255, 255, 255);
$cText = imagecolorallocate($im, 30, 41, 59);
$cMuted = imagecolorallocate($im, 100, 116, 139);
$cBorder = imagecolorallocate($im, 203, 213, 225);
$cBoxBg = imagecolorallocate($im, 248, 250, 252);

imagefilledrectangle($im, 0, 0, $w, $h, $cBg);

// Kotak representasi lingkaran hitbox di kiri (Center = 280, 280)
$cx = 280;
$cy = 280;

// Layer Outer Graze (R = 170)
$cGrazeFill = imagecolorallocatealpha($im, 59, 130, 246, 105);
$cGrazeBorder = imagecolorallocate($im, 37, 99, 235);
imagefilledellipse($im, $cx, $cy, 340, 340, $cGrazeFill);
imagesetthickness($im, 2);
imageellipse($im, $cx, $cy, 340, 340, $cGrazeBorder);

// Layer Inner Core (R = 60)
$cCoreFill = imagecolorallocatealpha($im, 239, 68, 68, 70);
$cCoreBorder = imagecolorallocate($im, 220, 38, 38);
imagefilledellipse($im, $cx, $cy, 120, 120, $cCoreFill);
imageellipse($im, $cx, $cy, 120, 120, $cCoreBorder);
imagesetthickness($im, 1);

// Pusat titik P
imagefilledellipse($im, $cx, $cy, 10, 10, imagecolorallocate($im, 15, 23, 42));
imagettftext($im, 12, 0, $cx - 40, $cy + 6, $cText, $fontBold, "Pusat P");

// Garis radius R_core
drawArrow($im, $cx, $cy, $cx + 60, $cy - 45, $cCoreBorder, 8, 2);
imagettftext($im, 11, 0, $cx + 8, $cy - 28, $cCoreBorder, $fontBold, "rcore = 3px");

// Garis radius R_graze
drawArrow($im, $cx, $cy, $cx + 140, $cy + 95, $cGrazeBorder, 8, 2);
imagettftext($im, 11, 0, $cx + 50, $cy + 65, $cGrazeBorder, $fontBold, "rgraze = 14px");

// Panel Legend / Logic di Kanan (X = 500)
drawRoundedRect($im, 490, 50, 370, 460, 12, $cBoxBg, true);
drawRoundedRect($im, 490, 50, 370, 460, 12, $cBorder, false);

imagettftext($im, 14, 0, 510, 90, $cText, $fontBold, "Aturan Spasial Ganda (Dual-Layer):");

// Rule 1: Core Damage
drawRoundedRect($im, 510, 115, 330, 95, 8, imagecolorallocate($im, 254, 242, 242), true);
drawRoundedRect($im, 510, 115, 330, 95, 8, imagecolorallocate($im, 254, 202, 202), false);
imagettftext($im, 12, 0, 525, 142, $cCoreBorder, $fontBold, "1. Lapisan Inti (Core Hitbox)");
imagettftext($im, 11, 0, 525, 167, $cText, $font, "- Kondisi: d <= rcore + rbullet");
imagettftext($im, 11, 0, 525, 192, $cCoreBorder, $fontBold, "-> Status: DAMAGE (Kurangi HP Pemain)");

// Rule 2: Graze Sensor
drawRoundedRect($im, 510, 230, 330, 115, 8, imagecolorallocate($im, 239, 246, 255), true);
drawRoundedRect($im, 510, 230, 330, 115, 8, imagecolorallocate($im, 191, 219, 254), false);
imagettftext($im, 12, 0, 525, 257, $cGrazeBorder, $fontBold, "2. Lapisan Serempet (Graze Sensor)");
imagettftext($im, 11, 0, 525, 282, $cText, $font, "- Kondisi: rcore < d <= rgraze");
imagettftext($im, 11, 0, 525, 307, $cText, $font, "- HP Pemain: Tetap Utuh (0 Damage)");
imagettftext($im, 11, 0, 525, 332, $cGrazeBorder, $fontBold, "-> Status: GRAZE (+DP & Audio Chime)");

// Rule 3: Miss
drawRoundedRect($im, 510, 365, 330, 95, 8, imagecolorallocate($im, 241, 245, 249), true);
drawRoundedRect($im, 510, 365, 330, 95, 8, imagecolorallocate($im, 203, 213, 225), false);
imagettftext($im, 12, 0, 525, 392, $cMuted, $fontBold, "3. Area Luar (Safe / Miss)");
imagettftext($im, 11, 0, 525, 417, $cText, $font, "- Kondisi: d > rgraze + rbullet");
imagettftext($im, 11, 0, 525, 442, $cMuted, $font, "-> Status: MISS (Tidak Ada Interaksi)");

imagepng($im, $outDir . '/figure_dual_layer_hitbox.png');


// =============================================================
// 3. GAMBAR 3: FLOWCHART ALGORITMA CONTINUOUS COLLISION DETECTION
// =============================================================
echo "Rendering figure_flowchart_ccd.png...\n";
$w = 860;
$h = 920;
$im = imagecreatetruecolor($w, $h);
imageantialias($im, true);

$cBg = imagecolorallocate($im, 255, 255, 255);
$cText = imagecolorallocate($im, 15, 23, 42);
$cLine = imagecolorallocate($im, 71, 85, 105);

imagefilledrectangle($im, 0, 0, $w, $h, $cBg);

$cx = (int)($w / 2);

// Block 1: Start (y=30)
$cStart = imagecolorallocate($im, 241, 245, 249);
drawRoundedRect($im, $cx - 180, 30, 360, 50, 16, $cStart, true);
drawRoundedRect($im, $cx - 180, 30, 360, 50, 16, $cLine, false);
imagettftext($im, 11, 0, $cx - 130, 60, $cText, $fontBold, "Mulai Tick Frame Fisika (Fixed 60 Hz)");

// Arrow down
drawArrow($im, $cx, 80, $cx, 120, $cLine, 8, 2);

// Block 2: Hitung Vektor Perpindahan v = B - A (y=120)
$cProc = imagecolorallocate($im, 239, 246, 255);
$cProcBdr = imagecolorallocate($im, 59, 130, 246);
drawRoundedRect($im, $cx - 200, 120, 400, 60, 8, $cProc, true);
drawRoundedRect($im, $cx - 200, 120, 400, 60, 8, $cProcBdr, false);
imagettftext($im, 11, 0, $cx - 165, 145, $cText, $fontBold, "Ambil Posisi Frame A(x0,y0) & B(x1,y1)");
imagettftext($im, 10, 0, $cx - 140, 167, $cProcBdr, $font, "Hitung Vektor Lintasan: v = B - A");

// Arrow down
drawArrow($im, $cx, 180, $cx, 220, $cLine, 8, 2);

// Block 3: Hitung Proyeksi t = ((P - A).v) / ||v||^2 (y=220)
drawRoundedRect($im, $cx - 220, 220, 440, 65, 8, $cProc, true);
drawRoundedRect($im, $cx - 220, 220, 440, 65, 8, $cProcBdr, false);
imagettftext($im, 11, 0, $cx - 170, 246, $cText, $fontBold, "Kalkulasi Proyeksi Skalar Parametrik t");
imagettftext($im, 10, 0, $cx - 185, 268, $cProcBdr, $font, "t = ((P - A) . v) / ||v||^2   ->  t_hat = max(0, min(1, t))");

// Arrow down
drawArrow($im, $cx, 285, $cx, 325, $cLine, 8, 2);

// Block 4: Hitung Titik Terdekat C & Jarak d (y=325)
drawRoundedRect($im, $cx - 200, 325, 400, 60, 8, $cProc, true);
drawRoundedRect($im, $cx - 200, 325, 400, 60, 8, $cProcBdr, false);
imagettftext($im, 11, 0, $cx - 160, 350, $cText, $fontBold, "Evaluasi Titik C = A + t_hat . v");
imagettftext($im, 10, 0, $cx - 150, 372, $cProcBdr, $font, "Hitung Jarak Euclidean: d = ||P - C||");

// Arrow down
drawArrow($im, $cx, 385, $cx, 430, $cLine, 8, 2);

// Decision 1: d <= r_core + r_bullet ? (Diamond centered at cx, 475)
$cDec = imagecolorallocate($im, 254, 249, 195);
$cDecBdr = imagecolorallocate($im, 202, 138, 4);
$diamW = 160;
$diamH = 45;
imagefilledpolygon($im, [$cx, 430, $cx + $diamW, 475, $cx, 520, $cx - $diamW, 475], $cDec);
imagesetthickness($im, 2);
imagepolygon($im, [$cx, 430, $cx + $diamW, 475, $cx, 520, $cx - $diamW, 475], $cDecBdr);
imagesetthickness($im, 1);
imagettftext($im, 11, 0, $cx - 95, 480, $cText, $fontBold, "Apakah d <= rcore + rbullet?");

// Decision 1: YES -> Ke Kiri (Damage)
drawArrow($im, $cx - $diamW, 475, 170, 475, $cLine, 8, 2);
imagettftext($im, 11, 0, $cx - $diamW - 45, 465, imagecolorallocate($im, 220, 38, 38), $fontBold, "YA");

// Action: Damage
$cDmg = imagecolorallocate($im, 254, 242, 242);
$cDmgBdr = imagecolorallocate($im, 239, 68, 68);
drawRoundedRect($im, 30, 450, 140, 50, 6, $cDmg, true);
drawRoundedRect($im, 30, 450, 140, 50, 6, $cDmgBdr, false);
imagettftext($im, 11, 0, 42, 480, $cDmgBdr, $fontBold, "DAMAGE (HP-1)");

// Decision 1: NO -> Ke Bawah
drawArrow($im, $cx, 520, $cx, 570, $cLine, 8, 2);
imagettftext($im, 11, 0, $cx + 10, 545, $cMuted, $fontBold, "TIDAK");

// Decision 2: d <= r_graze + r_bullet ? (Diamond centered at cx, 615)
imagefilledpolygon($im, [$cx, 570, $cx + $diamW, 615, $cx, 660, $cx - $diamW, 615], $cDec);
imagesetthickness($im, 2);
imagepolygon($im, [$cx, 570, $cx + $diamW, 615, $cx, 660, $cx - $diamW, 615], $cDecBdr);
imagesetthickness($im, 1);
imagettftext($im, 10, 0, $cx - 105, 620, $cText, $fontBold, "d <= rgraze + rbullet & !grazed?");

// Decision 2: YES -> Ke Kanan (Graze)
drawArrow($im, $cx + $diamW, 615, 690, 615, $cLine, 8, 2);
imagettftext($im, 11, 0, $cx + $diamW + 15, 605, imagecolorallocate($im, 37, 99, 235), $fontBold, "YA");

// Action: Graze
$cGrz = imagecolorallocate($im, 239, 246, 255);
$cGrzBdr = imagecolorallocate($im, 37, 99, 235);
drawRoundedRect($im, 690, 590, 140, 50, 6, $cGrz, true);
drawRoundedRect($im, 690, 590, 140, 50, 6, $cGrzBdr, false);
imagettftext($im, 10, 0, 705, 620, $cGrzBdr, $fontBold, "GRAZE (+DP)");

// Decision 2: NO -> Ke Bawah (Miss / Lolos)
drawArrow($im, $cx, 660, $cx, 710, $cLine, 8, 2);
imagettftext($im, 11, 0, $cx + 10, 685, $cMuted, $fontBold, "TIDAK");

// Action: Miss
$cMiss = imagecolorallocate($im, 241, 245, 249);
$cMissBdr = imagecolorallocate($im, 148, 163, 184);
drawRoundedRect($im, $cx - 120, 710, 240, 45, 6, $cMiss, true);
drawRoundedRect($im, $cx - 120, 710, 240, 45, 6, $cMissBdr, false);
imagettftext($im, 10, 0, $cx - 100, 737, $cMuted, $fontBold, "MISS (Peluru Melintas Aman)");

// Merge line to Selesai
// Damage -> bawah -> cx
imagesetthickness($im, 2);
imageline($im, 100, 500, 100, 800, $cLine);
imageline($im, 100, 800, $cx - 120, 800, $cLine);

// Graze -> bawah -> cx
imageline($im, 760, 640, 760, 800, $cLine);
imageline($im, 760, 800, $cx + 120, 800, $cLine);

// Miss -> bawah -> cx
imageline($im, $cx, 755, $cx, 800, $cLine);

// Final Arrow ke Selesai
drawArrow($im, $cx, 800, $cx, 840, $cLine, 8, 2);

// Selesai Block
drawRoundedRect($im, $cx - 150, 840, 300, 50, 16, $cStart, true);
drawRoundedRect($im, $cx - 150, 840, 300, 50, 16, $cLine, false);
imagettftext($im, 11, 0, $cx - 95, 870, $cText, $fontBold, "Selesai Evaluasi Proyektil");

imagepng($im, $outDir . '/figure_flowchart_ccd.png');

echo "Refined figures generated!\n";
