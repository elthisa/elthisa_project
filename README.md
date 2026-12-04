# E-KSEPSI — Versi alur sederhana

## Alur
1. Peserta membuka website tanpa membuat akun. Email peserta dicatat sebagai identitas/kontak.
2. Peserta mengisi nama, email, divisi, tanggal, jam, alasan, bukti opsional, dan tanda tangan digital.
3. Website menyimpan pengajuan ke database terpusat dan mengirim tautan persetujuan unik ke email mentor.
4. Mentor tidak perlu akun. Mentor membuka tautan, memeriksa detail, mengisi nama dan jabatan, lalu membubuhkan tanda tangan digital untuk menyetujui atau menolak.
5. Admin login dengan akun khusus dan melihat rekap seluruh peserta; rekap dapat diunduh sebagai CSV yang terbuka di Excel.

## Perhitungan jam
Sistem hanya menghitung irisan waktu pengajuan dengan 08.00–17.00:
- 08.00–17.00 = 9 jam
- 07.00–18.00 = 9 jam
- 09.00–15.00 = 6 jam
- Rentang di luar jam kerja tanpa irisan waktu kerja ditolak.
Sistem belum mengurangi waktu istirahat. Pastikan aturan ini disetujui pemilik proses perusahaan.

## Konfigurasi
Ini paket source code, bukan website yang sudah terbit. Aktivasi memerlukan proyek Supabase, hosting HTTPS, dan layanan email transaksional seperti Resend. Gunakan hanya setelah mendapat persetujuan TI/pengelola data perusahaan.

1. Buat proyek Supabase.
2. Jalankan `supabase/schema.sql` di SQL Editor.
3. Buat user admin pertama melalui Supabase Auth. Catat UUID user, lalu jalankan:
   `insert into public.profiles(id,email,role) values ('UUID-ADMIN','admin@domain-perusahaan.co.id','admin');`
4. Pada `index.html`, isi `SUPABASE_URL` dan `SUPABASE_ANON_KEY`. Jangan masukkan service-role key ke HTML.
5. Siapkan akun Resend dan verifikasi domain pengirim.
6. Deploy fungsi dengan Supabase CLI:
   - `supabase functions deploy submit-exception`
   - `supabase functions deploy mentor-decision`
   - `supabase functions deploy admin-create`
7. Set secrets server-side: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_ANON_KEY`, `SITE_URL` (alamat website tanpa trailing slash), `RESEND_API_KEY`, dan `EMAIL_FROM` (alamat pengirim terverifikasi).
8. Pastikan bucket Storage `evidence` tersedia. SQL membuat bucket privat.
9. Deploy `index.html` ke Vercel/Netlify atau hosting HTTPS. Uji dengan email peserta dan mentor uji coba.

## Catatan keamanan
- Tautan mentor berlaku 7 hari dan sekali pakai. Siapa pun yang memiliki tautan dapat bertindak sebagai mentor; jangan teruskan tautan. Verifikasi identitas tambahan/OTP disarankan sebelum produksi.
- Tanda tangan pada prototype adalah gambar tanda tangan digital, bukan otomatis tanda tangan elektronik tersertifikasi/PSrE.
- Jangan pernah membocorkan service-role key.
- Contoh unggahan anonim masih memerlukan rate limit, validasi file server-side, antivirus, dan pembatasan abuse.
- Admin memakai Supabase Auth dan profil role=admin. Jangan berikan role admin kepada peserta.
- RLS, fungsi server, logging, backup, retensi, dan uji keamanan perlu diaudit sebelum penggunaan resmi.
- Minta persetujuan TI, legal, dan pemilik data perusahaan sebelum memakai logo, data pribadi, atau dokumen internal.
- Email mentor dikirim melalui Resend. Jika email gagal setelah record tersimpan, admin perlu prosedur pengiriman ulang tautan.
