const ALLOWED_ACTIONS = new Set([
  "getCatalog",
  "createOrder",
  "getOrderStatus"
]);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Metode tidak diizinkan" });
  }

  const gasUrl = process.env.GAS_EXEC_URL;
  if (!gasUrl) {
    return res.status(500).json({ ok: false, error: "Konfigurasi server belum lengkap" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || "").trim();

    if (!ALLOWED_ACTIONS.has(action)) {
      return res.status(400).json({ ok: false, error: "Aksi tidak dikenali" });
    }

    const response = await fetch(gasUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action,
        presetId: body.presetId || "preorder",
        idempotencyKey: body.idempotencyKey || "",
        payload: body.payload || {}
      }),
      redirect: "follow"
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(502).json({ ok: false, error: "Respons backend tidak valid" });
    }

    return res.status(200).json(data);
  } catch {
    return res.status(500).json({ ok: false, error: "Gagal terhubung ke server" });
  }
}
