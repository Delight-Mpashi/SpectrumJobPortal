require("dotenv").config();

const express = require("express");
const multer = require("multer");
const path = require("path");

const { connectToDatabase } = require("./db");
const Job = require("./models/Job");
const Application = require("./models/Application");

const app = express();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname));

// Keep API responses fresh during development and avoid conditional 304s in the browser.
app.use("/api", (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

// CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

app.get("/", (_req, res) => {
  res.redirect("/careers");
});

app.get("/careers", (_req, res) => {
  res.sendFile(path.join(__dirname, "new.html"));
});

app.get("/admin/job-posts", (_req, res) => {
  res.sendFile(path.join(__dirname, "dashboard.html"));
});

app.get("/admin/applications", (_req, res) => {
  res.sendFile(path.join(__dirname, "applications.html"));
});

app.get("/dashboard", (_req, res) => {
  res.redirect("/admin/job-posts");
});

app.get("/api/jobs", async (req, res) => {
  const includeAll = req.query.includeAll === "true";
  const filter = includeAll ? {} : { status: "open" };
  const jobs = await Job.find(filter).sort({ featured: -1, createdAt: -1 }).lean();
  res.json(jobs);
});

app.post("/api/jobs", async (req, res) => {
  const job = await Job.create(normalizeJobPayload(req.body));
  res.status(201).json(job);
});

app.put("/api/jobs/:id", async (req, res) => {
  const job = await Job.findByIdAndUpdate(req.params.id, normalizeJobPayload(req.body), {
    new: true,
    runValidators: true
  });

  if (!job) {
    return res.status(404).json({ message: "Job not found." });
  }

  res.json(job);
});

app.delete("/api/jobs/:id", async (req, res) => {
  const job = await Job.findByIdAndDelete(req.params.id);

  if (!job) {
    return res.status(404).json({ message: "Job not found." });
  }

  res.status(204).send();
});

app.get("/api/applications", async (_req, res) => {
  const applications = await Application.find({})
    .sort({ createdAt: -1 })
    .populate("job", "title department location")
    .select("-cv.data")
    .lean();

  res.json(applications);
});

app.get("/api/applications/:id/cv", async (req, res) => {
  const application = await Application.findById(req.params.id)
    .select("fullName cv")
    .lean();

  if (!application) {
    return res.status(404).json({ message: "Application not found." });
  }

  res.setHeader("Content-Type", application.cv.mimeType);
  res.setHeader("Content-Length", application.cv.size);
  const disposition = req.query.download === "true" ? "attachment" : "inline";
  res.setHeader(
    "Content-Disposition",
    `${disposition}; filename="${encodeURIComponent(application.cv.originalName)}"`
  );

  res.send(application.cv.data);
});

app.post("/api/applications", upload.single("cv"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "Please upload a CV file." });
  }

  const consentGiven = req.body.consentGiven === "true";
  if (!consentGiven) {
    return res.status(400).json({ message: "Consent is required." });
  }

  const job = await Job.findById(req.body.jobId);
  if (!job || job.status !== "open") {
    return res.status(400).json({ message: "The selected job is unavailable." });
  }

  await Application.create({
    fullName: req.body.fullName,
    email: req.body.email,
    phone: req.body.phone,
    motivation: req.body.motivation,
    consentGiven,
    job: job._id,
    cv: {
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size,
      data: req.file.buffer
    }
  });

  res.status(201).json({ message: "Application submitted successfully." });
});

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.use((err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    return res.status(400).json({ message: err.message });
  }

  console.error(err);
  res.status(500).json({ message: "Something went wrong on the server." });
});

function normalizeJobPayload(body) {
  return {
    title: body.title,
    department: body.department,
    location: body.location,
    workMode: body.workMode,
    summary: body.summary,
    description: body.description || "",
    status: body.status || "open",
    featured: body.featured === true || body.featured === "true",
    badge: {
      label: body.badgeLabel || "",
      tone: body.badgeTone || "neutral"
    }
  };
}

async function seedDefaultJobs() {
  const count = await Job.countDocuments();
  if (count > 0) {
    return;
  }

  await Job.insertMany([
    {
      title: "Senior Loan Officer",
      department: "Finance",
      location: "Lusaka",
      workMode: "Hybrid",
      summary: "Guide clients through loans, assess applications, and deliver best-in-class service.",
      description: "Own the lending journey from assessment to approval while building trusted client relationships.",
      featured: true,
      badge: { label: "New", tone: "success" }
    },
    {
      title: "Client Experience Specialist",
      department: "Support",
      location: "Remote / Lusaka",
      workMode: "Remote",
      summary: "Be the voice of Spectrum across calls, chat, and USSD support touchpoints.",
      description: "Help customers succeed quickly and turn support moments into loyalty-building experiences.",
      badge: { label: "", tone: "neutral" }
    },
    {
      title: "Credit Analyst",
      department: "Risk",
      location: "Lusaka",
      workMode: "On-site",
      summary: "Analyze data, assess risk, and help maintain a healthy loan portfolio.",
      description: "Use data and judgment to improve credit quality and support sustainable lending growth.",
      badge: { label: "Urgent", tone: "warning" }
    }
  ]);

  console.log("Seeded default jobs");
}

async function start() {
  await connectToDatabase();
  await seedDefaultJobs();

  const port = process.env.PORT || 3030;
  app.listen(port, () => {
    console.log(`Server listening on http://localhost:${port}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server", error);
  process.exit(1);
});
