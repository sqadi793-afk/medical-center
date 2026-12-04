const express = require("express");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );
  res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

const URL = process.env.SUPABASE_URL;
const KEY = process.env.SUPABASE_PUBLISHABLE_KEY;
const ADMIN_ID = process.env.ADMIN_USER_ID;

if (!URL || !KEY || !ADMIN_ID) {
  console.error("Missing server configuration");
  process.exit(1);
}

const supabase = createClient(URL, KEY);

app.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "Medical Center API is running"
  });
});

app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

async function requireAdmin(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ")
      ? header.slice(7)
      : "";

    if (!token) {
      return res.status(401).json({
        error: "Login required"
      });
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user || data.user.id !== ADMIN_ID) {
      return res.status(403).json({
        error: "Admin access required"
      });
    }

    req.user = data.user;

    req.db = createClient(URL, KEY, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
    });

    next();
  } catch (error) {
    console.error("Authentication error:", error);
    res.status(500).json({
      error: "Authentication failed"
    });
  }
}

app.get("/api/patients", requireAdmin, async (req, res) => {
  const { data, error } = await req.db
    .from("patients")
    .select("id, full_name, phone, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    return res.status(400).json({
      error: "Could not load patients"
    });
  }

  res.json(data);
});

app.post("/api/patients", requireAdmin, async (req, res) => {
  const { full_name, phone } = req.body;

  if (typeof full_name !== "string" || !full_name.trim()) {
    return res.status(400).json({
      error: "Patient name is required"
    });
  }

  const { data, error } = await req.db
    .from("patients")
    .insert({
      full_name: full_name.trim(),
      phone: typeof phone === "string" ? phone.trim() : ""
    })
    .select()
    .single();

  if (error) {
    console.error(error);
    return res.status(400).json({
      error: "Could not save patient"
    });
  }

  res.status(201).json(data);
});

app.get("/api/appointments", requireAdmin, async (req, res) => {
  const { data, error } = await req.db
    .from("appointments")
    .select("*")
    .order("appointment_date", { ascending: true });

  if (error) {
    console.error(error);
    return res.status(400).json({
      error: "Could not load appointments"
    });
  }

  res.json(data);
});

app.post("/api/appointments", requireAdmin, async (req, res) => {
  const { patient_id, appointment_date, notes } = req.body;

  if (!patient_id || !appointment_date) {
    return res.status(400).json({
      error: "Patient and date are required"
    });
  }

  const { data, error } = await req.db
    .from("appointments")
    .insert({
      patient_id,
      appointment_date,
      notes: notes || ""
    })
    .select()
    .single();

  if (error) {
    console.error(error);
    return res.status(400).json({
      error: "Could not save appointment"
    });
  }

  res.status(201).json(data);
});

app.get("/api/lab-tests", requireAdmin, async (req, res) => {
  const { data, error } = await req.db
    .from("lab_tests")
    .select("*")
    .order("test_date", { ascending: false });

  if (error) {
    console.error(error);
    return res.status(400).json({
      error: "Could not load lab tests"
    });
  }

  res.json(data);
});

app.post("/api/lab-tests", requireAdmin, async (req, res) => {
  const { patient_id, test_name, test_date, result } = req.body;

  if (!patient_id || !test_name || !test_date) {
    return res.status(400).json({
      error: "Patient, test and date are required"
    });
  }

  const { data, error } = await req.db
    .from("lab_tests")
    .insert({
      patient_id,
      test_name,
      test_date,
      result: result || ""
    })
    .select()
    .single();

  if (error) {
    console.error(error);
    return res.status(400).json({
      error: "Could not save lab test"
    });
  }

  res.status(201).json(data);
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Medical Center API started on port " + PORT);
});
