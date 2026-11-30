// Cloud Functions Daarul Fikr: hapusAkun, ubahPassword & masukSebagai (satu file).
// Pasang: firebase deploy --only functions
//
// Dianggap admin bila salah satu terpenuhi: email = EMAIL_ADMIN, custom claim admin === true,
// dokumen Firestore admins/{uid} ada, atau email terdaftar di variabel lingkungan ADMIN_EMAILS.
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const admin = require('firebase-admin');
if (!admin.apps.length) admin.initializeApp();

const EMAIL_ADMIN = 'rqldaarulfikrtolondadu@gmail.com';
const ADMIN_EMAILS = [EMAIL_ADMIN, ...(process.env.ADMIN_EMAILS || '').split(',')]
  .map((s) => s.trim().toLowerCase()).filter(Boolean);
const OPSI = { region: 'us-central1' };

async function akunAdmin(uid, email) {
  if (ADMIN_EMAILS.includes(String(email || '').toLowerCase())) return true;
  return (await admin.firestore().doc('admins/' + uid).get()).exists;
}

async function wajibAdmin(auth, aksi) {
  if (!auth) throw new HttpsError('unauthenticated', 'Harus login.');
  const t = auth.token || {};
  if (t.admin === true || await akunAdmin(auth.uid, t.email)) return;
  throw new HttpsError('permission-denied', 'Hanya admin yang boleh ' + aksi + '.');
}

/* ===== Hapus akun login di Firebase Authentication ===== */
exports.hapusAkun = onCall(OPSI, async ({ data, auth }) => {
  await wajibAdmin(auth, 'menghapus akun');

  let uid = String((data && data.uid) || '').trim();
  const em = String((data && data.email) || '').trim().toLowerCase();
  if (!uid && em) {
    // Hapus berdasarkan email: hanya untuk login "yatim" (tidak punya data staf/ortu)
    try { uid = (await admin.auth().getUserByEmail(em)).uid; }
    catch (e) { if (e.code === 'auth/user-not-found') return { ok: true, tidakAda: true }; throw new HttpsError('internal', e.message); }
    const [s1, s2] = await Promise.all([admin.firestore().collection('staf').doc(uid).get(), admin.firestore().collection('ortu').doc(uid).get()]);
    if (s1.exists || s2.exists)
      throw new HttpsError('failed-precondition', 'Email ini masih dipakai akun aktif.');
  }
  if (!uid) throw new HttpsError('invalid-argument', 'uid atau email kosong.');
  if (uid === auth.uid)
    throw new HttpsError('failed-precondition', 'Akun admin sendiri tidak boleh dihapus.');

  try {
    const u = await admin.auth().getUser(uid);
    if (u.customClaims?.admin === true || await akunAdmin(uid, u.email))
      throw new HttpsError('failed-precondition', 'Akun admin tidak boleh dihapus.');
    await admin.auth().deleteUser(uid);
  } catch (e) {
    if (e instanceof HttpsError) throw e;
    // Akun Auth sudah tidak ada: anggap berhasil agar data Firestore tetap bisa dibersihkan.
    if (e.code !== 'auth/user-not-found')
      throw new HttpsError('internal', e.message || 'Gagal menghapus akun.');
  }

  // Bersihkan data akun; santri yang tertaut hanya dilepas, datanya tetap ada.
  const db = admin.firestore();
  if ((await db.doc('admins/' + uid).get()).exists)
    throw new HttpsError('failed-precondition', 'Akun admin tidak boleh dihapus.');
  const batch = db.batch();
  batch.delete(db.doc('staf/' + uid));
  batch.delete(db.doc('ortu/' + uid));
  const taut = await db.collection('tautan').where('uid', '==', uid).get();
  taut.forEach((d) => batch.delete(d.ref));
  const sn = await db.collection('santri').where('ortuUid', '==', uid).get();
  sn.forEach((d) => batch.update(d.ref, { ortuUid: '', ortuNama: '' }));
  await batch.commit();
  return { ok: true };
});

