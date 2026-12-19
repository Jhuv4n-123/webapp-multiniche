const ALLOWED_ACTIONS = new Set([
  "getCatalog",
  "createOrder",
  "getOrderStatus",
  "getOrders",
  "updateOrderStatus",
  "setStoreStatus",
  "getStoreStatus"
]);

const PRESET_PREFIX = {
  preorder: "PO",
  fnb: "FNB",
  booking: "BKG",
  service: "SRV"
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: "Metode tidak diizinkan" });
  }

  const gasUrl = process.env.GAS_EXEC_URL;
  if (!gasUrl) {
    return res.status(500).json({ ok: false, error: "Layanan belum siap digunakan" });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
    const action = String(body.action || "").trim();
    const presetId = String(body.presetId || "preorder").trim().toLowerCase();

    if (!ALLOWED_ACTIONS.has(action)) {
      return res.status(400).json({ ok: false, error: "Aksi tidak dikenali" });
    }

    const payload = (body.payload && typeof body.payload === "object")
      ? { ...body.payload }
      : {};

    const ADMIN_ACTIONS = new Set(["getOrders", "updateOrderStatus", "setStoreStatus"]);
    if (ADMIN_ACTIONS.has(action)) {
      const adminPin = process.env.ADMIN_PIN;
      if (!adminPin) {
        return res.status(503).json({ ok: false, error: "PIN kasir belum dikonfigurasi" });
      }
      if (String(payload.pin || "") !== adminPin) {
        return res.status(401).json({ ok: false, error: "PIN kasir salah" });
      }
      delete payload.pin;
    }

    if (action === "createOrder" && !payload.idPrefix) {
      payload.idPrefix = PRESET_PREFIX[presetId] || "PO";
    }

    const headers = { "Content-Type": "application/json" };
    if (process.env.PROXY_SHARED_TOKEN) {
      headers["X-Proxy-Token"] = process.env.PROXY_SHARED_TOKEN;
    }

    const response = await fetch(gasUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        action,
        presetId,
        idempotencyKey: String(body.idempotencyKey || "").slice(0, 120),
        payload
      }),
      redirect: "follow"
    });

    const text = await response.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return res.status(502).json({ ok: false, error: "Respons layanan tidak valid" });
    }

    return res.status(200).json(data);
  } catch {
    return res.status(500).json({ ok: false, error: "Koneksi terganggu, coba lagi" });
  }
}
