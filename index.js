const functions = require('firebase-functions');
const admin = require('firebase-admin');
admin.initializeApp();
const ADMIN_EMAIL = 'rqldaarulfikrtolondadu@gmail.com';

/* Admin menerbitkan password baru untuk akun lain tanpa password lama */
exports.ubahPassword = functions.https.onCall(async (data, context) => {
  if (!context.auth || context.auth.token.email !== ADMIN_EMAIL)
    throw new functions.https.HttpsError('permission-denied', 'Hanya admin yang boleh mengganti password akun.');
  let uid = String(data.uid || ''); const pw = String(data.password || '');
  if (!uid && data.email) { try { uid = (await admin.auth().getUserByEmail(String(data.email).trim().toLowerCase())).uid; } catch (e) { throw new functions.https.HttpsError('not-found', 'Akun dengan email itu tidak ditemukan.'); } }
  if (!uid) throw new functions.https.HttpsError('invalid-argument', 'UID atau email kosong.');
  if (pw.length < 8) throw new functions.https.HttpsError('invalid-argument', 'Password minimal 8 karakter.');
  await admin.auth().updateUser(uid, { password: pw });
  return { ok: true };
});

/* Admin menghapus akun login (Authentication) bersama data akunnya */
exports.hapusAkun = functions.https.onCall(async (data, context) => {
  if (!context.auth || context.auth.token.email !== ADMIN_EMAIL)
    throw new functions.https.HttpsError('permission-denied', 'Hanya admin yang boleh menghapus akun.');
  let uid = String(data.uid || '');
  if (!uid && data.email) {
    try { uid = (await admin.auth().getUserByEmail(String(data.email).trim().toLowerCase())).uid; }
    catch (e) { return { ok: true, sudahTidakAda: true }; }
  }
  if (!uid) throw new functions.https.HttpsError('invalid-argument', 'UID atau email kosong.');
  try { const u = await admin.auth().getUser(uid); if (u.email === ADMIN_EMAIL) throw new functions.https.HttpsError('failed-precondition', 'Akun admin utama tidak boleh dihapus.'); }
  catch (e) { if (e instanceof functions.https.HttpsError) throw e; return { ok: true, sudahTidakAda: true }; }
  await admin.auth().deleteUser(uid);
  return { ok: true };
});
