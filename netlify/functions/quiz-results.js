const jsonResponse = (statusCode, body) => ({
  statusCode,
  headers: {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  },
  body: JSON.stringify(body)
});

function parseBody(event) {
  if (!event.body) return {};
  const body = event.isBase64Encoded
    ? Buffer.from(event.body, 'base64').toString('utf8')
    : event.body;
  return JSON.parse(body);
}

function validResult(result) {
  return result &&
    typeof result.nama === 'string' && result.nama.trim().length > 0 && result.nama.trim().length <= 40 &&
    typeof result.kelas === 'string' && result.kelas.trim().length > 0 && result.kelas.trim().length <= 12 &&
    Number.isInteger(result.nilai) && result.nilai >= 0 && result.nilai <= 100 &&
    Number.isInteger(result.benar) && result.benar >= 0 && result.benar <= 10 &&
    Number.isInteger(result.waktu) && result.waktu >= 0 && result.waktu <= 86400;
}

async function supabaseRequest(path, options = {}) {
  const url = `${process.env.SUPABASE_URL.replace(/\/$/, '')}/rest/v1/quiz_results${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      apikey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {})
    }
  });
  if (!response.ok) {
    console.error('Supabase request failed with status', response.status);
    throw new Error('Penyimpanan hasil sedang bermasalah.');
  }
  if (options.method === 'POST' || response.status === 204) return null;
  return response.json();
}

exports.handler = async event => {
  if (event.httpMethod !== 'POST') return jsonResponse(405, { error: 'Metode tidak diizinkan.' });
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY || !process.env.QUIZ_TEACHER_PASSWORD) {
    return jsonResponse(503, { error: 'Backend rekap belum dikonfigurasi.' });
  }

  let body;
  try {
    body = parseBody(event);
  } catch (error) {
    return jsonResponse(400, { error: 'Format permintaan tidak valid.' });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return jsonResponse(400, { error: 'Format permintaan tidak valid.' });
  }

  try {
    if (body.action === 'submit') {
      if (!validResult(body.result)) return jsonResponse(400, { error: 'Data hasil kuis tidak valid.' });
      await supabaseRequest('', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          nama: body.result.nama.trim(),
          kelas: body.result.kelas.trim(),
          nilai: body.result.nilai,
          benar: body.result.benar,
          waktu: body.result.waktu
        })
      });
      return jsonResponse(201, { saved: true });
    }

    if (body.action === 'list') {
      if (typeof body.password !== 'string' || body.password !== process.env.QUIZ_TEACHER_PASSWORD) {
        return jsonResponse(401, { error: 'Password guru salah.' });
      }
      const results = await supabaseRequest(
        '?select=nama,kelas,nilai,benar,waktu,tanggal&order=tanggal.desc'
      );
      return jsonResponse(200, results);
    }

    return jsonResponse(400, { error: 'Aksi tidak dikenali.' });
  } catch (error) {
    console.error('Quiz results function failed:', error.message);
    return jsonResponse(502, { error: error.message || 'Permintaan ke backend gagal.' });
  }
};
