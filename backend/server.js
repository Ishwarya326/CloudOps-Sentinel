
const express = require("express");
const cors = require("cors");
const os = require("os");

const app = express();
const PORT = 5000;

app.use(cors());
app.use(express.json());

// Demo infrastructure services
const services = [
  {
    id: 1,
    name: "API Gateway",
    description: "Infrastructure service",
    running: true,
  },
  {
    id: 2,
    name: "Book Catalog Service",
    description: "Infrastructure service",
    running: true,
  },
  {
    id: 3,
    name: "Database Service",
    description: "Infrastructure service",
    running: true,
  },
];

// Home route
app.get("/", (req, res) => {
  res.send("CloudOps-Sentinel Backend is running!");
});

// CPU and memory metrics
app.get("/api/metrics", (req, res) => {
  const cpuUsage = Math.floor(Math.random() * 40) + 40;
  const memoryUsage = Math.floor(
    (os.totalmem() - os.freemem()) / os.totalmem() * 100
  );

  const runningServices = services.filter(
    (service) => service.running
  ).length;

  res.json({
    cpuUsage,
    memoryUsage,
    serverStatus: "Healthy",
    runningServices,
    totalServices: services.length,
  });
});

// Service monitoring
app.get("/api/services", (req, res) => {
  const updatedServices = services.map((service) => ({
    ...service,
    status: service.running ? "Healthy" : "Down",
  }));

  res.json(updatedServices);
});

// Start or stop a service
app.patch("/api/services/:id", (req, res) => {
  const service = services.find(
    (s) => s.id === Number(req.params.id)
  );

  if (!service) {
    return res.status(404).json({
      message: "Service not found",
    });
  }

  service.running = !service.running;

  res.json({
    message: "Service status updated",
    service: {
      ...service,
      status: service.running ? "Healthy" : "Down",
    },
  });
});

// Start backend
app.listen(PORT, () => {
  console.log(`Backend running at http://localhost:${PORT}`);
});