/* ===== Ganti kata sandi akun: bisa lewat uid, email, atau ID Pegawai (akun presensi) ===== */
async function cariUid(data) {
  const uid = String((data && data.uid) || '').trim();
  if (uid) return uid;
  const email = String((data && data.email) || '').trim().toLowerCase();
  if (email) {
    const u = await admin.auth().getUserByEmail(email).catch(() => null);
    if (!u) throw new HttpsError('not-found', 'Akun tidak ditemukan.');
    return u.uid;
  }
  const idpj = String((data && data.idpj) || '').trim().toUpperCase();
  if (idpj) {
    const q = await admin.firestore().collection('akunPresensi').where('idpj', '==', idpj).limit(1).get();
    if (q.empty) throw new HttpsError('not-found', 'ID Pegawai tidak ditemukan di akun presensi.');
    return q.docs[0].id;
  }
  throw new HttpsError('invalid-argument', 'Isi uid, email, atau ID Pegawai.');
}

exports.ubahPassword = onCall(OPSI, async ({ data, auth }) => {
  await wajibAdmin(auth, 'mengganti kata sandi');
  const pw = String((data && data.password) || '');
  if (pw.length < 8) throw new HttpsError('invalid-argument', 'Kata sandi minimal 8 karakter.');
  const uid = await cariUid(data);
  const u = await admin.auth().getUser(uid).catch(() => null);
  if (!u) throw new HttpsError('not-found', 'Akun tidak ditemukan.');
  if (u.customClaims?.admin === true || await akunAdmin(uid, u.email))
    throw new HttpsError('failed-precondition', 'Kata sandi admin diganti lewat menu Profil.');
  await admin.auth().updateUser(uid, { password: pw });
  await admin.auth().revokeRefreshTokens(uid); // paksa masuk ulang di perangkat lain
  await admin.firestore().collection('logMasuk').add({
    jenis: 'ubahPassword', uid, oleh: auth.uid, waktu: admin.firestore.FieldValue.serverTimestamp(),
  }).catch(() => {});
  return { ok: true };
});

/* ===== Masuk langsung sebagai akun staf (custom token) =====
 * Tetap generasi 1. Sekali saja: beri peran "Service Account Token Creator"
 * (roles/iam.serviceAccountTokenCreator) kepada PROJECT_ID@appspot.gserviceaccount.com
 * di Google Cloud Console > IAM. Tanpa itu muncul galat "iam.serviceAccounts.signBlob".
 */
const functions = require('firebase-functions/v1');
// Samakan dengan daftar admin() di firestore.rules.
const ADMIN_MASUK = [EMAIL_ADMIN];
const PERAN_BOLEH = ['Direktur', 'Kepala', 'Sekretaris', 'Bendahara', 'Pengajar'];

exports.masukSebagai = functions.https.onCall(async (data, context) => {
  const auth = context.auth;
  if (!auth || !auth.token || ADMIN_MASUK.indexOf(auth.token.email) < 0) {
    throw new functions.https.HttpsError('permission-denied', 'Hanya admin yang boleh memakai fitur ini.');
  }
  const uid = String((data && data.uid) || '');
  if (!uid || uid.length > 128) {
    throw new functions.https.HttpsError('invalid-argument', 'uid tidak valid.');
  }
  const snap = await admin.firestore().doc('staf/' + uid).get();
  if (!snap.exists) throw new functions.https.HttpsError('not-found', 'Akun staf tidak ditemukan.');
  const d = snap.data() || {};
  if (PERAN_BOLEH.indexOf(d.peran) < 0) {
    throw new functions.https.HttpsError('failed-precondition', 'Peran akun ini tidak bisa dimasuki.');
  }
  if (d.status === 'Nonaktif') {
    throw new functions.https.HttpsError('failed-precondition', 'Akun nonaktif.');
  }
  const token = await admin.auth().createCustomToken(uid, { masukOleh: auth.uid });
  // Catatan audit (hanya admin yang bisa membaca koleksi ini lewat aturan umum).
  await admin.firestore().collection('logMasuk').add({
    admin: auth.token.email, uid: uid, nama: d.nama || '', peran: d.peran || '',
    waktu: admin.firestore.FieldValue.serverTimestamp()
  });
  return { token: token, peran: d.peran };
});
